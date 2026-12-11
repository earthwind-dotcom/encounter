import 'server-only';
import { getSessions, renderMarkdown, type Session } from './content';
import { getDb } from './db';
import { splitLessonBlocks } from './lesson-blocks';
import type { Lang } from './i18n';

/**
 * The solo learner's depth (critic panel F99, F100, F104): saved reflections, the part-end
 * "Looking back" card, and the read vs practised states. All of it is the member's own, read only
 * for them: never shared with a group or a facilitator (account page promise, F104 skeptic note).
 */

/** The private note a session's reflection prompt saves to (notes.item_key). */
export const reflectKey = (n: number, id: string) => `course:${n}/reflect/${id}`;

/** A session's reflection prompts, in page order, as the session page renders them. */
export function sessionReflections(s: Session, lang: Lang): { id: string; prompt: string }[] {
  return splitLessonBlocks(renderMarkdown(s.participant, s.translated ? lang : 'en')).flatMap((b) => (b.kind === 'reflect' ? [{ id: b.id, prompt: b.prompt }] : []));
}

/** Which sessions a practice check-in names: the session's own key, or its guided practice. */
export function practisedFrom(keys: string[], sessions: Pick<Session, 'n' | 'practiceSlug'>[]): Set<number> {
  const out = new Set<number>();
  for (const k of keys) {
    const m = /^course:(\d+)$/.exec(k);
    if (m) out.add(Number(m[1]));
    else if (k.startsWith('practice:')) for (const s of sessions) if (s.practiceSlug && `practice:${s.practiceSlug}` === k) out.add(s.n);
  }
  return out;
}

/** Days checked in per practice key, for one member. */
async function practiceCounts(userId: number): Promise<Map<string, number>> {
  const rows = await (await getDb()).query<{ item_key: string; n: number }>('SELECT item_key, count(*)::int AS n FROM practice_log WHERE user_id = $1 GROUP BY item_key', [userId]);
  return new Map(rows.map((r) => [r.item_key, Number(r.n)]));
}

/** The sessions whose practice this member has tried at least once (F104). A failed read shows none. */
export async function practisedSessions(userId: number): Promise<Set<number>> {
  try {
    return practisedFrom([...(await practiceCounts(userId)).keys()], getSessions('en'));
  } catch (err) {
    console.error('depth: could not read practice_log', err);
    return new Set();
  }
}

export interface Lookback {
  reflections: { n: number; title: string; prompt: string; body: string }[];
  practices: { n: number; practice: string; days: number }[];
}

/** What a member wrote and practised in one part, for its "Looking back" card. Only their own. */
export async function partLookback(userId: number, part: string, lang: Lang): Promise<Lookback> {
  const sessions = getSessions(lang).filter((s) => s.unit === part);
  const prompts = sessions.flatMap((s) => sessionReflections(s, lang).map((r) => ({ n: s.n, title: s.title, prompt: r.prompt, key: reflectKey(s.n, r.id) })));
  const db = await getDb();
  const [notes, counts] = await Promise.all([
    prompts.length ? db.query<{ item_key: string; body: string }>('SELECT item_key, body FROM notes WHERE user_id = $1 AND item_key = ANY($2)', [userId, prompts.map((p) => p.key)]) : Promise.resolve([]),
    practiceCounts(userId),
  ]);
  const body = new Map(notes.map((r) => [r.item_key, r.body]));
  return {
    reflections: prompts.filter((p) => body.get(p.key)?.trim()).map((p) => ({ n: p.n, title: p.title, prompt: p.prompt, body: body.get(p.key)!.trim() })),
    practices: sessions
      .filter((s) => s.practice)
      .map((s) => ({ n: s.n, practice: s.practice, days: (counts.get(`course:${s.n}`) ?? 0) + (s.practiceSlug ? counts.get(`practice:${s.practiceSlug}`) ?? 0 : 0) })),
  };
}
