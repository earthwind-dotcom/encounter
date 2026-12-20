import type { Db } from './db';
import { isItemKey } from './courses';
import { MAX_ENTRY } from './autosave';
import { APPENDED } from './notebook';

/**
 * The small writes behind the server actions (src/app/actions.ts) that the Claude connector makes
 * too (src/lib/connector/tools/write.ts), so both follow one set of rules. Who may call them is
 * decided by the caller; each touches only the person whose id it is given.
 */

/** Marks an item done, or not. True when marking it done was new. */
export async function setDone(db: Db, userId: number, itemKey: string, done: boolean): Promise<boolean> {
  if (!done) {
    await db.query('DELETE FROM progress WHERE user_id = $1 AND item_key = $2', [userId, itemKey]);
    return false;
  }
  return (await db.query('INSERT INTO progress (user_id, item_key) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING item_key', [userId, itemKey])).length > 0;
}

/** A practice is checked in for today, give or take a day for time zones, so nobody back-fills a streak. */
export const isPracticeDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && Math.abs(Date.parse(`${day}T12:00:00Z`) - Date.now()) < 36 * 3_600_000;

/** "I did the practice today", or not. True when it is that day's first check-in. */
export async function setPracticeDay(db: Db, userId: number, itemKey: string, day: string, on: boolean): Promise<boolean> {
  if (!on) {
    await db.query('DELETE FROM practice_log WHERE user_id = $1 AND day = $2', [userId, day]);
    return false;
  }
  const before = await db.query('SELECT 1 FROM practice_log WHERE user_id = $1 AND day = $2', [userId, day]);
  await db.query(
    `INSERT INTO practice_log (user_id, day, item_key) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, day) DO UPDATE SET item_key = EXCLUDED.item_key`,
    [userId, day, itemKey],
  );
  return !before.length;
}

/** Saves a person's own note. Empty removes it; too long is refused, never cut short. */
export async function writeNote(db: Db, userId: number, itemKey: string, body: string): Promise<boolean> {
  if (!isItemKey(itemKey) || typeof body !== 'string' || body.length > MAX_ENTRY) return false;
  if (body.trim() === '') {
    await db.query('DELETE FROM notes WHERE user_id = $1 AND item_key = $2', [userId, itemKey]);
  } else {
    await db.query(
      `INSERT INTO notes (user_id, item_key, body) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, item_key) DO UPDATE SET body = EXCLUDED.body, updated_at = now()`,
      [userId, itemKey, body],
    );
  }
  return true;
}

/**
 * Adds to a note inside the one statement that writes it, so words saved in the same instant are kept. False means it
 * came out too long: call this in a transaction and roll it back.
 */
export async function addToNote(db: Db, userId: number, itemKey: string, add: string): Promise<boolean> {
  if (!isItemKey(itemKey)) return false;
  const [row] = await db.query<{ body: string }>(
    `INSERT INTO notes AS x (user_id, item_key, body) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, item_key) DO UPDATE SET body = ${APPENDED}, updated_at = now() RETURNING body`,
    [userId, itemKey, add.trim()],
  );
  return row.body.length <= MAX_ENTRY;
}

export const TALK_STATUS = ['new', 'replied', 'closed'] as const;
/** Where a Talk message stands. Callers check canReadTalk first. False when there is no such message. */
export async function setTalkStatus(db: Db, id: number, status: (typeof TALK_STATUS)[number]): Promise<boolean> {
  const rows = await db.query(
    `UPDATE conversation_requests SET status = $1,
       replied_at = CASE WHEN $1 = 'replied' THEN COALESCE(replied_at, now()) ELSE replied_at END
     WHERE id = $2 RETURNING id`,
    [status, id],
  );
  return rows.length > 0;
}
