import type { Lang } from './i18n';

/**
 * The course registry (F113 F186): every course a member can walk, in one place. Progress keys
 * (`course:5`, `study:20`), the item keys the progress actions accept, "pick up where you left off",
 * the member home's progress tiles and the courses a group can run all read this table, so adding a
 * course is one entry here plus its content adapter in src/lib/courses-content.ts (TypeScript
 * refuses to build until both exist). See src/components/lms/README.md.
 *
 * Pure data (no content reads), so client components, tests and the authz matrix can import it.
 */
export interface CourseDef {
  /** The progress key prefix: a lesson's key is `${keyPrefix}:${n}`. Never change it once live. */
  keyPrefix: string;
  /** The course home; a lesson lives at `${basePath}/${n}`. */
  basePath: string;
  /** Where finishing the last lesson lands (the milestone page). */
  finishHref: string;
  /** Lessons can carry a weekly practice with an "I did it today" check-in. */
  practice: boolean;
  /** The home progress ring's colour. */
  tone: 'accent' | 'ok';
  labels: {
    name: Record<Lang, string>;
    /** One line for the group course picker; `{n}` is the number of lessons. */
    short: Record<Lang, string>;
    unit: Record<Lang, string>;
    units: Record<Lang, string>;
    /** Under the home progress ring: "sessions done". */
    unitsDone: Record<Lang, string>;
  };
}

export const COURSES = {
  course: {
    keyPrefix: 'course',
    basePath: '/course',
    finishHref: '/course/complete',
    practice: true,
    tone: 'accent',
    labels: {
      name: { en: 'The Course', es: 'El curso', pt: 'O curso' },
      short: { en: '{n} sessions on who Jesus is', es: '{n} sesiones sobre quién es Jesús', pt: '{n} sessões sobre quem é Jesus' },
      unit: { en: 'Session', es: 'Sesión', pt: 'Sessão' },
      units: { en: 'sessions', es: 'sesiones', pt: 'sessões' },
      unitsDone: { en: 'sessions done', es: 'sesiones hechas', pt: 'sessões feitas' },
    },
  },
  study: {
    keyPrefix: 'study',
    basePath: '/study',
    finishHref: '/study/complete',
    practice: false,
    tone: 'ok',
    labels: {
      name: { en: 'Reading the Bible Well', es: 'Leer bien la Biblia', pt: 'Ler bem a Bíblia' },
      short: { en: '{n} lessons on reading a passage for yourself', es: '{n} lecciones para leer un pasaje por tu cuenta', pt: '{n} lições para ler uma passagem por conta própria' },
      unit: { en: 'Lesson', es: 'Lección', pt: 'Lição' },
      units: { en: 'lessons', es: 'lecciones', pt: 'lições' },
      unitsDone: { en: 'lessons done', es: 'lecciones hechas', pt: 'lições feitas' },
    },
  },
} as const satisfies Record<string, CourseDef>;

export type CourseId = keyof typeof COURSES;
/** In registry order: the order the home shows them and "what's next" falls back through. */
export const COURSE_IDS = Object.keys(COURSES) as CourseId[];

export const isCourseId = (v: unknown): v is CourseId => typeof v === 'string' && Object.hasOwn(COURSES, v);

/** The start of every key in a course: `course:`. */
export const coursePrefix = (c: CourseId) => `${COURSES[c].keyPrefix}:`;
/** A lesson's progress key: `course:5`. */
export const courseKey = (c: CourseId, n: number) => `${COURSES[c].keyPrefix}:${n}`;
/** A lesson's page: `/course/5`. */
export const courseHref = (c: CourseId, n: number) => `${COURSES[c].basePath}/${n}`;

const PREFIXES = COURSE_IDS.map((c) => COURSES[c].keyPrefix);
const BY_PREFIX = new Map<string, CourseId>(COURSE_IDS.map((c) => [COURSES[c].keyPrefix, c]));

/** A lesson key of any course (`course:5`, `study:20`): prefix, then a lesson number 1 to 999. */
export const COURSE_KEY = new RegExp(`^(${PREFIXES.join('|')}):([1-9]\\d{0,2})$`);

/** `study:20` → { course: 'study', n: 20 }; null for anything that isn't a lesson key of a registered course. */
export function parseCourseKey(key: unknown): { course: CourseId; n: number } | null {
  if (typeof key !== 'string') return null;
  const m = COURSE_KEY.exec(key);
  const course = m && BY_PREFIX.get(m[1]);
  return course ? { course, n: Number(m[2]) } : null;
}

/**
 * Progress keys that aren't a course's lessons: a Hard Question, a Library article, a practice, a
 * new follower's step, a leader's first-night step.
 */
export const OTHER_ITEM_KINDS = ['question', 'library', 'practice', 'follow', 'leader'] as const;

/**
 * What toggleProgress, logPractice and saveNote accept: a course prefix or one of the other kinds,
 * then a slug. Course prefixes take sub-keys too (`course:3/reflect/why`, `course:first-impression`).
 */
export const ITEM_KEY = new RegExp(`^(${[...PREFIXES, ...OTHER_ITEM_KINDS].join('|')}):[a-z0-9/-]{1,80}$`);
export const isItemKey = (v: unknown): v is string => typeof v === 'string' && ITEM_KEY.test(v);
