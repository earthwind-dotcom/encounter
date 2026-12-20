import { randomInt } from 'node:crypto';
import type { Db } from './db';
import { firstName } from './join';
import { asGroupCourse, kindOf, progressPrefix, unitNumber, type GroupCourse } from './group-course';
import { groupUnits } from './group-units';
import type { KindTrack } from './study-tracks';
import { isClockTime, isIsoDate } from './schedule';

/**
 * Cohorts: a group working through a course with a facilitator (and any co-leaders): Come and See,
 * On Its Own Terms or one of the six kinds-of-writing courses (`course`, migrations 15 and 18). A member shares which sessions or lessons of that
 * course they've marked done, and the leaders keep a register of who came to each meeting
 * (migration 16). Notes and "where are you with Jesus" stay private: nothing in this file reads them.
 */
export interface Cohort {
  id: number;
  name: string;
  code: string;
  facilitator_id: number | null;
  facilitator_name?: string | null;
  starts_on: string | null;
  archived: boolean;
  /** Which course the group runs (src/lib/group-course.ts). */
  course: GroupCourse;
  /** Listed on its course's page, so a reader without a group can join it there (migration 18). */
  open_to_join?: boolean;
  /** 0 = Sunday … 6 = Saturday; null means the weekday of starts_on. */
  meets_weekday?: number | null;
  /** '19:00', or null. */
  meets_at?: string | null;
  place?: string | null;
  /** True when the viewer co-leads this group rather than leading it. */
  coleads?: boolean;
}

const COLS = 'c.id, c.name, c.code, c.facilitator_id, c.starts_on::text, c.archived, c.course, c.open_to_join, c.meets_weekday, c.meets_at, c.place';
const withCourse = <T extends { course: unknown }>(r: T) => ({ ...r, course: asGroupCourse(r.course) });

// No 0/O, 1/I/L: codes are read aloud across a table and typed on phones.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function newCode(): string {
  let s = '';
  for (let i = 0; i < 6; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return s;
}
export const normalizeCode = (v: unknown) => (typeof v === 'string' ? v.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') : '');

export async function createCohort(db: Db, name: string, facilitatorId: number, startsOn: string | null = null, course: GroupCourse = 'course'): Promise<Cohort> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const rows = await db.query<Cohort>(
      `INSERT INTO cohorts (name, code, facilitator_id, starts_on, course) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (code) DO NOTHING RETURNING id, name, code, facilitator_id, starts_on::text, archived, course`,
      [name.trim().slice(0, 80), newCode(), facilitatorId, startsOn, asGroupCourse(course)],
    );
    if (rows[0]) return withCourse(rows[0]);
  }
  throw new Error('could not allocate a cohort code');
}

export async function joinCohort(db: Db, userId: number, code: string): Promise<Cohort | null> {
  const rows = await db.query<Cohort>(`SELECT ${COLS} FROM cohorts c WHERE c.code = $1 AND NOT c.archived`, [normalizeCode(code)]);
  const cohort = rows[0] ? withCourse(rows[0]) : null;
  if (!cohort) return null;
  await db.query('INSERT INTO cohort_members (cohort_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [cohort.id, userId]);
  return cohort;
}

/**
 * What a join link shows before anyone joins: the group's name, start date and the leader's
 * first name only. Archived groups and unknown codes give null.
 */
export interface CohortInvite {
  id: number;
  name: string;
  code: string;
  starts_on: string | null;
  leader: string | null;
  course: GroupCourse;
}

export async function cohortInvite(db: Db, code: string): Promise<CohortInvite | null> {
  const c = normalizeCode(code);
  if (!c) return null;
  const rows = await db.query<{ id: number; name: string; code: string; starts_on: string | null; leader_name: string | null; course: string }>(
    `SELECT c.id, c.name, c.code, c.starts_on::text, c.course, u.name AS leader_name
       FROM cohorts c LEFT JOIN users u ON u.id = c.facilitator_id
      WHERE c.code = $1 AND NOT c.archived`,
    [c],
  );
  const r = rows[0];
  if (!r) return null;
  const leader = firstName(r.leader_name) || null;
  return { id: r.id, name: r.name, code: r.code, starts_on: r.starts_on, leader, course: asGroupCourse(r.course) };
}

export async function isCohortMember(db: Db, userId: number, cohortId: number): Promise<boolean> {
  const rows = await db.query('SELECT 1 FROM cohort_members WHERE cohort_id = $1 AND user_id = $2', [cohortId, userId]);
  return rows.length > 0;
}

/**
 * The kinds-of-writing courses this person's groups run: as a member or a co-leader, archived groups
 * included (they read it together; putting the group away doesn't close the course).
 */
export async function groupTracks(db: Db, userId: number): Promise<Set<KindTrack>> {
  const rows = await db.query<{ course: string }>(
    `SELECT DISTINCT c.course FROM cohorts c
      WHERE EXISTS (SELECT 1 FROM cohort_members m WHERE m.cohort_id = c.id AND m.user_id = $1)
         OR EXISTS (SELECT 1 FROM cohort_leaders l WHERE l.cohort_id = c.id AND l.user_id = $1)`,
    [userId],
  );
  return new Set(rows.map((r) => kindOf(asGroupCourse(r.course))).filter((k) => k !== null));
}

/**
 * Groups their leader has listed for a course, for a member who has no group for it. Never the place
 * (it can be someone's home), the code, or who is in it; the leader by first name only.
 */
export interface OpenGroup { id: number; name: string; leader: string | null; starts_on: string | null; meets_weekday: number | null; meets_at: string | null }
export async function openGroups(db: Db, course: GroupCourse): Promise<OpenGroup[]> {
  const rows = await db.query<OpenGroup>(
    `SELECT c.id, c.name, u.name AS leader, c.starts_on::text, c.meets_weekday, c.meets_at
       FROM cohorts c LEFT JOIN users u ON u.id = c.facilitator_id
      WHERE c.course = $1 AND c.open_to_join AND NOT c.archived ORDER BY c.starts_on NULLS LAST, c.id`,
    [course],
  );
  return rows.map((r) => ({ ...r, leader: firstName(r.leader) || null }));
}

/** Join a listed group from its course's page. The caller has checked On Its Own Terms is finished. */
export async function joinOpenGroup(db: Db, userId: number, cohortId: number): Promise<Cohort | null> {
  if (!Number.isInteger(cohortId) || cohortId <= 0) return null;
  const rows = await db.query<Cohort>(`SELECT ${COLS} FROM cohorts c WHERE c.id = $1 AND c.open_to_join AND NOT c.archived`, [cohortId]);
  if (!rows[0] || !kindOf(asGroupCourse(rows[0].course))) return null;
  await db.query('INSERT INTO cohort_members (cohort_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [cohortId, userId]);
  return withCourse(rows[0]);
}

export async function leaveCohort(db: Db, userId: number, cohortId: number): Promise<void> {
  await db.query('DELETE FROM cohort_members WHERE cohort_id = $1 AND user_id = $2', [cohortId, userId]);
  // Their register goes with them: a leader keeps no record of someone who has left.
  await db.query('DELETE FROM cohort_attendance WHERE cohort_id = $1 AND user_id = $2', [cohortId, userId]);
}

export async function cohortsForMember(db: Db, userId: number): Promise<Cohort[]> {
  const rows = await db.query<Cohort>(
    `SELECT ${COLS}, u.name AS facilitator_name
       FROM cohort_members m JOIN cohorts c ON c.id = m.cohort_id LEFT JOIN users u ON u.id = c.facilitator_id
      WHERE m.user_id = $1 ORDER BY c.created_at DESC`,
    [userId],
  );
  return rows.map(withCourse);
}

/** Admins see every cohort; facilitators see the ones they lead; co-leaders the ones they co-lead. */
export async function cohortsForFacilitator(db: Db, user: { id: number; role: string }): Promise<Cohort[]> {
  const all = user.role === 'admin';
  const rows = await db.query<Cohort>(
    `SELECT ${COLS}, u.name AS facilitator_name, (c.facilitator_id IS DISTINCT FROM $2 AND l.user_id IS NOT NULL) AS coleads
       FROM cohorts c LEFT JOIN users u ON u.id = c.facilitator_id
       LEFT JOIN cohort_leaders l ON l.cohort_id = c.id AND l.user_id = $2
      WHERE ($1::boolean OR c.facilitator_id = $2 OR l.user_id IS NOT NULL)
      ORDER BY c.archived, c.created_at DESC`,
    [all, user.id],
  );
  return rows.map(withCourse);
}

/** One group, if this facilitator leads it (or any group, for an admin). Null otherwise. */
export async function cohortForFacilitator(db: Db, user: { id: number; role: string }, cohortId: number): Promise<Cohort | null> {
  if (!Number.isInteger(cohortId) || cohortId <= 0) return null;
  if (!(await canManageCohort(db, user, cohortId))) return null;
  const rows = await db.query<Cohort>(`SELECT ${COLS}, u.name AS facilitator_name FROM cohorts c LEFT JOIN users u ON u.id = c.facilitator_id WHERE c.id = $1`, [cohortId]);
  return rows[0] ? withCourse(rows[0]) : null;
}

/**
 * Switch the course a group runs. Nothing a member did is touched: their progress in both courses
 * is theirs and stays; the leader's grid and register show the course it runs now, and going back
 * shows the old ones again. The group stops being listed until its leader lists it for the new course.
 */
export async function setCohortCourse(db: Db, cohortId: number, course: GroupCourse): Promise<void> {
  await db.query('UPDATE cohorts SET open_to_join = open_to_join AND course = $1, course = $1 WHERE id = $2', [asGroupCourse(course), cohortId]);
}

/** One group, for its leaders' page. Callers check groupRole first. */
export async function getCohort(db: Db, cohortId: number): Promise<Cohort | null> {
  const rows = await db.query<Cohort>(`SELECT ${COLS}, u.name AS facilitator_name FROM cohorts c LEFT JOIN users u ON u.id = c.facilitator_id WHERE c.id = $1`, [cohortId]);
  return rows[0] ? withCourse(rows[0]) : null;
}

/**
 * Who may run a group: an admin; its leader (a facilitator); or a co-leader the leader added, whatever
 * their role. Everyone else, members included, gets null.
 */
export type GroupRole = 'admin' | 'leader' | 'coleader';
export async function groupRole(db: Db, user: { id: number; role: string } | null, cohortId: number): Promise<GroupRole | null> {
  if (!user || !Number.isInteger(cohortId)) return null;
  const rows = await db.query<{ leader: boolean; co: boolean }>(
    `SELECT c.facilitator_id = $2 AS leader, EXISTS (SELECT 1 FROM cohort_leaders l WHERE l.cohort_id = c.id AND l.user_id = $2) AS co
       FROM cohorts c WHERE c.id = $1`,
    [cohortId, user.id],
  );
  const r = rows[0];
  if (!r) return null;
  if (user.role === 'admin') return 'admin';
  if (r.leader && user.role === 'facilitator') return 'leader';
  if (r.co) return 'coleader';
  return null;
}

/** List a group on its course's page, or take it off. The leader and admins only; only the six are listed. */
export async function setOpenToJoin(db: Db, actor: Actor, cohortId: number, open: boolean): Promise<GroupResult> {
  if (!(await canManageCohort(db, actor, cohortId))) return forbidden;
  const cohort = await getCohort(db, cohortId);
  if (!cohort || !kindOf(cohort.course)) return forbidden;
  await db.query('UPDATE cohorts SET open_to_join = $2 WHERE id = $1', [cohortId, open]);
  return { ok: true };
}

/** The leader and admins own a group: they archive it and choose its co-leaders. */
export async function canManageCohort(db: Db, user: { id: number; role: string }, cohortId: number): Promise<boolean> {
  const role = await groupRole(db, user, cohortId);
  return role === 'admin' || role === 'leader';
}

/** Facilitators, admins, and anyone who co-leads at least one group may open the groups pages. */
export async function leadsAnyGroup(db: Db, user: { id: number; role: string }): Promise<boolean> {
  if (user.role === 'admin' || user.role === 'facilitator') return true;
  return (await db.query('SELECT 1 FROM cohort_leaders WHERE user_id = $1 LIMIT 1', [user.id])).length > 0;
}

export interface MemberProgress {
  user_id: number;
  name: string;
  joined_at: string;
  done: number[];
}

/**
 * Which sessions (Come and See) or lessons (a reading course) each member has marked done, for
 * the course the group runs: never another course's. Deliberately nothing else: `done` holds session or lesson numbers (the
 * lesson's id, `study:N`), never notes, notebook entries, practices or the stage question.
 */
export async function cohortProgress(db: Db, cohortId: number, course: GroupCourse = 'course'): Promise<MemberProgress[]> {
  const rows = await db.query<{ user_id: number; name: string; joined_at: Date; item_key: string | null }>(
    `SELECT m.user_id, u.name, m.joined_at, p.item_key
       FROM cohort_members m JOIN users u ON u.id = m.user_id
       LEFT JOIN progress p ON p.user_id = m.user_id AND starts_with(p.item_key, $2)
      WHERE m.cohort_id = $1
      ORDER BY u.name`,
    [cohortId, progressPrefix(course)],
  );
  const own = new Set(groupUnits(course, 'en').map((u) => u.n));
  const byUser = new Map<number, MemberProgress>();
  for (const r of rows) {
    const m = byUser.get(r.user_id) ?? { user_id: r.user_id, name: r.name, joined_at: new Date(r.joined_at).toISOString(), done: [] };
    const n = r.item_key ? unitNumber(course, r.item_key) : null;
    if (n !== null && own.has(n)) m.done.push(n);
    byUser.set(r.user_id, m);
  }
  return [...byUser.values()];
}

// ---------- leaders' tools: schedule, register, co-leaders, membership, code ----------

export type GroupResult = { ok: true; code?: string } | { error: string };
export const NOT_A_LEADER = 'Only this group’s leaders can do that.';
export const OWNER_ONLY = 'Only the group’s leader can change its co-leaders.';
const forbidden: GroupResult = { error: NOT_A_LEADER };

type Actor = { id: number; role: string };

/** The meeting day, time, place and first date. A null start clears the schedule. */
export async function setSchedule(
  db: Db,
  actor: Actor,
  cohortId: number,
  s: { startsOn: string | null; weekday: number | null; meetsAt: string | null; place: string | null },
): Promise<GroupResult> {
  if (!(await groupRole(db, actor, cohortId))) return forbidden;
  if (s.startsOn !== null && !isIsoDate(s.startsOn)) return { error: 'Pick a start date.' };
  const weekday = s.weekday !== null && Number.isInteger(s.weekday) && s.weekday >= 0 && s.weekday <= 6 ? s.weekday : null;
  const at = s.meetsAt && isClockTime(s.meetsAt) ? s.meetsAt : null;
  const place = s.place?.trim().slice(0, 120) || null;
  await db.query('UPDATE cohorts SET starts_on = $2, meets_weekday = $3, meets_at = $4, place = $5 WHERE id = $1', [cohortId, s.startsOn, weekday, at, place]);
  return { ok: true };
}

export async function cohortSkips(db: Db, cohortId: number): Promise<string[]> {
  return (await db.query<{ d: string }>('SELECT skip_on::text AS d FROM cohort_skips WHERE cohort_id = $1 ORDER BY skip_on', [cohortId])).map((r) => r.d);
}

/** Skip a week (or meet again that week). Later sessions move on by a week. */
export async function setSkip(db: Db, actor: Actor, cohortId: number, date: string, skip: boolean): Promise<GroupResult> {
  if (!(await groupRole(db, actor, cohortId))) return forbidden;
  if (!isIsoDate(date)) return { error: 'Pick a start date.' };
  if (skip) await db.query('INSERT INTO cohort_skips (cohort_id, skip_on) VALUES ($1, $2) ON CONFLICT DO NOTHING', [cohortId, date]);
  else await db.query('DELETE FROM cohort_skips WHERE cohort_id = $1 AND skip_on = $2', [cohortId, date]);
  return { ok: true };
}

export interface AttendanceRow { session_n: number; user_id: number; present: boolean }

/** The register for the course the group runs now, for its leaders only. Callers check groupRole first. */
export async function cohortAttendance(db: Db, cohortId: number): Promise<AttendanceRow[]> {
  return db.query<AttendanceRow>('SELECT a.session_n, a.user_id, a.present FROM cohort_attendance a JOIN cohorts c ON c.id = a.cohort_id AND c.course = a.course WHERE a.cohort_id = $1 ORDER BY a.session_n, a.user_id', [cohortId]);
}

/**
 * Keeps everyone in the group until the transaction ends: someone leaving at that moment waits, and then takes their
 * new register rows with them. Accounts first, then memberships, the order deleting an account goes in.
 */
export const holdMembers = (db: Db, cohortId: number) =>
  db.query('SELECT 1 FROM users u JOIN cohort_members m ON m.user_id = u.id WHERE m.cohort_id = $1 ORDER BY u.id FOR KEY SHARE OF u, m', [cohortId]);

/**
 * Take the register for one meeting: everyone in the group now is marked present if ticked,
 * absent if not. Ids that aren't members are ignored, so a forged form can't write about strangers.
 */
export async function recordAttendance(db: Db, actor: Actor, cohortId: number, sessionN: number, presentIds: number[], sessionCount: number): Promise<GroupResult> {
  if (!(await groupRole(db, actor, cohortId))) return forbidden;
  if (!Number.isInteger(sessionN) || sessionN < 1 || sessionN > sessionCount) return { error: 'Pick a session.' };
  const present = new Set(presentIds);
  await db.tx(async (t) => {
    // One register at a time per group, then its members. NO KEY: saves that only need the group to exist don't wait.
    const [{ course }] = await t.query<{ course: string }>('SELECT course FROM cohorts WHERE id = $1 FOR NO KEY UPDATE', [cohortId]);
    await holdMembers(t, cohortId);
    const members = (await t.query<{ user_id: number }>('SELECT user_id FROM cohort_members WHERE cohort_id = $1 ORDER BY user_id', [cohortId])).map((r) => r.user_id);
    for (const id of members) {
      await t.query(
        `INSERT INTO cohort_attendance (cohort_id, course, session_n, user_id, present, recorded_by) VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (cohort_id, course, session_n, user_id) DO UPDATE SET present = EXCLUDED.present, recorded_by = EXCLUDED.recorded_by, recorded_at = now()`,
        [cohortId, course, sessionN, id, present.has(id), actor.id],
      );
    }
  });
  return { ok: true };
}

/** Take someone out of the group. Their register goes too. They can rejoin only with the code. */
export async function removeMember(db: Db, actor: Actor, cohortId: number, userId: number): Promise<GroupResult> {
  if (!(await groupRole(db, actor, cohortId))) return forbidden;
  await leaveCohort(db, userId, cohortId);
  return { ok: true };
}

/** A new code: the old link, QR code and table cards stop working at once. */
export async function regenerateCode(db: Db, actor: Actor, cohortId: number): Promise<GroupResult> {
  if (!(await groupRole(db, actor, cohortId))) return forbidden;
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newCode();
    const taken = await db.query('SELECT 1 FROM cohorts WHERE code = $1', [code]);
    if (taken.length) continue;
    await db.query('UPDATE cohorts SET code = $2 WHERE id = $1', [cohortId, code]);
    return { ok: true, code };
  }
  throw new Error('could not allocate a cohort code');
}

export interface CoLeader { user_id: number; name: string; email: string }

export async function cohortLeaders(db: Db, cohortId: number): Promise<CoLeader[]> {
  return db.query<CoLeader>(
    'SELECT l.user_id, u.name, u.email FROM cohort_leaders l JOIN users u ON u.id = l.user_id WHERE l.cohort_id = $1 ORDER BY l.added_at',
    [cohortId],
  );
}

/** Add a co-leader by the email of an account that already exists. Leader and admins only. */
export async function addCoLeader(db: Db, actor: Actor, cohortId: number, email: string): Promise<GroupResult> {
  const role = await groupRole(db, actor, cohortId);
  if (role !== 'admin' && role !== 'leader') return { error: OWNER_ONLY };
  const e = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return { error: 'That email address does not look right.' };
  const rows = await db.query<{ id: number; leads: boolean }>(
    'SELECT u.id, (c.facilitator_id = u.id) AS leads FROM users u CROSS JOIN cohorts c WHERE u.email = $1 AND c.id = $2',
    [e, cohortId],
  );
  const u = rows[0];
  if (!u) return { error: 'No account uses that email yet. Ask them to make a free account first.' };
  if (u.leads) return { error: 'They already lead this group.' };
  await db.query('INSERT INTO cohort_leaders (cohort_id, user_id, added_by) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [cohortId, u.id, actor.id]);
  return { ok: true };
}

/** The leader or an admin removes a co-leader; a co-leader may also step down themselves. */
export async function removeCoLeader(db: Db, actor: Actor, cohortId: number, userId: number): Promise<GroupResult> {
  const role = await groupRole(db, actor, cohortId);
  const self = role === 'coleader' && actor.id === userId;
  if (role !== 'admin' && role !== 'leader' && !self) return { error: OWNER_ONLY };
  await db.query('DELETE FROM cohort_leaders WHERE cohort_id = $1 AND user_id = $2', [cohortId, userId]);
  return { ok: true };
}
