import 'server-only';
import { getDb } from './db';
import { getSessions } from './content';
import { getLessons } from './study';
import { lastVisits, pickUp, type LastVisit } from './last-visited';
import { currentIn } from './learner-home';
import type { Lang } from './i18n';

/**
 * What the index pages know about a member: what they finished, their current course session
 * (the one "for my session" means), their last Library article, and which practices they have
 * checked in. Progress here is only finished items and practice days, never a faith decision.
 */
export interface IndexMember {
  done: Set<string>;
  /** The course session they are on: the member home's Continue when it points into the course, else the first one not done. */
  session: number | null;
  lastLibrary: LastVisit | undefined;
  /** practice slug → number of days they checked it in. */
  practiceDays: Map<string, number>;
}

/** The course session "for my session" points at, from the same pick-up the home and /course use. */
export function sessionFor(target: ReturnType<typeof pickUp>, done: Set<string>, sessions: number[]): number | null {
  const n = currentIn(target, 'course');
  if (n !== null) return n;
  return sessions.find((s) => !done.has(`course:${s}`)) ?? null;
}

export async function indexMember(userId: number, lang: Lang): Promise<IndexMember> {
  const db = await getDb();
  const [progress, visits, days] = await Promise.all([
    db.query<{ item_key: string }>('SELECT item_key FROM progress WHERE user_id = $1', [userId]),
    lastVisits(db, userId),
    db.query<{ item_key: string; n: number }>(
      `SELECT item_key, count(*)::int AS n FROM practice_log WHERE user_id = $1 AND item_key LIKE 'practice:%' GROUP BY item_key`,
      [userId],
    ),
  ]);
  const done = new Set(progress.map((r) => r.item_key));
  const sessions = getSessions(lang).map((s) => s.n);
  const target = pickUp(visits.lesson, done, { course: sessions.length, study: getLessons(lang).length });
  return {
    done,
    session: sessionFor(target, done, sessions),
    lastLibrary: visits.library,
    practiceDays: new Map(days.map((r) => [r.item_key.slice('practice:'.length), Number(r.n)])),
  };
}
