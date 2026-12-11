/**
 * Honest measures: what Encounter counts, and what it never counts. Pure, so it can be tested.
 *
 * A measure is an anonymous daily tally: (day, event, page or lesson, language) -> count. No user
 * id, no IP, no cookie, no user agent, no answers, no notes, no Talk content. A row can never say
 * what one person did, only how many times something happened on a day.
 *
 * What is never counted (ROADMAP "Measures", decision P3): anyone's answer to the stage question,
 * the offer, a yes or a no, a decision, or what a Talk message is about. The list of events below
 * is closed, the database refuses any other name (migration 13's CHECK), and
 * tests/measures.test.ts fails if a name that sounds like an answer is ever added.
 */
import type { Lang } from './i18n';

export const MEASURE_EVENTS = [
  'page_view', // a page was opened (client beacon, path only, no query string)
  'session_started', // a course session was opened by someone who can read it
  'session_done', // a course session was marked done (first time only)
  'lesson_started', // a Reading the Bible Well lesson was opened by someone who can read it
  'lesson_done', // a study lesson was marked done (first time only)
  'read_to_end', // the reader reached the end of a Hard Question, session or lesson
  'practice_checkin', // "I did it today" on a practice (first tap of the day only)
] as const;
export type MeasureEvent = (typeof MEASURE_EVENTS)[number];

/** Events a browser may report. Done and check-in are counted on the server, never from the page. */
export const BEACON_EVENTS: readonly MeasureEvent[] = ['page_view', 'session_started', 'lesson_started', 'read_to_end'];

/**
 * Words that would make an event a tally of faith or of something private. An event name that
 * matches is refused, and the tests fail if one is added to MEASURE_EVENTS. (Items are only ever
 * content pages, by the fixed shapes below, so a slug like "breath-prayer" is a page, not an answer.)
 */
export const NEVER_COUNTED = /stage|offer|answer|yes|(^|_)no($|_)|ready|follow|decid|decision|conver|saved|pray|believ|commit|baptis|talk|topic|conversation|message|note|reflect|impression|vote/i;

export const isMeasureEvent = (name: unknown): name is MeasureEvent =>
  typeof name === 'string' && (MEASURE_EVENTS as readonly string[]).includes(name) && !NEVER_COUNTED.test(name);

/**
 * Sections a page view may be counted under. Private pages (your page, your account, Talk, the
 * facilitator desk, the pathway after a yes) are not counted at all, not even as a visit.
 */
const VIEW_SECTIONS = new Set(['about', 'course', 'study', 'questions', 'practices', 'library', 'search', 'join', 'signup', 'signin', 'privacy']);
const NOT_COUNTED_SECTIONS = new Set(['you', 'account', 'talk', 'facilitate', 'follow', 'api', 'auth', 'reset', 'forgot']);
const SLUG = /^[a-z0-9-]{1,80}$/;

/**
 * The page a view is counted under: a coarse, fixed shape ("home", "questions/<slug>",
 * "course/3", "study/5", "practices/<slug>", "library", "about"...). Query strings and anything
 * typed by the reader (a search, a passage) never reach the count. Null means "don't count".
 */
export function viewItem(path: unknown): string | null {
  if (typeof path !== 'string' || path.length > 300 || !path.startsWith('/')) return null;
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, '');
  if (clean === '') return 'home';
  const [section, sub] = clean.slice(1).split('/');
  if (NOT_COUNTED_SECTIONS.has(section)) return null;
  if (!VIEW_SECTIONS.has(section)) return 'other';
  if (section === 'course' && sub && /^\d{1,2}$/.test(sub)) return `course/${Number(sub)}`;
  if (section === 'study' && sub && /^\d{1,2}$/.test(sub)) return `study/${Number(sub)}`;
  if ((section === 'questions' || section === 'practices') && sub && SLUG.test(sub)) return `${section}/${sub}`;
  return section;
}

/** The item a non-view event is counted under: the same keys the app's progress uses. */
const ITEM = {
  session_started: /^course:\d{1,2}$/,
  session_done: /^course:\d{1,2}$/,
  lesson_started: /^study:\d{1,2}$/,
  lesson_done: /^study:\d{1,2}$/,
  read_to_end: /^(question:[a-z0-9-]{1,80}|course:\d{1,2}|study:\d{1,2})$/,
  practice_checkin: /^(course:\d{1,2}|practice:[a-z0-9-]{1,80})$/,
} as const;

/** A valid (event, item) pair, normalized; null when it must not be counted. */
export function measureItem(name: MeasureEvent, item: unknown): string | null {
  if (name === 'page_view') return viewItem(item);
  if (typeof item !== 'string' || !ITEM[name].test(item)) return null;
  return item;
}

/** Which event marking an item done counts as, if any. */
export const doneEvent = (itemKey: string): MeasureEvent | null =>
  /^course:\d{1,2}$/.test(itemKey) ? 'session_done' : /^study:\d{1,2}$/.test(itemKey) ? 'lesson_done' : null;

/** Crawlers and link previews: not readers, so not counted. */
export const isBot = (ua: string | null | undefined) =>
  !ua || /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|headless|lighthouse|curl|wget|python|axios|node-fetch/i.test(ua);

export const measureLang = (l: unknown): Lang => (l === 'es' || l === 'pt' ? l : 'en');

/** Monday of the ISO week a YYYY-MM-DD day falls in, in UTC. */
export function weekOf(day: string): string {
  const d = new Date(`${day.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** The last `n` week starts, oldest first, ending with this week. */
export function lastWeeks(today: string, n: number): string[] {
  const end = weekOf(today);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(`${end}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - (n - 1 - i) * 7);
    return d.toISOString().slice(0, 10);
  });
}

/** Below this many, a rate is not shown: too few to mean anything, and too few to be anonymous. */
export const SMALL_CELL = 5;

/** A share as a whole percent, or null when the base is too small to show. */
export const rate = (part: number, whole: number, min = SMALL_CELL): number | null =>
  whole < min ? null : Math.round((Math.min(part, whole) / whole) * 100);
