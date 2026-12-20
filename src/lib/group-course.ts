import type { Lang } from './i18n';
import { COURSE_IDS, COURSES, coursePrefix, type CourseId } from './courses';
import { isKindTrack, KIND_TRACKS, TRACK_META, type KindTrack } from './study-tracks';

/**
 * The courses a group can run: every course in the registry (src/lib/courses.ts), with the study
 * lessons split the way readers meet them (src/lib/study-tracks.ts): 'study' is On Its Own Terms,
 * and each kind of writing is its own course, 'study-law' to 'study-letter'. cohorts.course holds
 * the id (migrations 15 and 18), and src/lib/learner-tracks.ts uses the same ids.
 * Pure data, so client components, tests and the authz matrix can read it. The content side (each
 * course's sessions or lessons, in course order) is src/lib/group-units.ts.
 */
export type GroupCourse = CourseId | `study-${KindTrack}`;
export const KIND_GROUP_COURSES = KIND_TRACKS.map((k) => `study-${k}` as const);
export const GROUP_COURSE_IDS: readonly GroupCourse[] = [...COURSE_IDS, ...KIND_GROUP_COURSES];
export const DEFAULT_GROUP_COURSE: GroupCourse = 'course';

/** The kind of writing a group's course reads, or null for Come and See and On Its Own Terms. */
export function kindOf(c: GroupCourse): KindTrack | null {
  const k = c.startsWith('study-') ? c.slice('study-'.length) : null;
  return isKindTrack(k) ? k : null;
}
export const kindCourse = (k: KindTrack): GroupCourse => `study-${k}`;
/** The registry course whose lessons (and progress keys) a group's course uses. */
export const baseCourse = (c: GroupCourse): CourseId => (kindOf(c) ? 'study' : (c as CourseId));
/** True for On Its Own Terms and the six: lessons and a notebook, not sessions and a practice. */
export const isStudyCourse = (c: GroupCourse) => baseCourse(c) === 'study';

type T = Record<Lang, string>;
export interface GroupCourseMeta { prefix: string; path: string; name: T; short: T; unit: T; units: T }

/** '{n} lessons' and the kind of writing, for the course picker. */
const kindShort = (k: KindTrack): T => {
  const { kicker } = TRACK_META[k];
  const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  return { en: `{n} lessons on ${low(kicker.en)}`, es: `{n} lecciones para ${low(kicker.es)}`, pt: `{n} lições para ${low(kicker.pt)}` };
};

/** Each course's progress prefix, home and the words the group pages use for it. */
export const GROUP_COURSES = Object.fromEntries(
  GROUP_COURSE_IDS.map((c): [GroupCourse, GroupCourseMeta] => {
    const { keyPrefix, basePath, labels } = COURSES[baseCourse(c)];
    const k = kindOf(c);
    return [c, { prefix: keyPrefix, path: k ? TRACK_META[k].path : basePath, name: k ? TRACK_META[k].name : labels.name, short: k ? kindShort(k) : labels.short, unit: labels.unit, units: labels.units }];
  }),
) as Record<GroupCourse, GroupCourseMeta>;

export const isGroupCourse = (v: unknown): v is GroupCourse => typeof v === 'string' && (GROUP_COURSE_IDS as readonly string[]).includes(v);
/** Any stored or posted value, made safe: unknown values fall back to Come and See. */
export const asGroupCourse = (v: unknown): GroupCourse => (isGroupCourse(v) ? v : DEFAULT_GROUP_COURSE);

/**
 * The progress key prefix a group's grid reads: `course:` or `study:`. The six share `study:`, so a
 * grid also keeps to its own course's lessons (src/lib/cohorts.ts cohortProgress).
 */
export const progressPrefix = (c: GroupCourse) => coursePrefix(baseCourse(c));

/** The number in a progress key with this course's prefix ('study:20' → 20), or null for another's. */
export function unitNumber(c: GroupCourse, itemKey: string): number | null {
  const p = progressPrefix(c);
  if (!itemKey.startsWith(p)) return null;
  const n = Number(itemKey.slice(p.length));
  return Number.isInteger(n) && n > 0 ? n : null;
}

/**
 * Which session or lesson "this week" is, before the leader picks one. With a start date, it's the
 * week count since the start (week one is the first unit), held inside the course. Without one, it's
 * the first unit in course order that fewer than half the group has marked done. `units` are in
 * course order; returns an index into them.
 */
export function suggestedUnitIndex(
  units: readonly { n: number }[],
  members: readonly { done: readonly number[] }[],
  startsOn: string | null | undefined,
  today: string,
): number {
  if (!units.length) return 0;
  if (startsOn && /^\d{4}-\d{2}-\d{2}/.test(startsOn) && startsOn.slice(0, 10) <= today) {
    const days = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${startsOn.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
    return Math.min(Math.floor(days / 7), units.length - 1);
  }
  if (!members.length) return 0;
  const i = units.findIndex((u) => members.filter((m) => m.done.includes(u.n)).length * 2 < members.length);
  return i === -1 ? units.length - 1 : i;
}
