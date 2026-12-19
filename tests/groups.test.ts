import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createTestDb, migrate, type Db } from '@/lib/db';
import { createUser, type User } from '@/lib/auth';
import { MIGRATIONS } from '@/lib/migrations';
import {
  NOT_A_LEADER,
  OWNER_ONLY,
  addCoLeader,
  canManageCohort,
  cohortAttendance,
  cohortInvite,
  cohortLeaders,
  cohortSkips,
  cohortsForFacilitator,
  cohortsForMember,
  createCohort,
  getCohort,
  groupRole,
  joinCohort,
  leadsAnyGroup,
  leaveCohort,
  recordAttendance,
  regenerateCode,
  removeCoLeader,
  removeMember,
  setSchedule,
  setSkip,
} from '@/lib/cohorts';
import { buildSchedule, firstMeeting, formatClock, formatMeetingDate, missedTwoInARow, nextMeeting, pastMeetings, todayIn, weekdayNames } from '@/lib/schedule';
import { parseRunOfShow, partCopy, tableQuestions } from '@/lib/group-night';
import { getSessions } from '@/lib/content';
import { GROUP_PRIVACY } from '@/lib/join';
import { LANGS } from '@/lib/i18n';

const pw = 'a-long-enough-password';

describe('migration 16: group tools', () => {
  it('can run twice and the runner skips it once done', async () => {
    const db = await createTestDb();
    const m12 = MIGRATIONS.find((m) => m.id === 16)!;
    await db.exec(m12.sql);
    await db.exec(m12.sql);
    await migrate(db);
    const cols = await db.query<{ column_name: string }>(`SELECT column_name FROM information_schema.columns WHERE table_name = 'cohorts'`);
    expect(cols.map((c) => c.column_name)).toEqual(expect.arrayContaining(['meets_weekday', 'meets_at', 'place']));
    for (const t of ['cohort_skips', 'cohort_leaders', 'cohort_attendance']) {
      expect((await db.query(`SELECT to_regclass($1) AS r`, [t]))[0]).toEqual({ r: t });
    }
  });

  it('is appended after 15 (the id 12 it once reserved stays unused)', () => {
    const ids = MIGRATIONS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain(12);
    expect(ids.indexOf(16)).toBe(ids.indexOf(15) + 1);
  });
});

describe('the schedule', () => {
  it('runs weekly from the first meeting day, one session a week', () => {
    // 2027-01-12 is a Tuesday; the group meets on Thursdays.
    expect(firstMeeting('2027-01-12', 4)).toBe('2027-01-14');
    expect(firstMeeting('2027-01-12', null)).toBe('2027-01-12');
    const s = buildSchedule({ startsOn: '2027-01-12', weekday: 4, count: 13 });
    expect(s.meetings).toHaveLength(13);
    expect(s.meetings[0]).toEqual({ n: 1, date: '2027-01-14' });
    expect(s.meetings[1]).toEqual({ n: 2, date: '2027-01-21' });
    expect(s.meetings[12].date).toBe('2027-04-08');
  });

  it('a skipped week moves every later session on by a week', () => {
    const s = buildSchedule({ startsOn: '2027-01-14', count: 13, skips: ['2027-01-28', '2026-01-01'] });
    expect(s.skipped).toEqual(['2027-01-28']);
    expect(s.meetings[1]).toEqual({ n: 2, date: '2027-01-21' });
    expect(s.meetings[2]).toEqual({ n: 3, date: '2027-02-04' });
    expect(s.meetings[12].date).toBe('2027-04-15');
  });

  it('never loops for ever, and is empty without a start date', () => {
    const every = Array.from({ length: 80 }, (_, i) => new Date(Date.UTC(2027, 0, 14 + i * 7)).toISOString().slice(0, 10));
    expect(buildSchedule({ startsOn: '2027-01-14', count: 13, skips: every }).meetings).toHaveLength(0);
    expect(buildSchedule({ startsOn: null, count: 13 }).meetings).toEqual([]);
    expect(buildSchedule({ startsOn: 'soon', count: 13 }).meetings).toEqual([]);
  });

  it('finds tonight, the next meeting and those already held', () => {
    const { meetings } = buildSchedule({ startsOn: '2027-01-14', count: 3 });
    expect(nextMeeting(meetings, '2027-01-14')?.n).toBe(1); // on the night itself
    expect(nextMeeting(meetings, '2027-01-15')?.n).toBe(2);
    expect(nextMeeting(meetings, '2027-02-01')).toBeNull();
    expect(pastMeetings(meetings, '2027-01-21').map((m) => m.n)).toEqual([1, 2]);
  });

  it('knows the date where the group meets, not on the server’s UTC clock', () => {
    // 02:30 UTC on the 15th is still the evening of the 14th in Montana.
    expect(todayIn('America/Denver', new Date('2027-01-15T02:30:00Z'))).toBe('2027-01-14');
    expect(todayIn('Not/AZone', new Date('2027-01-15T02:30:00Z'))).toBe('2027-01-15');
  });

  it('writes dates, times and weekdays in the reader’s language', () => {
    expect(formatMeetingDate('2027-01-14', 'en')).toMatch(/Thu/);
    expect(formatMeetingDate('2027-01-14', 'es')).toMatch(/jue/i);
    expect(formatClock('19:00', 'en')).toMatch(/7:00/);
    expect(formatClock('19:00', 'pt')).toBe('19:00');
    expect(formatClock('7pm', 'en')).toBe('');
    expect(weekdayNames('en')[4]).toBe('Thursday');
    expect(weekdayNames('es')[0].toLowerCase()).toBe('domingo');
  });

  it('flags who missed the last two registers in a row, and only explicit absences', () => {
    const { meetings } = buildSchedule({ startsOn: '2027-01-14', count: 13 });
    const held = pastMeetings(meetings, '2027-02-04'); // sessions 1-4 held
    const att = [
      { session_n: 1, user_id: 1, present: true }, { session_n: 1, user_id: 2, present: true },
      { session_n: 2, user_id: 1, present: false }, { session_n: 2, user_id: 2, present: true },
      // no register for session 3
      { session_n: 4, user_id: 1, present: false }, { session_n: 4, user_id: 2, present: false },
    ];
    expect(missedTwoInARow([1, 2, 3], att, held)).toEqual([1]);
    expect(missedTwoInARow([1, 2], att.slice(0, 2), held)).toEqual([]);
  });
});

describe('the group night, read from each session’s own guide (F119)', () => {
  it('every session in English and Spanish has a run of show the sheet can read', () => {
    for (const lang of ['en', 'es'] as const) {
      for (const s of getSessions(lang)) {
        const r = parseRunOfShow(s.facilitator);
        expect(r, `${lang} session ${s.n}`).not.toBeNull();
        expect(r!.parts.every((p) => p.key), `${lang} session ${s.n} parts all known`).toBe(true);
        // The group kit tells leaders the guides run 105 to 115 minutes; keep the two in step.
        expect(r!.total, `${lang} session ${s.n} total`).toBeGreaterThanOrEqual(105);
        expect(r!.total, `${lang} session ${s.n} total`).toBeLessThanOrEqual(115);
      }
    }
  });

  it('keeps each session’s own shape: Session 9’s ten-minute invitation, Session 12’s long practice', () => {
    const en = getSessions('en');
    const s9 = parseRunOfShow(en.find((s) => s.n === 9)!.facilitator)!;
    expect(s9.parts.find((p) => p.key === 'invitation')?.mins).toBe(10);
    expect(s9.total).toBe(115); // 20+5+15+25+10+10+25+5, not the kit’s 90
    const s12 = parseRunOfShow(en.find((s) => s.n === 12)!.facilitator)!;
    expect(s12.parts.find((p) => p.key === 'practice')?.mins).toBe(25);
    expect(s12.note).toMatch(/Longer practice/);
    const es9 = parseRunOfShow(getSessions('es').find((s) => s.n === 9)!.facilitator)!;
    expect(es9.parts.map((p) => p.mins)).toEqual(s9.parts.map((p) => p.mins));
    expect(partCopy(s9.parts[3], 'pt').name).toBe('Explicação');
  });

  it('reads the table questions off the participant page', () => {
    for (const lang of ['en', 'es'] as const) {
      for (const s of getSessions(lang)) {
        const qs = tableQuestions(s.participant);
        expect(qs.length, `${lang} session ${s.n}`).toBeGreaterThanOrEqual(2);
        for (const q of qs) expect(q).not.toMatch(/[*_]|\]\(/);
      }
    }
    expect(tableQuestions(getSessions('en')[0].participant)[0]).toBe('What does Luke actually claim to be doing in verses 1–4?');
  });
});

describe('group leaders’ tools: who may do what', () => {
  let db: Db;
  let admin: User, leader: User, co: User, other: User, member: User, stranger: User;
  let id: number;
  const count = 13;

  beforeAll(async () => {
    db = await createTestDb();
    const mk = (email: string, role?: User['role']) => createUser(db, { email, name: email.split('@')[0], password: pw, role });
    admin = await mk('admin@example.test', 'admin');
    leader = await mk('leader@example.test', 'facilitator');
    co = await mk('co@example.test', 'learner');
    other = await mk('other-leader@example.test', 'facilitator');
    member = await mk('member@example.test', 'learner');
    stranger = await mk('stranger@example.test', 'learner');
    const c = await createCohort(db, 'Thursday table', leader.id, '2027-01-14');
    id = c.id;
    await joinCohort(db, member.id, c.code);
  });

  it('roles: admin, leader, co-leader; nobody else', async () => {
    expect(await groupRole(db, admin, id)).toBe('admin');
    expect(await groupRole(db, leader, id)).toBe('leader');
    expect(await groupRole(db, other, id)).toBeNull();
    expect(await groupRole(db, member, id)).toBeNull();
    expect(await groupRole(db, null, id)).toBeNull();
    expect(await groupRole(db, leader, 999_999)).toBeNull();
  });

  it('co-leaders: only the leader or an admin adds them, by the email of an existing account', async () => {
    expect(await addCoLeader(db, member, id, co.email)).toEqual({ error: OWNER_ONLY });
    expect(await addCoLeader(db, other, id, co.email)).toEqual({ error: OWNER_ONLY });
    expect(await addCoLeader(db, leader, id, 'nobody@example.test')).toEqual({ error: expect.stringMatching(/No account/) });
    expect(await addCoLeader(db, leader, id, 'not an email')).toEqual({ error: expect.stringMatching(/does not look right/) });
    expect(await addCoLeader(db, leader, id, leader.email)).toEqual({ error: 'They already lead this group.' });
    expect(await addCoLeader(db, leader, id, ' CO@example.test ')).toEqual({ ok: true });
    expect(await addCoLeader(db, leader, id, co.email)).toEqual({ ok: true }); // twice is harmless
    expect((await cohortLeaders(db, id)).map((l) => l.user_id)).toEqual([co.id]);
    expect(await groupRole(db, co, id)).toBe('coleader');
    expect(await leadsAnyGroup(db, co)).toBe(true);
    expect(await leadsAnyGroup(db, member)).toBe(false);
    expect((await cohortsForFacilitator(db, co)).map((c) => [c.id, c.coleads])).toEqual([[id, true]]);
    expect(await cohortsForFacilitator(db, other)).toEqual([]);
    // A co-leader doesn't own the group: they can't archive it or add more co-leaders.
    expect(await canManageCohort(db, co, id)).toBe(false);
    expect(await addCoLeader(db, co, id, stranger.email)).toEqual({ error: OWNER_ONLY });
    expect(await removeCoLeader(db, co, id, stranger.id)).toEqual({ error: OWNER_ONLY });
  });

  it('schedule and skipped weeks: leaders and co-leaders only', async () => {
    const s = { startsOn: '2027-01-12', weekday: 4, meetsAt: '19:00', place: 'Fellowship hall' };
    for (const u of [member, other, stranger]) {
      expect(await setSchedule(db, u, id, s)).toEqual({ error: NOT_A_LEADER });
      expect(await setSkip(db, u, id, '2027-01-28', true)).toEqual({ error: NOT_A_LEADER });
    }
    expect(await setSchedule(db, co, id, s)).toEqual({ ok: true });
    expect(await setSchedule(db, leader, id, { ...s, meetsAt: '7pm', place: '  ' })).toEqual({ ok: true });
    let c = (await getCohort(db, id))!;
    expect([c.starts_on, c.meets_weekday, c.meets_at, c.place]).toEqual(['2027-01-12', 4, null, null]);
    expect(await setSchedule(db, leader, id, s)).toEqual({ ok: true });
    c = (await getCohort(db, id))!;
    expect([c.meets_at, c.place]).toEqual(['19:00', 'Fellowship hall']);
    expect(await setSchedule(db, leader, id, { ...s, startsOn: '12/01/2027' })).toEqual({ error: 'Pick a start date.' });
    expect(await setSkip(db, co, id, '2027-01-28', true)).toEqual({ ok: true });
    expect(await setSkip(db, admin, id, '2027-01-28', true)).toEqual({ ok: true });
    expect(await cohortSkips(db, id)).toEqual(['2027-01-28']);
    expect(await setSkip(db, leader, id, '2027-01-28', false)).toEqual({ ok: true });
    expect(await cohortSkips(db, id)).toEqual([]);
  });

  it('attendance: leaders only, members only, and never shown outside the group’s leaders', async () => {
    for (const u of [member, other, stranger]) expect(await recordAttendance(db, u, id, 1, [u.id], count)).toEqual({ error: NOT_A_LEADER });
    expect(await recordAttendance(db, leader, id, 0, [], count)).toEqual({ error: 'Pick a session.' });
    expect(await recordAttendance(db, leader, id, 14, [], count)).toEqual({ error: 'Pick a session.' });
    // A forged id (a stranger) is ignored; the one member is recorded present.
    expect(await recordAttendance(db, co, id, 1, [member.id, stranger.id], count)).toEqual({ ok: true });
    expect(await cohortAttendance(db, id)).toEqual([{ session_n: 1, user_id: member.id, present: true }]);
    expect(await recordAttendance(db, leader, id, 1, [], count)).toEqual({ ok: true }); // re-taken: now absent
    expect(await cohortAttendance(db, id)).toEqual([{ session_n: 1, user_id: member.id, present: false }]);
    // What a member's own pages read about their groups carries nothing about attendance.
    const mine = await cohortsForMember(db, member.id);
    expect(Object.keys(mine[0])).not.toEqual(expect.arrayContaining(['present']));
    expect(JSON.stringify(mine)).not.toMatch(/present|attendance/);
  });

  it('remove a member: leaders only; their register goes with them', async () => {
    for (const u of [member, other, stranger]) expect(await removeMember(db, u, id, member.id)).toEqual({ error: NOT_A_LEADER });
    expect(await removeMember(db, co, id, member.id)).toEqual({ ok: true });
    expect(await cohortsForMember(db, member.id)).toEqual([]);
    expect(await cohortAttendance(db, id)).toEqual([]);
    // Leaving on their own also clears it.
    const c = (await getCohort(db, id))!;
    await joinCohort(db, member.id, c.code);
    await recordAttendance(db, leader, id, 2, [member.id], count);
    await leaveCohort(db, member.id, id);
    expect(await cohortAttendance(db, id)).toEqual([]);
  });

  it('a new code: leaders only; the old link stops working at once', async () => {
    const old = (await getCohort(db, id))!.code;
    for (const u of [member, other, stranger]) expect(await regenerateCode(db, u, id)).toEqual({ error: NOT_A_LEADER });
    const r = await regenerateCode(db, co, id);
    expect(r).toMatchObject({ ok: true });
    const fresh = (r as { code: string }).code;
    expect(fresh).not.toBe(old);
    expect(await cohortInvite(db, old)).toBeNull();
    expect(await joinCohort(db, stranger.id, old)).toBeNull();
    expect((await cohortInvite(db, fresh))?.id).toBe(id);
  });

  it('removing co-leaders: the leader or an admin, or a co-leader stepping down', async () => {
    expect(await removeCoLeader(db, member, id, co.id)).toEqual({ error: OWNER_ONLY });
    expect(await removeCoLeader(db, co, id, co.id)).toEqual({ ok: true });
    expect(await groupRole(db, co, id)).toBeNull();
    await addCoLeader(db, admin, id, co.email);
    expect(await removeCoLeader(db, leader, id, co.id)).toEqual({ ok: true });
    expect(await cohortLeaders(db, id)).toEqual([]);
    // Once removed, every tool is closed to them again.
    expect(await setSchedule(db, co, id, { startsOn: null, weekday: null, meetsAt: null, place: null })).toEqual({ error: NOT_A_LEADER });
  });
});

describe('privacy: nothing about faith answers reaches a leader', () => {
  it('the group code never reads notes, the private question or the notebook', () => {
    const src = readFileSync('src/lib/cohorts.ts', 'utf8');
    for (const t of ['journey_stage', 'notes', 'notebook_', 'last_visited', 'practice_log']) expect(src).not.toMatch(new RegExp(`(FROM|JOIN)\\s+${t}`, 'i'));
    const page = readFileSync('src/app/[lang]/facilitate/groups/[id]/page.tsx', 'utf8');
    expect(page).not.toMatch(/journey|getStage|notebook/i);
  });

  it('the join copy says leaders keep a register, and still says not your notes or your answer', () => {
    for (const l of LANGS) expect(GROUP_PRIVACY[l].length).toBeGreaterThan(80);
    expect(GROUP_PRIVACY.en).toMatch(/whether you came/);
    expect(GROUP_PRIVACY.es).toMatch(/si viniste/);
    expect(GROUP_PRIVACY.pt).toMatch(/se você veio/);
    expect(GROUP_PRIVACY.en).toMatch(/Not your notes, and not your answer to where you are with following Jesus/);
  });
});
