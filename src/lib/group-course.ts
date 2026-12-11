import type { Lang } from './i18n';

/**
 * The courses a group can run (F113 F186): The Course (13 sessions, progress keys `course:N`) or
 * Reading the Bible Well (the study lessons, `study:N`). One entry per course; cohorts.course holds
 * the id (migration 15). Pure data, so client components, tests and the authz matrix can read it.
 * The content side (each course's sessions or lessons, in course order) is src/lib/group-units.ts.
 */
export const GROUP_COURSES = {
  course: {
    prefix: 'course',
    name: { en: 'The Course', es: 'El curso', pt: 'O curso' },
    short: { en: '{n} sessions on who Jesus is', es: '{n} sesiones sobre quién es Jesús', pt: '{n} sessões sobre quem é Jesus' },
    unit: { en: 'Session', es: 'Sesión', pt: 'Sessão' },
    units: { en: 'sessions', es: 'sesiones', pt: 'sessões' },
  },
  study: {
    prefix: 'study',
    name: { en: 'Reading the Bible Well', es: 'Leer bien la Biblia', pt: 'Ler bem a Bíblia' },
    short: { en: '{n} lessons on reading a passage for yourself', es: '{n} lecciones para leer un pasaje por tu cuenta', pt: '{n} lições para ler uma passagem por conta própria' },
    unit: { en: 'Lesson', es: 'Lección', pt: 'Lição' },
    units: { en: 'lessons', es: 'lecciones', pt: 'lições' },
  },
} as const satisfies Record<string, { prefix: string; name: Record<Lang, string>; short: Record<Lang, string>; unit: Record<Lang, string>; units: Record<Lang, string> }>;

export type GroupCourse = keyof typeof GROUP_COURSES;
export const GROUP_COURSE_IDS = Object.keys(GROUP_COURSES) as GroupCourse[];
export const DEFAULT_GROUP_COURSE: GroupCourse = 'course';

export const isGroupCourse = (v: unknown): v is GroupCourse => typeof v === 'string' && (GROUP_COURSE_IDS as string[]).includes(v);
/** Any stored or posted value, made safe: unknown values fall back to The Course. */
export const asGroupCourse = (v: unknown): GroupCourse => (isGroupCourse(v) ? v : DEFAULT_GROUP_COURSE);

/** The progress key prefix a group's grid reads: `course:` or `study:`. */
export const progressPrefix = (c: GroupCourse) => `${GROUP_COURSES[c].prefix}:`;

/** The number in a progress key of this course ('study:20' → 20), or null for another course's key. */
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
