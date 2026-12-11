import type { Db } from './db';
import { isLang, type Lang } from './i18n';
import { COURSE_IDS, COURSE_KEY, courseHref, courseKey, parseCourseKey, type CourseId } from './courses';

/**
 * Where a member left off. Two slots per person: the last lesson of any registered course
 * (src/lib/courses.ts) they opened (with the step they were reading), and the last Library article. The pages write it
 * (on render, and as the lit step changes); the member home reads it for "Pick up where you left off".
 * Private to the person; no facilitator or group ever sees it.
 */
export type VisitKind = 'lesson' | 'library';

export interface Step {
  id: string;
  index: number;
  /** The step's heading, in the language it was read in. */
  label: string;
  lang: Lang;
}

export interface LastVisit {
  itemKey: string;
  step: Step | null;
  updatedAt: string;
}

const LIBRARY_KEY = /^library:[a-z0-9-]{1,40}\/[a-z0-9-]{1,120}$/;
const STEP_ID = /^[a-z0-9][a-z0-9-]{0,80}$/;
export const MAX_STEP_LABEL = 120;

/** Which slot an item key belongs in, or null when it isn't something we keep a place for. */
export function kindOf(itemKey: unknown): VisitKind | null {
  if (typeof itemKey !== 'string') return null;
  if (COURSE_KEY.test(itemKey)) return 'lesson';
  if (LIBRARY_KEY.test(itemKey)) return 'library';
  return null;
}

/** A step as sent from the page, cleaned, or null if it doesn't look like one of ours. */
export function cleanStep(v: { id?: unknown; index?: unknown; label?: unknown; lang?: unknown }): Step | null {
  const { id, index, label, lang } = v;
  if (typeof id !== 'string' || !STEP_ID.test(id)) return null;
  if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index > 60) return null;
  if (typeof label !== 'string' || !label.trim() || !isLang(lang)) return null;
  return { id, index, label: label.replace(/\s+/g, ' ').trim().slice(0, MAX_STEP_LABEL), lang };
}

/**
 * Opening a page. The same lesson again keeps its step (they are coming back to it);
 * a different one starts with no step until they scroll.
 */
export async function recordVisit(db: Db, userId: number, itemKey: string): Promise<boolean> {
  const kind = kindOf(itemKey);
  if (!kind) return false;
  await db.query(
    `INSERT INTO last_visited (user_id, kind, item_key) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, kind) DO UPDATE SET
       step_id    = CASE WHEN last_visited.item_key = EXCLUDED.item_key THEN last_visited.step_id END,
       step_index = CASE WHEN last_visited.item_key = EXCLUDED.item_key THEN last_visited.step_index END,
       step_label = CASE WHEN last_visited.item_key = EXCLUDED.item_key THEN last_visited.step_label END,
       step_lang  = CASE WHEN last_visited.item_key = EXCLUDED.item_key THEN last_visited.step_lang END,
       item_key   = EXCLUDED.item_key,
       updated_at = now()`,
    [userId, kind, itemKey],
  );
  return true;
}

/** The step a reader is on in a lesson. Lessons only: articles have no steps. */
export async function recordStep(db: Db, userId: number, itemKey: string, step: Step): Promise<boolean> {
  if (kindOf(itemKey) !== 'lesson') return false;
  const clean = cleanStep(step);
  if (!clean) return false;
  await db.query(
    `INSERT INTO last_visited (user_id, kind, item_key, step_id, step_index, step_label, step_lang)
     VALUES ($1, 'lesson', $2, $3, $4, $5, $6)
     ON CONFLICT (user_id, kind) DO UPDATE SET item_key = EXCLUDED.item_key, step_id = EXCLUDED.step_id,
       step_index = EXCLUDED.step_index, step_label = EXCLUDED.step_label, step_lang = EXCLUDED.step_lang, updated_at = now()`,
    [userId, itemKey, clean.id, clean.index, clean.label, clean.lang],
  );
  return true;
}

export async function lastVisits(db: Db, userId: number): Promise<Partial<Record<VisitKind, LastVisit>>> {
  const rows = await db.query<{
    kind: VisitKind;
    item_key: string;
    step_id: string | null;
    step_index: number | null;
    step_label: string | null;
    step_lang: string | null;
    updated_at: string;
  }>('SELECT kind, item_key, step_id, step_index, step_label, step_lang, updated_at::text FROM last_visited WHERE user_id = $1', [userId]);
  const out: Partial<Record<VisitKind, LastVisit>> = {};
  for (const r of rows) {
    const step =
      r.step_id && r.step_index !== null && r.step_label && isLang(r.step_lang)
        ? { id: r.step_id, index: r.step_index, label: r.step_label, lang: r.step_lang }
        : null;
    out[r.kind] = { itemKey: r.item_key, step, updatedAt: r.updated_at };
  }
  return out;
}

/** A course in the registry: 'course' or 'study' today. */
export type Track = CourseId;
export const itemHref = (itemKey: string) => {
  const k = parseCourseKey(itemKey);
  if (k) return courseHref(k.course, k.n);
  return itemKey.startsWith('library:') ? `/${itemKey.replace(':', '/')}` : '/';
};

/**
 * What the "pick up" card offers:
 * - resume: the lesson they last opened, still not done, at the step they were on;
 * - next: they finished that one (or have progress but no recorded visit), so the next open item;
 * - start: a brand-new member (Session 1 and Lesson 1);
 * - finished: both courses done.
 */
export type PickUp =
  | { mode: 'resume'; itemKey: string; track: Track; n: number; step: Step | null; href: string }
  | { mode: 'next'; itemKey: string; track: Track; n: number; href: string }
  | { mode: 'start' }
  | { mode: 'finished' };

/**
 * A track's items: a count means 1 to N in order (the course's sessions); a list is the item numbers
 * in course order (the study, whose kinds-of-writing lessons are numbered 20 and up but sit between
 * 15 and 19, see src/lib/study.ts).
 */
export type TrackItems = number | readonly number[];
export const trackOrder = (items: TrackItems): readonly number[] =>
  typeof items === 'number' ? Array.from({ length: items }, (_, i) => i + 1) : items;

export function pickUp(last: LastVisit | undefined, done: Set<string>, totals: Record<Track, TrackItems>): PickUp {
  const items = Object.fromEntries(COURSE_IDS.map((c) => [c, trackOrder(totals[c])])) as Record<Track, readonly number[]>;
  // The first item not done, walking on from `after` (an item number) in course order, then wrapping round.
  const firstOpen = (track: Track, after?: number) => {
    const list = items[track];
    const from = after === undefined ? 0 : list.indexOf(after) + 1;
    for (const n of [...list.slice(from), ...list.slice(0, from)]) if (!done.has(courseKey(track, n))) return n;
    return null;
  };
  const next = (track: Track, n: number): PickUp => ({ mode: 'next', itemKey: courseKey(track, n), track, n, href: courseHref(track, n) });
  const k = last ? parseCourseKey(last.itemKey) : null;
  if (last && k) {
    const { course: track, n } = k;
    const known = items[track].includes(n);
    if (known && !done.has(last.itemKey)) {
      const href = `${courseHref(track, n)}${last.step ? `#${last.step.id}` : ''}`;
      return { mode: 'resume', itemKey: last.itemKey, track, n, step: last.step, href };
    }
    // A visit to an item that no longer exists walks on from the last one.
    const same = firstOpen(track, known ? n : items[track].at(-1));
    if (same) return next(track, same);
    // Then the other courses, in registry order.
    for (const other of COURSE_IDS) {
      if (other === track) continue;
      const o = firstOpen(other);
      if (o) return next(other, o);
    }
    return { mode: 'finished' };
  }
  const started = (track: Track) => [...done].some((key) => parseCourseKey(key)?.course === track);
  const begun = COURSE_IDS.filter(started);
  if (!begun.length) return { mode: 'start' };
  // Prefer a course they have been working in (registry order when it's several), then the rest.
  for (const track of [...begun, ...COURSE_IDS.filter((c) => !begun.includes(c))]) {
    const n = firstOpen(track);
    if (n) return next(track, n);
  }
  return { mode: 'finished' };
}
