import type { Db } from './db';
import { COURSE_IDS, coursePrefix } from './courses';
import { cleanPeopleQuery, PEOPLE_PAGE } from './repo';

/**
 * The admin's view of each learner's progress (/facilitate/learners). Completion data only: which
 * lessons, sessions, Hard Questions and Library articles a person marked done, and when, plus
 * (on one learner's page) their own answer to "Where are you with following Jesus?" if they gave
 * one (Irwin, 2026-12-13; the privacy page says so).
 *
 * What these reads never touch, by design (tests/learner-progress.test.ts checks the SQL): notes,
 * notebook studies or entries, Talk messages, what they last opened
 * (last_visited is read for its time only), practice days, and the new-follower and leader steps.
 */

/** The progress kinds an admin sees: every course's lessons, Hard Questions and Library articles. */
export const VISIBLE_PREFIXES = [...COURSE_IDS.map(coursePrefix), 'question:', 'library:'] as const;

export interface LearnerRow {
  id: number;
  name: string;
  email: string;
  role: string;
  created_at: Date;
  /** The latest of: a lesson opened (time only) or anything marked done. Null when never active. */
  last_active: Date | null;
}

/** A page number from the URL: a whole number from 1, or 1. */
export const cleanPage = (p: unknown) => (typeof p === 'string' && /^[1-9]\d{0,5}$/.test(p) ? Number(p) : 1);

const likeTerm = (q: string) => {
  const term = cleanPeopleQuery(q);
  return term ? `%${term.toLowerCase().replace(/[\\%_]/g, (m) => `\\${m}`)}%` : null;
};

/**
 * Everyone with an account, most recently active first (never active last, newest account first
 * among them). `q` matches any part of a name or email, as the People table does. `more` is true
 * when there is a page after this one.
 */
export async function listLearners(
  db: Db,
  { q = '', page = 1, limit = PEOPLE_PAGE }: { q?: string; page?: number; limit?: number } = {},
): Promise<{ learners: LearnerRow[]; more: boolean }> {
  const size = Math.max(1, Math.min(Math.trunc(limit) || PEOPLE_PAGE, 200));
  const offset = (Math.max(1, Math.trunc(page) || 1) - 1) * size;
  const rows = await db.query<LearnerRow>(
    `SELECT u.id, u.name, u.email, u.role, u.created_at,
            GREATEST((SELECT max(v.updated_at) FROM last_visited v WHERE v.user_id = u.id),
                     (SELECT max(p.completed_at) FROM progress p WHERE p.user_id = u.id)) AS last_active
       FROM users u
      WHERE ($1::text IS NULL OR lower(u.name) LIKE $1 ESCAPE '\\' OR lower(u.email) LIKE $1 ESCAPE '\\')
      ORDER BY last_active DESC NULLS LAST, u.id DESC
      LIMIT $2 OFFSET $3`,
    [likeTerm(q), size + 1, offset],
  );
  const more = rows.length > size;
  return { learners: more ? rows.slice(0, size) : rows, more };
}

/** The course lesson keys (`course:3`, `study:20`) each of these people has marked done. */
export async function lessonKeysFor(db: Db, userIds: number[]): Promise<Map<number, Set<string>>> {
  const out = new Map<number, Set<string>>(userIds.map((id) => [id, new Set<string>()]));
  if (!userIds.length) return out;
  const prefixes = COURSE_IDS.map(coursePrefix);
  const ids = userIds.map((_, i) => `$${i + 1}`).join(', ');
  const like = prefixes.map((_, i) => `starts_with(item_key, $${userIds.length + i + 1})`).join(' OR ');
  const rows = await db.query<{ user_id: number; item_key: string }>(`SELECT user_id, item_key FROM progress WHERE user_id IN (${ids}) AND (${like})`, [
    ...userIds,
    ...prefixes,
  ]);
  for (const r of rows) out.get(r.user_id)?.add(r.item_key);
  return out;
}

export interface LearnerGroup {
  id: number;
  name: string;
  archived: boolean;
  /** member, leader (the group's facilitator) or coleader. */
  role: 'member' | 'leader' | 'coleader';
  since: Date;
}

export interface LearnerDetail {
  user: { id: number; name: string; email: string; role: string; created_at: Date };
  lastActive: Date | null;
  /** Completed items an admin may see (VISIBLE_PREFIXES), newest first. */
  done: { item_key: string; completed_at: Date }[];
  groups: LearnerGroup[];
  /** Their answer to the optional stage question, if they gave one. Admins only. */
  stage: { stage: string; updated_at: Date } | null;
}

/** One learner's completion record, or null when there is no such account. */
export async function learnerDetail(db: Db, userId: number): Promise<LearnerDetail | null> {
  const [user] = await db.query<LearnerDetail['user']>('SELECT id, name, email, role, created_at FROM users WHERE id = $1', [userId]);
  if (!user) return null;
  const like = VISIBLE_PREFIXES.map((_, i) => `starts_with(item_key, $${i + 2})`).join(' OR ');
  const [done, groups, [active], [stage]] = await Promise.all([
    db.query<{ item_key: string; completed_at: Date }>(`SELECT item_key, completed_at FROM progress WHERE user_id = $1 AND (${like}) ORDER BY completed_at DESC, item_key`, [
      userId,
      ...VISIBLE_PREFIXES,
    ]),
    db.query<LearnerGroup>(
      `SELECT c.id, c.name, c.archived, 'member' AS role, m.joined_at AS since FROM cohort_members m JOIN cohorts c ON c.id = m.cohort_id WHERE m.user_id = $1
       UNION ALL
       SELECT c.id, c.name, c.archived, 'leader' AS role, c.created_at AS since FROM cohorts c WHERE c.facilitator_id = $1
       UNION ALL
       SELECT c.id, c.name, c.archived, 'coleader' AS role, l.added_at AS since FROM cohort_leaders l JOIN cohorts c ON c.id = l.cohort_id WHERE l.user_id = $1
       ORDER BY since DESC`,
      [userId],
    ),
    db.query<{ last_active: Date | null }>(
      `SELECT GREATEST((SELECT max(updated_at) FROM last_visited WHERE user_id = $1), (SELECT max(completed_at) FROM progress WHERE user_id = $1)) AS last_active`,
      [userId],
    ),
    db.query<{ stage: string; updated_at: Date }>('SELECT stage, updated_at FROM journey_stage WHERE user_id = $1', [userId]),
  ]);
  return { user, lastActive: active?.last_active ?? null, done, groups, stage: stage ?? null };
}
