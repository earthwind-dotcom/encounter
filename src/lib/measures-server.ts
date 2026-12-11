import 'server-only';
import type { Db } from './db';
import { lastWeeks, measureItem, measureLang, MEASURE_EVENTS, isMeasureEvent, type MeasureEvent } from './measures';
import type { Lang } from './i18n';

/**
 * Add one to today's anonymous counter for (event, item, language). Returns false, and stores
 * nothing, for any event or item outside the closed list. Never throws: a measure must never break
 * the page or the action that triggered it.
 */
export async function recordMeasure(db: Db, name: string, item: unknown, lang: unknown, day = new Date().toISOString().slice(0, 10)): Promise<boolean> {
  if (!isMeasureEvent(name)) return false;
  const key = measureItem(name, item);
  if (!key) return false;
  try {
    await db.query(
      `INSERT INTO measure_counts (day, name, item_key, lang, count) VALUES ($1, $2, $3, $4, 1)
       ON CONFLICT (day, name, item_key, lang) DO UPDATE SET count = measure_counts.count + 1`,
      [day, name, key, measureLang(lang)],
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * A brake on the beacon route so one address can't inflate the counts. Kept in memory only: the
 * address is never written anywhere, and the map forgets it after the window.
 */
const BEACON_LIMIT = 120;
const BEACON_WINDOW_MS = 10 * 60_000;
const seen = new Map<string, { n: number; until: number }>();
export const beaconThrottle = {
  allow(ip: string, now = Date.now()): boolean {
    if (seen.size > 5000) for (const [k, v] of seen) if (v.until <= now) seen.delete(k);
    const e = seen.get(ip);
    if (!e || e.until <= now) {
      seen.set(ip, { n: 1, until: now + BEACON_WINDOW_MS });
      return true;
    }
    e.n += 1;
    return e.n <= BEACON_LIMIT;
  },
  reset: () => seen.clear(),
};

export interface MeasureRow { week: string; name: MeasureEvent; item_key: string; lang: Lang; n: number }

export interface MeasuresSummary {
  weeks: string[];
  /** Per event, per week (aligned with `weeks`). */
  weekly: Record<MeasureEvent, number[]>;
  /** Course funnel over the whole window: per session, opened / started / read to the end / done. */
  funnel: { n: number; views: number; started: number; end: number; done: number }[];
  /** Per Hard Question: views and reads to the end, over the window. */
  questions: { slug: string; views: number; end: number }[];
  /** Page views by language over the window. */
  langs: Record<Lang, number>;
}

/** Everything the measures dashboard shows, for the last `weeks` weeks. Aggregates only. */
export async function measuresSummary(db: Db, today = new Date().toISOString().slice(0, 10), weeks = 8): Promise<MeasuresSummary> {
  const ws = lastWeeks(today, weeks);
  const rows = await db.query<MeasureRow>(
    `SELECT date_trunc('week', day)::date::text AS week, name, item_key, lang, sum(count)::int AS n
       FROM measure_counts WHERE day >= $1::date GROUP BY 1, 2, 3, 4`,
    [ws[0]],
  );
  const weekly = Object.fromEntries(MEASURE_EVENTS.map((e) => [e, ws.map(() => 0)])) as Record<MeasureEvent, number[]>;
  const funnel = new Map<number, { n: number; views: number; started: number; end: number; done: number }>();
  const qs = new Map<string, { slug: string; views: number; end: number }>();
  const langs: Record<Lang, number> = { en: 0, es: 0, pt: 0 };
  const fun = (n: number) => funnel.get(n) ?? funnel.set(n, { n, views: 0, started: 0, end: 0, done: 0 }).get(n)!;
  const q = (slug: string) => qs.get(slug) ?? qs.set(slug, { slug, views: 0, end: 0 }).get(slug)!;
  for (const r of rows) {
    const w = ws.indexOf(r.week);
    if (w >= 0 && weekly[r.name]) weekly[r.name][w] += r.n;
    const course = r.item_key.match(/^course[:/](\d+)$/);
    const question = r.item_key.match(/^(?:questions\/|question:)([a-z0-9-]+)$/);
    if (r.name === 'page_view') {
      langs[r.lang] = (langs[r.lang] ?? 0) + r.n;
      if (course) fun(Number(course[1])).views += r.n;
      if (question) q(question[1]).views += r.n;
    } else if (r.name === 'session_started' && course) fun(Number(course[1])).started += r.n;
    else if (r.name === 'session_done' && course) fun(Number(course[1])).done += r.n;
    else if (r.name === 'read_to_end' && course) fun(Number(course[1])).end += r.n;
    else if (r.name === 'read_to_end' && question) q(question[1]).end += r.n;
  }
  return {
    weeks: ws,
    weekly,
    funnel: [...funnel.values()].sort((a, b) => a.n - b.n),
    questions: [...qs.values()].sort((a, b) => b.views - a.views || a.slug.localeCompare(b.slug)),
    langs,
  };
}
