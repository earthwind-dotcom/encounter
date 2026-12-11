import type { Db } from './db';

/**
 * The private answer to "Where are you with following Jesus?". Every answer is a fine answer, and
 * none of them reaches anyone else: saving or clearing a stage never writes to conversation_requests
 * and never notifies a facilitator. Only the "real person" button (a link to /talk) can start that.
 */
export const JOURNEY_STAGES = ['curious', 'exploring', 'ready', 'following', 'taking_space', 'not_for_me'] as const;
export type JourneyStage = (typeof JOURNEY_STAGES)[number];

export const isJourneyStage = (s: unknown): s is JourneyStage => (JOURNEY_STAGES as readonly unknown[]).includes(s);

export async function saveStage(db: Db, userId: number, stage: string): Promise<boolean> {
  if (!isJourneyStage(stage)) return false;
  await db.query(
    `INSERT INTO journey_stage (user_id, stage) VALUES ($1, $2)
     ON CONFLICT (user_id) DO UPDATE SET stage = EXCLUDED.stage, updated_at = now()`,
    [userId, stage],
  );
  return true;
}

/** "I'd rather not say": forget the answer entirely rather than storing a non-answer. */
export async function clearStage(db: Db, userId: number): Promise<void> {
  await db.query('DELETE FROM journey_stage WHERE user_id = $1', [userId]);
}
