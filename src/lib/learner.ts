import 'server-only';
import { getDb, type Db } from './db';
import { getCurrentUser } from './session';
import { t, type Lang } from './i18n';
import { recordVisit } from './last-visited';

/** Everything a page needs to render LearnerTools for one item. */
export async function learnerState(itemKey: string, lang: Lang) {
  const user = await getCurrentUser();
  let done = false;
  let note = '';
  if (user) {
    const db = await getDb();
    const [p, n] = await Promise.all([
      db.query('SELECT 1 FROM progress WHERE user_id = $1 AND item_key = $2', [user.id, itemKey]),
      db.query<{ body: string }>('SELECT body FROM notes WHERE user_id = $1 AND item_key = $2', [user.id, itemKey]),
    ]);
    done = p.length > 0;
    note = n[0]?.body ?? '';
  }
  return {
    itemKey,
    signedIn: !!user,
    initialDone: done,
    initialNote: note,
    labels: {
      markDone: t('markDone', lang),
      done: t('done', lang),
      signInToTrack: t('signInToTrack', lang),
      yourNotes: t('yourNotes', lang),
      notesHint: t('notesHint', lang),
      save: t('save', lang),
      saved: t('saved', lang),
      saving: t('saving', lang),
      saveError: t('saveError', lang),
    },
  };
}

export async function completedKeys(userId: number): Promise<Set<string>> {
  const rows = await (await getDb()).query<{ item_key: string }>('SELECT item_key FROM progress WHERE user_id = $1', [userId]);
  return new Set(rows.map((r) => r.item_key));
}

/**
 * Remembers that a member opened this lesson or article, for "Pick up where you left off".
 * Never lets a failed write break the page they are reading.
 */
export async function noteVisit(userId: number, itemKey: string): Promise<void> {
  try {
    await recordVisit(await getDb(), userId, itemKey);
  } catch (err) {
    console.error('last-visited: could not record', err);
  }
}

/** Whether a member has answered the optional faith-status question (journey_stage). */
export async function stageAnswered(db: Db, userId: number): Promise<boolean> {
  const rows = await db.query<{ stage: string }>('SELECT stage FROM journey_stage WHERE user_id = $1', [userId]);
  return rows.length > 0;
}

/** The same, on the app's database; a failed read never blocks the page (it just doesn't ask). */
export async function hasStage(userId: number): Promise<boolean> {
  try {
    return await stageAnswered(await getDb(), userId);
  } catch {
    return true;
  }
}
