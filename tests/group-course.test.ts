import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, migrate, type Db } from '@/lib/db';
import { MIGRATIONS } from '@/lib/migrations';
import { createUser } from '@/lib/auth';
import { cohortForFacilitator, cohortInvite, cohortProgress, cohortsForFacilitator, cohortAttendance, cohortsForMember, createCohort, groupTracks, joinCohort, joinOpenGroup, leaveCohort, openGroups, recordAttendance, setCohortCourse, setOpenToJoin } from '@/lib/cohorts';
import { asGroupCourse, GROUP_COURSES, GROUP_COURSE_IDS, isGroupCourse, kindCourse, kindOf, progressPrefix, suggestedUnitIndex, unitNumber } from '@/lib/group-course';
import { GROUP_COURSE_COPY, MOVE_NAMES, RBW_LEADER_NOTES } from '@/lib/group-course-copy';
import { groupUnits, lessonMoves } from '@/lib/group-units';
import { getLessons, KIND_PARTS, MOVES, STUDY_PARTS, type StudyPart } from '@/lib/study';
import { getSessions } from '@/lib/content';
import { GROUP_PRIVACY, GROUP_PRIVACY_STUDY, groupPrivacy } from '@/lib/join';
import { LANGS } from '@/lib/i18n';
import { KIND_TRACKS } from '@/lib/study-tracks';

/**
 * Groups can run Reading the Bible Well (F113 F186): cohorts.course (migration 15), the registry,
 * progress per course, the lesson units for the leader's "this week" page, and the leader notes.
 */

let db: Db;
beforeAll(async () => {
  db = await createTestDb();
}, 60_000);

let seq = 0;
const user = (role: 'learner' | 'facilitator' | 'admin' = 'learner') =>
  createUser(db, { email: `gc-${++seq}@example.org`, name: `Person ${seq}`, password: 'long enough pw', role });

describe('migration 15: cohorts.course', () => {
  it('is migration 15, and safe to run twice', async () => {
    const m = MIGRATIONS.find((x) => x.id === 15)!;
    expect(m.sql).toMatch(/ADD COLUMN IF NOT EXISTS course text NOT NULL DEFAULT 'course'/);
    await db.exec(m.sql);
    await db.exec(m.sql);
    // Migration 18 widened the same rule; put it back for the tests below.
    await db.exec(MIGRATIONS.find((x) => x.id === 18)!.sql);
    await migrate(db);
    expect((await db.query<{ id: number }>('SELECT id FROM schema_migrations WHERE id = 15')).length).toBe(1);
  });

  it('gives a group made the old way The Course, and refuses an unknown course', async () => {
    const fac = await user('facilitator');
    const [{ id }] = await db.query<{ id: number }>(`INSERT INTO cohorts (name, code, facilitator_id) VALUES ('Old way', 'OLDWAY', $1) RETURNING id`, [fac.id]);
    expect((await db.query<{ course: string }>('SELECT course FROM cohorts WHERE id = $1', [id]))[0].course).toBe('course');
    await expect(db.query(`UPDATE cohorts SET course = 'video' WHERE id = $1`, [id])).rejects.toThrow();
  });
});

describe('migration 18: a register per course', () => {
  it('puts each old register with the course its group was running', async () => {
    const old = await createTestDb();
    await old.exec(`ALTER TABLE cohort_attendance DROP CONSTRAINT cohort_attendance_pkey;
      ALTER TABLE cohort_attendance DROP COLUMN course;
      ALTER TABLE cohort_attendance ADD PRIMARY KEY (cohort_id, session_n, user_id);
      DELETE FROM schema_migrations WHERE id = 18;`);
    const { id } = await createUser(old, { email: 'm18@example.org', name: 'M', password: 'long enough pw' });
    const [g] = await old.query<{ id: number }>(`INSERT INTO cohorts (name, code, course) VALUES ('Before', 'BEFORE', 'study') RETURNING id`);
    await old.query('INSERT INTO cohort_attendance (cohort_id, session_n, user_id, present) VALUES ($1, 2, $2, true)', [g.id, id]);
    await migrate(old);
    expect(await old.query('SELECT course, session_n, present FROM cohort_attendance')).toEqual([{ course: 'study', session_n: 2, present: true }]);
    expect(await cohortAttendance(old, g.id)).toEqual([{ session_n: 2, user_id: id, present: true }]);
  });
});

describe('the registry', () => {
  it('has Come and See, On Its Own Terms and the six, with their progress prefixes', () => {
    expect(GROUP_COURSE_IDS).toEqual(['course', 'study', 'study-law', 'study-story', 'study-parable', 'study-poetry', 'study-prophecy', 'study-letter']);
    expect(progressPrefix('study-law')).toBe('study:');
    expect(kindOf('study-law')).toBe('law');
    expect(kindOf('study')).toBeNull();
    expect(isGroupCourse('study-video')).toBe(false);
    expect(GROUP_COURSES['study-law']).toMatchObject({ path: '/study/law', name: { en: 'Rescue Before Rules' }, short: { en: '{n} lessons on reading law' } });
    expect(progressPrefix('course')).toBe('course:');
    expect(progressPrefix('study')).toBe('study:');
    expect(unitNumber('study', 'study:20')).toBe(20);
    expect(unitNumber('study', 'course:3')).toBeNull();
    expect(unitNumber('study', 'study:notebook')).toBeNull();
    expect(isGroupCourse('study')).toBe(true);
    expect(isGroupCourse('video')).toBe(false);
    expect(asGroupCourse('nonsense')).toBe('course');
    for (const c of GROUP_COURSE_IDS) for (const l of LANGS) expect(GROUP_COURSES[c].name[l]).toBeTruthy();
  });
});

describe('a group that runs Reading the Bible Well', () => {
  it('is created with its course, and the leader sees lesson progress only, never notes or notebook', async () => {
    const fac = await user('facilitator');
    const member = await user();
    const g = await createCohort(db, 'Readers', fac.id, null, 'study');
    expect(g.course).toBe('study');
    expect((await joinCohort(db, member.id, g.code))?.course).toBe('study');
    await db.query(`INSERT INTO progress (user_id, item_key) VALUES ($1, 'study:1'), ($1, 'study:2'), ($1, 'study:35'), ($1, 'course:3'), ($1, 'question:hell')`, [member.id]);
    await db.query(`INSERT INTO notes (user_id, item_key, body) VALUES ($1, 'study:1', 'my secret note')`, [member.id]);
    const p = await cohortProgress(db, g.id, 'study');
    expect(p).toEqual([expect.objectContaining({ user_id: member.id, done: expect.arrayContaining([1, 2]) })]);
    // A leader sees their own course only: lesson 35 belongs to Warning and Vision.
    expect(p[0].done).toHaveLength(2);
    expect(JSON.stringify(p)).not.toContain('secret');
    // The Course's grid for the same people reads only course keys.
    expect((await cohortProgress(db, g.id, 'course'))[0].done).toEqual([3]);
    expect((await cohortsForMember(db, member.id))[0].course).toBe('study');
    expect((await cohortInvite(db, g.code))?.course).toBe('study');
  });

  it('can switch course; members keep their own progress', async () => {
    const fac = await user('facilitator');
    const member = await user();
    const g = await createCohort(db, 'Switchers', fac.id);
    expect(g.course).toBe('course');
    await joinCohort(db, member.id, g.code);
    await db.query(`INSERT INTO progress (user_id, item_key) VALUES ($1, 'course:2'), ($1, 'study:4')`, [member.id]);
    await setCohortCourse(db, g.id, 'study');
    const mine = (await cohortsForFacilitator(db, fac)).find((c) => c.id === g.id)!;
    expect(mine.course).toBe('study');
    expect((await cohortProgress(db, g.id, mine.course))[0].done).toEqual([4]);
    expect((await db.query('SELECT 1 FROM progress WHERE user_id = $1', [member.id])).length).toBe(2);
  });

  it('opens a group only for its leader or an admin', async () => {
    const fac = await user('facilitator');
    const other = await user('facilitator');
    const admin = await user('admin');
    const g = await createCohort(db, 'Mine', fac.id, null, 'study');
    expect((await cohortForFacilitator(db, fac, g.id))?.course).toBe('study');
    expect(await cohortForFacilitator(db, admin, g.id)).not.toBeNull();
    expect(await cohortForFacilitator(db, other, g.id)).toBeNull();
    expect(await cohortForFacilitator(db, fac, -1)).toBeNull();
  });

  it("never reads anyone's notes, notebook, stage or practices", () => {
    const src = readFileSync(path.resolve(__dirname, '../src/lib/cohorts.ts'), 'utf8');
    expect(src).not.toMatch(/\b(FROM|JOIN)\s+(journey_stage|notes|notebook_\w+|last_visited|practice_log)\b/i);
  });
});

describe('a group that runs one of the six', () => {
  const uid = async () => (await user()).id;

  it('keeps a register per course, so going on to the next one starts fresh and going back finds the old', async () => {
    const fac = await user('facilitator');
    const m = await uid();
    const g = await createCohort(db, 'On we go', fac.id, null, 'study-law');
    await joinCohort(db, m, g.code);
    expect(await recordAttendance(db, fac, g.id, 1, [m], 4)).toEqual({ ok: true });
    await setCohortCourse(db, g.id, 'study-story');
    expect(await cohortAttendance(db, g.id)).toEqual([]);
    await recordAttendance(db, fac, g.id, 1, [], 4);
    expect(await cohortAttendance(db, g.id)).toEqual([{ session_n: 1, user_id: m, present: false }]);
    await setCohortCourse(db, g.id, 'study-law');
    expect(await cohortAttendance(db, g.id)).toEqual([{ session_n: 1, user_id: m, present: true }]);
    await leaveCohort(db, m, g.id);
    expect(await db.query('SELECT 1 FROM cohort_attendance WHERE user_id = $1', [m])).toEqual([]);
  });

  it('gives its members and co-leaders the course, archived or not, until they leave', async () => {
    const fac = await user('facilitator');
    const [m, co, out] = [await uid(), await uid(), await uid()];
    const g = await createCohort(db, 'Law table', fac.id, null, 'study-law');
    await joinCohort(db, m, g.code);
    await db.query('INSERT INTO cohort_leaders (cohort_id, user_id) VALUES ($1, $2)', [g.id, co]);
    for (const id of [m, co]) expect([...(await groupTracks(db, id))]).toEqual(['law']);
    expect((await groupTracks(db, out)).size).toBe(0);
    await db.query('UPDATE cohorts SET archived = true WHERE id = $1', [g.id]);
    expect([...(await groupTracks(db, m))]).toEqual(['law']);
    await leaveCohort(db, m, g.id);
    expect((await groupTracks(db, m)).size).toBe(0);
  });

  it('is listed only when its leader says so, without the place or the code, and can then be joined', async () => {
    const fac = await user('facilitator');
    const other = await user('facilitator');
    const m = await uid();
    const g = await createCohort(db, 'Open psalms', fac.id, '2027-01-05', 'study-poetry');
    await db.query(`UPDATE cohorts SET place = '12 Home Street' WHERE id = $1`, [g.id]);
    expect(await openGroups(db, 'study-poetry')).toEqual([]);
    expect(await joinOpenGroup(db, m, g.id)).toBeNull();
    expect(await setOpenToJoin(db, other, g.id, true)).toHaveProperty('error');
    expect(await setOpenToJoin(db, fac, g.id, true)).toEqual({ ok: true });
    const listed = await openGroups(db, 'study-poetry');
    expect(listed).toEqual([{ id: g.id, name: 'Open psalms', leader: 'Person', starts_on: '2027-01-05', meets_weekday: null, meets_at: null }]);
    expect(JSON.stringify(listed)).not.toMatch(/Home Street/);
    expect((await joinOpenGroup(db, m, g.id))?.id).toBe(g.id);
    // Switching course, or archiving, takes it off the list.
    await setCohortCourse(db, g.id, 'study-law');
    expect(await openGroups(db, 'study-law')).toEqual([]);
    await setOpenToJoin(db, fac, g.id, true);
    await db.query('UPDATE cohorts SET archived = true WHERE id = $1', [g.id]);
    expect(await openGroups(db, 'study-law')).toEqual([]);
    expect(await joinOpenGroup(db, await uid(), g.id)).toBeNull();
  });

  it('can be listed only for one of the six', async () => {
    const fac = await user('facilitator');
    const g = await createCohort(db, 'Basics', fac.id, null, 'study');
    expect(await setOpenToJoin(db, fac, g.id, true)).toHaveProperty('error');
  });
});

describe('the lesson units', () => {
  it('walks each of the six on its own, numbered from 1', () => {
    for (const k of KIND_TRACKS) {
      const units = groupUnits(kindCourse(k), 'en');
      const lessons = getLessons('en').filter((l) => l.part === k);
      expect(units.map((u) => u.n)).toEqual(lessons.map((l) => l.n));
      expect(units.map((u) => u.pos)).toEqual(lessons.map((l) => l.trackPos));
    }
    expect(groupUnits('study-law', 'en').map((u) => u.n)).toEqual([15, 20, 21, 22]);
  });

  it('lists every lesson of On Its Own Terms in course order, and none of the six', () => {
    const units = groupUnits('study', 'en');
    const lessons = getLessons('en').filter((l) => l.track === 'basics');
    expect(units.map((u) => u.n)).toEqual(lessons.map((l) => l.n));
    expect(units.map((u) => u.pos)).toEqual(lessons.map((_, i) => i + 1));
    const parts = [...new Set(units.map((u) => u.section.id))];
    expect(parts).toEqual(Object.keys(STUDY_PARTS).filter((p) => lessons.some((l) => l.part === p)));
    for (const k of KIND_PARTS) expect(parts).not.toContain(k);
    expect(units.every((u) => u.key === `study:${u.n}` && u.href === `/study/${u.n}`)).toBe(true);
  });

  it("gives each lesson its steps, its part's leader note and its own notebook questions", () => {
    for (const lang of LANGS) {
      const units = GROUP_COURSE_IDS.filter((c) => c !== 'course').flatMap((c) => groupUnits(c, lang));
      expect(units).toHaveLength(getLessons(lang).length);
      for (const u of units) {
        const l = getLessons(lang).find((x) => x.n === u.n)!;
        expect(u.moves).toEqual(lessonMoves(l.part, l.move));
        expect(u.leaderNote).toBe(RBW_LEADER_NOTES[l.part][lang]);
        expect(u.prompts.map((p) => p.q)).toEqual(l.notebook.map((f) => f.label));
      }
    }
    const byN = new Map([...groupUnits('study', 'en'), ...groupUnits('study-law', 'en'), ...groupUnits('study-prophecy', 'en')].map((u) => [u.n, u]));
    expect(byN.get(3)!.moves).toEqual(['observe']);
    expect(byN.get(20)!.moves).toEqual(['investigate']);
    expect(byN.get(35)!.moves).toEqual([...MOVES]);
    expect(byN.get(1)!.moves).toEqual([]);
  });

  it('keeps The Course as its sessions, in order', () => {
    const units = groupUnits('course', 'en');
    expect(units).toHaveLength(getSessions('en').length);
    expect(units[0]).toMatchObject({ n: 1, pos: 1, key: 'course:1', href: '/course/1', moves: [], prompts: [] });
  });
});

describe('this week', () => {
  const units = [{ n: 1 }, { n: 2 }, { n: 3 }, { n: 20 }];
  it('follows the start date, one unit a week, inside the course', () => {
    expect(suggestedUnitIndex(units, [], '2026-12-01', '2026-12-01')).toBe(0);
    expect(suggestedUnitIndex(units, [], '2026-12-01', '2026-12-08')).toBe(1);
    expect(suggestedUnitIndex(units, [], '2026-12-01', '2026-12-14')).toBe(1);
    expect(suggestedUnitIndex(units, [], '2026-01-01', '2026-12-14')).toBe(3);
  });
  it('without a start date (or before it), is the first unit most of the group has not done', () => {
    const members = [{ done: [1, 2] }, { done: [1, 2, 3] }, { done: [1] }];
    expect(suggestedUnitIndex(units, members, null, '2026-12-11')).toBe(2);
    expect(suggestedUnitIndex(units, members, '2027-01-01', '2026-12-11')).toBe(2);
    expect(suggestedUnitIndex(units, [], null, '2026-12-11')).toBe(0);
    expect(suggestedUnitIndex(units, [{ done: [1, 2, 3, 20] }], null, '2026-12-11')).toBe(3);
  });
});

describe('leader notes and copy', () => {
  it('has a note for every part, in every language, plain and without em dashes', () => {
    for (const part of Object.keys(STUDY_PARTS) as StudyPart[]) {
      for (const lang of LANGS) {
        const note = RBW_LEADER_NOTES[part][lang];
        expect(note.length, `${part} ${lang}`).toBeGreaterThan(80);
        expect(note.length, `${part} ${lang}`).toBeLessThan(520);
        expect(note).not.toMatch(/—/);
      }
    }
    for (const table of [GROUP_COURSE_COPY, MOVE_NAMES]) for (const v of Object.values(table)) for (const lang of LANGS) expect(v[lang]).toBeTruthy();
  });

  it('tells a member of a Reading the Bible Well group that the leader sees lessons, not sessions', () => {
    for (const lang of LANGS) {
      expect(groupPrivacy('course', lang)).toBe(GROUP_PRIVACY[lang]);
      expect(groupPrivacy('study', lang)).toBe(GROUP_PRIVACY_STUDY[lang]);
    }
    for (const lang of LANGS) for (const k of KIND_TRACKS) {
      expect(groupPrivacy(kindCourse(k), lang)).toContain(GROUP_COURSES[kindCourse(k)].name[lang]);
      expect(groupPrivacy(kindCourse(k), lang)).not.toContain(GROUP_COURSES.study.name[lang]);
    }
    expect(GROUP_PRIVACY_STUDY.en).toMatch(/lessons/);
    expect(GROUP_PRIVACY_STUDY.en).toMatch(/notebook/);
  });
});
