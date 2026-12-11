import { randomInt } from 'node:crypto';
import type { Db } from './db';
import { firstName } from './join';
import { asGroupCourse, progressPrefix, unitNumber, type GroupCourse } from './group-course';

/**
 * Cohorts: a group working through a course with a facilitator: The Course or Reading the Bible
 * Well (`course`, migration 15). A member shares only which sessions or lessons of that course
 * they've marked done. Notes and "where are you with Jesus" stay private.
 */
export interface Cohort {
  id: number;
  name: string;
  code: string;
  facilitator_id: number | null;
  facilitator_name?: string | null;
  starts_on: string | null;
  archived: boolean;
  /** Which course the group runs: 'course' (The Course) or 'study' (Reading the Bible Well). */
  course: GroupCourse;
}

const COLS = 'c.id, c.name, c.code, c.facilitator_id, c.starts_on::text, c.archived, c.course';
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

export async function leaveCohort(db: Db, userId: number, cohortId: number): Promise<void> {
  await db.query('DELETE FROM cohort_members WHERE cohort_id = $1 AND user_id = $2', [cohortId, userId]);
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

/** Admins see every cohort; facilitators see the ones they lead. */
export async function cohortsForFacilitator(db: Db, user: { id: number; role: string }): Promise<Cohort[]> {
  const all = user.role === 'admin';
  const rows = await db.query<Cohort>(
    `SELECT ${COLS}, u.name AS facilitator_name
       FROM cohorts c LEFT JOIN users u ON u.id = c.facilitator_id
      WHERE ($1::boolean OR c.facilitator_id = $2)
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
 * is theirs and stays; the leader's grid simply reads the other course's keys.
 */
export async function setCohortCourse(db: Db, cohortId: number, course: GroupCourse): Promise<void> {
  await db.query('UPDATE cohorts SET course = $1 WHERE id = $2', [asGroupCourse(course), cohortId]);
}

export async function canManageCohort(db: Db, user: { id: number; role: string }, cohortId: number): Promise<boolean> {
  if (user.role === 'admin') return true;
  if (user.role !== 'facilitator') return false;
  const rows = await db.query('SELECT 1 FROM cohorts WHERE id = $1 AND facilitator_id = $2', [cohortId, user.id]);
  return rows.length > 0;
}

export interface MemberProgress {
  user_id: number;
  name: string;
  joined_at: string;
  done: number[];
}

/**
 * Which sessions (The Course) or lessons (Reading the Bible Well) each member has marked done, for
 * the course the group runs. Deliberately nothing else: `done` holds session or lesson numbers (the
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
  const byUser = new Map<number, MemberProgress>();
  for (const r of rows) {
    const m = byUser.get(r.user_id) ?? { user_id: r.user_id, name: r.name, joined_at: new Date(r.joined_at).toISOString(), done: [] };
    const n = r.item_key ? unitNumber(course, r.item_key) : null;
    if (n !== null) m.done.push(n);
    byUser.set(r.user_id, m);
  }
  return [...byUser.values()];
}
