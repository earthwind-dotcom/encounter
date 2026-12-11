import type { Db } from './db';
import { isJourneyStage, type JourneyStage } from './journey';

/**
 * Typed reads that pages used to run as inline SQL (F191, the narrow version): the member's stage,
 * their latest notes, the admin people list, and a course's notes and practice days. Each takes the
 * Db, so tests run them against createTestDb (tests/repo.test.ts).
 */

/**
 * A member's private answer to "Where are you with following Jesus?", or null when they haven't
 * answered (or chose "I'd rather not say", which deletes it). Only ever read for that member.
 */
export async function stageOf(db: Db, userId: number): Promise<JourneyStage | null> {
  const [row] = await db.query<{ stage: string }>('SELECT stage FROM journey_stage WHERE user_id = $1', [userId]);
  return row && isJourneyStage(row.stage) ? row.stage : null;
}

/** How many people say "ready to start" and "following": aggregate only, for admins (never per person). */
export async function stageCounts(db: Db): Promise<{ users: number; ready: number; following: number }> {
  const [row] = await db.query<{ users: number; ready: number; following: number }>(`SELECT
      (SELECT count(*)::int FROM users) AS users,
      (SELECT count(*)::int FROM journey_stage WHERE stage = 'ready') AS ready,
      (SELECT count(*)::int FROM journey_stage WHERE stage = 'following') AS following`);
  return row ?? { users: 0, ready: 0, following: 0 };
}

export interface NoteRow {
  item_key: string;
  body: string;
  /** Postgres timestamp text, sortable as a string. */
  updated_at: string;
}

/** A member's most recently written notes, newest first. */
export async function recentNotes(db: Db, userId: number, limit = 3): Promise<NoteRow[]> {
  return db.query<NoteRow>('SELECT item_key, body, updated_at::text FROM notes WHERE user_id = $1 ORDER BY updated_at DESC LIMIT $2', [
    userId,
    Math.max(1, Math.min(Math.trunc(limit) || 1, 200)),
  ]);
}

/** A member's most recent notebook answers (Reading the Bible Well), newest first, with the passage each was on. */
export async function recentAnswers(db: Db, userId: number, limit = 3): Promise<{ field: string; body: string; updated_at: string; passage: string; study_id: number }[]> {
  return db.query(
    `SELECT e.field, e.body, e.updated_at::text, s.passage, s.id AS study_id FROM notebook_entries e
       JOIN notebook_studies s ON s.id = e.study_id WHERE s.user_id = $1 ORDER BY e.updated_at DESC LIMIT $2`,
    [userId, Math.max(1, Math.min(Math.trunc(limit) || 1, 200))],
  );
}

/** A member's notes whose key starts with `prefix` (e.g. `course:` for everything written in The Course). */
export async function notesWithPrefix(db: Db, userId: number, prefix: string): Promise<{ item_key: string; body: string }[]> {
  return db.query<{ item_key: string; body: string }>('SELECT item_key, body FROM notes WHERE user_id = $1 AND starts_with(item_key, $2)', [userId, prefix]);
}

/** The number of days a member checked in a practice whose key starts with `prefix`. */
export async function practiceDayCount(db: Db, userId: number, prefix: string): Promise<number> {
  const [row] = await db.query<{ n: number }>('SELECT count(DISTINCT day)::int AS n FROM practice_log WHERE user_id = $1 AND starts_with(item_key, $2)', [userId, prefix]);
  return row?.n ?? 0;
}

/** The day (UTC) and key of a member's latest finished lesson in the course with this prefix. */
export async function lastDone(db: Db, userId: number, prefix: string): Promise<{ day: string; item_key: string } | null> {
  const [row] = await db.query<{ day: string; item_key: string }>(
    `SELECT item_key, (completed_at AT TIME ZONE 'UTC')::date::text AS day FROM progress
      WHERE user_id = $1 AND starts_with(item_key, $2) ORDER BY completed_at DESC LIMIT 1`,
    [userId, prefix],
  );
  return row ?? null;
}

export interface UserRow {
  id: number;
  name: string;
  email: string;
  role: string;
  created_at: Date;
}

export const PEOPLE_PAGE = 50;
const MAX_QUERY = 120;

/** A search typed by an admin, cleaned: trimmed, spaces collapsed, at most 120 characters. */
export const cleanPeopleQuery = (q: unknown) => (typeof q === 'string' ? q.replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY) : '');
/** A cursor from the URL: a positive whole number (the last id on the page before), or null. */
export const cleanCursor = (c: unknown) => (typeof c === 'string' && /^[1-9]\d{0,9}$/.test(c) ? Number(c) : null);

/**
 * The admin people list: newest first, `limit` at a time. `q` matches any part of a name or email,
 * case ignored (% and _ are literal). `cursor` is the id of the last person on the previous page;
 * `next` is the cursor for the page after this one, or null when there is none.
 */
export async function listUsers(
  db: Db,
  { q = '', cursor = null, limit = PEOPLE_PAGE }: { q?: string; cursor?: number | null; limit?: number } = {},
): Promise<{ users: UserRow[]; next: number | null }> {
  const size = Math.max(1, Math.min(Math.trunc(limit) || PEOPLE_PAGE, 200));
  const term = cleanPeopleQuery(q);
  const like = term ? `%${term.toLowerCase().replace(/[\\%_]/g, (m) => `\\${m}`)}%` : null;
  const rows = await db.query<UserRow>(
    `SELECT id, name, email, role, created_at FROM users
      WHERE ($1::text IS NULL OR lower(name) LIKE $1 ESCAPE '\\' OR lower(email) LIKE $1 ESCAPE '\\')
        AND ($2::int IS NULL OR id < $2)
      ORDER BY id DESC LIMIT $3`,
    [like, cursor, size + 1],
  );
  const more = rows.length > size;
  const users = more ? rows.slice(0, size) : rows;
  return { users, next: more ? users[users.length - 1].id : null };
}
