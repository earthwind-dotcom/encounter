import { trackOrder, type TrackItems } from './last-visited';
import { COURSE_IDS, parseCourseKey, type CourseId } from './courses';

/**
 * The numbers behind the member home: progress rings, the journey map's node states, and the
 * "this week" strip's dates. Pure functions over the completion set and plain dates, so they can be
 * tested without a database. Progress counts finished sessions and lessons only, never anything
 * about faith (ROADMAP P3).
 */

export interface Ring {
  done: number;
  total: number;
  /** 0 to 1, for the ring's arc. */
  fraction: number;
  /** Whole percent, for text. */
  percent: number;
}

const ring = (done: number, total: number): Ring => {
  const d = Math.max(0, Math.min(done, total));
  const fraction = total > 0 ? d / total : 0;
  return { done: d, total, fraction, percent: Math.round(fraction * 100) };
};

/**
 * A first visit: nothing marked done anywhere and nothing written (no page notes, no notebook
 * answers). Opening a lesson doesn't count, so the greeting stays "Welcome" until they've actually
 * done something (F168).
 */
export function isFirstVisit(done: { size: number }, written: number): boolean {
  return done.size === 0 && written === 0;
}

/**
 * Every course's progress (src/lib/courses.ts). Only keys for items that exist count (a stale `course:99` doesn't), and
 * only the courses' lessons (practices and questions marked done don't inflate the rings).
 */
export function homeProgress(done: Iterable<string>, totals: Record<CourseId, TrackItems>): Record<CourseId, Ring> {
  const items = Object.fromEntries(COURSE_IDS.map((c) => [c, new Set(trackOrder(totals[c]))])) as Record<CourseId, Set<number>>;
  const counts = Object.fromEntries(COURSE_IDS.map((c) => [c, 0])) as Record<CourseId, number>;
  for (const k of done) {
    const key = parseCourseKey(k);
    if (key && items[key.course].has(key.n)) counts[key.course]++;
  }
  return Object.fromEntries(COURSE_IDS.map((c) => [c, ring(counts[c], items[c].size)])) as Record<CourseId, Ring>;
}

export type NodeState = 'done' | 'here' | 'ahead';

/**
 * Each session's state on the journey map. "Here" is the session the Continue card points at when
 * it points into the course; otherwise the first one not done. Done wins over here.
 */
export function journeyStates(sessions: number[], done: Set<string>, current: number | null, track: 'course' | 'study' = 'course'): Record<number, NodeState> {
  const firstOpen = sessions.find((n) => !done.has(`${track}:${n}`)) ?? null;
  const here = current !== null && sessions.includes(current) && !done.has(`${track}:${current}`) ? current : firstOpen;
  return Object.fromEntries(sessions.map((n) => [n, done.has(`${track}:${n}`) ? 'done' : n === here ? 'here' : 'ahead'])) as Record<number, NodeState>;
}

export type PathState = NodeState | 'next';

/**
 * The course path's stop states (/course and /study): the journey map's done / here / ahead, plus
 * "next" for the first stop after "here" that isn't done, so the path can say what follows. With
 * every stop done there is no here and no next.
 */
export function pathStates(items: number[], done: Set<string>, current: number | null, track: 'course' | 'study'): Record<number, PathState> {
  const states: Record<number, PathState> = journeyStates(items, done, current, track);
  const at = items.findIndex((n) => states[n] === 'here');
  if (at >= 0) {
    const after = items.slice(at + 1).find((n) => states[n] === 'ahead');
    if (after !== undefined) states[after] = 'next';
  }
  return states;
}

/** Date-only arithmetic on YYYY-MM-DD strings, in UTC so the server's zone never shifts a day. */
export const addDays = (day: string, by: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + by);
  return d.toISOString().slice(0, 10);
};
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/**
 * A group meets weekly on the weekday it started (cohorts.starts_on). The next meeting on or after
 * today, or null when the group has no start date or has run past its thirteen weeks.
 */
export function nextGroupNight(startsOn: string | null | undefined, today: string, weeks = 13): string | null {
  if (!startsOn || !/^\d{4}-\d{2}-\d{2}/.test(startsOn)) return null;
  const start = startsOn.slice(0, 10);
  if (start >= today) return start;
  const k = Math.ceil(daysBetween(start, today) / 7);
  return k >= weeks ? null : addDays(start, k * 7);
}

/**
 * The day the "come back on" line names: the group's next night when there is one, else a week
 * after they last finished a session. Null when that day has already come (the next session is
 * simply ready), so the page never nags about a date in the past.
 */
export function comeBackOn(lastFinished: string | null, groupNight: string | null, today: string): string | null {
  if (groupNight) return groupNight;
  if (!lastFinished) return null;
  const day = addDays(lastFinished.slice(0, 10), 7);
  return day > today ? day : null;
}

export type StepState = 'done' | 'here' | 'todo';
export interface StepRow {
  id: string;
  text: string;
  /** Position in the whole session, from 0. */
  index: number;
  state: StepState;
}

/**
 * The Continue card's "In this session" list: at most `max` steps, a window that keeps the step
 * they were on in view (one step of context before it). Steps before theirs are ticked; with no
 * recorded step (or one that no longer matches) nothing is ticked and the list starts at step one.
 */
export function stepWindow(steps: { id: string; text: string }[], at: { id: string; index: number } | null, max = 5): { rows: StepRow[]; total: number } {
  const byId = at ? steps.findIndex((s) => s.id === at.id) : -1;
  const cur = byId >= 0 ? byId : at && at.index < steps.length ? at.index : -1;
  const start = cur < 0 ? 0 : Math.max(0, Math.min(cur - 1, steps.length - max));
  const rows = steps.slice(start, start + max).map((s, i) => {
    const index = start + i;
    return { id: s.id, text: s.text, index, state: (cur < 0 ? 'todo' : index < cur ? 'done' : index === cur ? 'here' : 'todo') as StepState };
  });
  return { rows, total: steps.length };
}

/** The item the pick-up card points at in one track, or null when it points elsewhere (or nowhere). */
export function currentIn(target: { mode: string; track?: string; n?: number }, track: 'course' | 'study'): number | null {
  return (target.mode === 'resume' || target.mode === 'next') && target.track === track && typeof target.n === 'number' ? target.n : null;
}

/**
 * The private in-app nudge on the member home (decision P8, F111): "You read Session 3 last week;
 * this week's practice is ...". Only inside the app, never by email or notification, and only
 * when the person has been away a couple of days, so it reads as a welcome back, not a nag.
 * `key` is what the dismiss button remembers in the browser: a new finished session brings it back.
 */
export type NudgeWhen = 'days' | 'lastWeek' | 'while';
export interface HomeNudge { key: string; lastN: number; days: number; when: NudgeWhen; nextN: number | null }

export function homeNudge(last: { n: number; day: string } | null, nextN: number | null, today: string, maxDays = 45): HomeNudge | null {
  if (!last || !/^\d{4}-\d{2}-\d{2}/.test(last.day)) return null;
  const days = daysBetween(last.day.slice(0, 10), today);
  if (days < 2 || days > maxDays) return null;
  const when: NudgeWhen = days < 7 ? 'days' : days < 14 ? 'lastWeek' : 'while';
  return { key: `${last.n}:${last.day.slice(0, 10)}`, lastN: last.n, days, when, nextN };
}
