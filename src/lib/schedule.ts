import type { Lang } from './i18n';

/**
 * A group's weekly schedule, worked out from what the leader set: the first date, the meeting day,
 * and any weeks they skip. One course session per meeting, in order. Pure, so the groups pages,
 * the Tonight card and the tests share it. Dates are plain 'YYYY-MM-DD' strings (no time zone).
 */
export interface Meeting {
  /** The course session this meeting covers. */
  n: number;
  date: string;
}

export interface Schedule {
  meetings: Meeting[];
  /** Skipped weeks that fall inside the schedule, in date order. */
  skipped: string[];
}

const DAY_MS = 86_400_000;
export const isIsoDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
export const isClockTime = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const toUtc = (d: string) => Date.parse(`${d}T00:00:00Z`);
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (d: string, days: number) => fromUtc(toUtc(d) + days * DAY_MS);
/** 0 = Sunday … 6 = Saturday. */
export const weekdayOf = (d: string) => new Date(toUtc(d)).getUTCDay();

/** The first date on or after `startsOn` that falls on `weekday` (or `startsOn` itself when no day is set). */
export function firstMeeting(startsOn: string, weekday: number | null | undefined): string {
  if (weekday == null || weekday < 0 || weekday > 6) return startsOn;
  return addDays(startsOn, (weekday - weekdayOf(startsOn) + 7) % 7);
}

/**
 * Weekly from the first meeting; a skipped week moves every later session on by a week.
 * At most a year of weeks is walked, so a pile of skips can never loop for ever.
 */
export function buildSchedule(o: { startsOn: string | null; weekday?: number | null; skips?: string[]; count: number }): Schedule {
  if (!o.startsOn || !isIsoDate(o.startsOn) || o.count < 1) return { meetings: [], skipped: [] };
  const skips = new Set(o.skips ?? []);
  const meetings: Meeting[] = [];
  const skipped: string[] = [];
  let date = firstMeeting(o.startsOn, o.weekday);
  for (let week = 0; meetings.length < o.count && week < 52 + o.count; week++, date = addDays(date, 7)) {
    if (skips.has(date)) skipped.push(date);
    else meetings.push({ n: meetings.length + 1, date });
  }
  return { meetings, skipped };
}

/** Tonight, or the next meeting after today; null before a schedule exists or after the last one. */
export const nextMeeting = (meetings: Meeting[], today: string): Meeting | null => meetings.find((m) => m.date >= today) ?? null;

/** Meetings already held (today counts: attendance is taken on the night). Most recent last. */
export const pastMeetings = (meetings: Meeting[], today: string): Meeting[] => meetings.filter((m) => m.date <= today);

/** Today's date where the group meets. Railway runs on UTC; a 7pm meeting in Montana is already "tomorrow" there. */
export function todayIn(timeZone = process.env.GROUP_TZ || 'America/Denver', now = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

const LOCALE: Record<Lang, string> = { en: 'en-US', es: 'es-MX', pt: 'pt-BR' };

/** "Thu 18 Dec" style, in the reader's language. */
export function formatMeetingDate(d: string, lang: Lang, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }): string {
  return new Intl.DateTimeFormat(LOCALE[lang], { ...opts, timeZone: 'UTC' }).format(new Date(toUtc(d)));
}

/** "7:00 PM" / "19:00", in the reader's language. */
export function formatClock(t: string | null | undefined, lang: Lang): string {
  if (!t || !isClockTime(t)) return '';
  const [h, m] = t.split(':').map(Number);
  return new Intl.DateTimeFormat(LOCALE[lang], { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, 0, 1, h, m)));
}

/** Weekday names, Sunday first, in the reader's language. */
export const weekdayNames = (lang: Lang) => Array.from({ length: 7 }, (_, i) => formatMeetingDate(addDays('2000-01-02', i), lang, { weekday: 'long' }));

/**
 * Who missed the last two meetings the leader took attendance for, in a row. Only meetings with a
 * register count, and only an explicit "absent" counts as missed: an empty register is not a no-show.
 */
export function missedTwoInARow(
  memberIds: number[],
  attendance: { session_n: number; user_id: number; present: boolean }[],
  held: Meeting[],
): number[] {
  const taken = held.filter((m) => attendance.some((a) => a.session_n === m.n)).slice(-2);
  if (taken.length < 2) return [];
  return memberIds.filter((id) => taken.every((m) => attendance.some((a) => a.session_n === m.n && a.user_id === id && !a.present)));
}
