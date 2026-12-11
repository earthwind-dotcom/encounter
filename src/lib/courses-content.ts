import 'server-only';
import { getSessions } from './content';
import { getLessons, isWholeStepPart, MOVES, STUDY_PARTS, studyModules, type Move, type StudyPart } from './study';
import { courseModules } from './course-outline';
import { RBW_LEADER_NOTES } from './group-course-copy';
import { COURSE_IDS, courseHref, courseKey, type CourseId } from './courses';
import { pick, type Lang } from './i18n';
import type { GroupUnit } from './group-units';
import type { OutlineModule } from '@/components/lms/types';

/**
 * The content side of the course registry (src/lib/courses.ts): how each course's lessons are read
 * from content/ into the shapes the app works with. One entry per course; `satisfies` makes a course
 * added to the registry without an entry here a build error.
 */
export interface CourseContent {
  /** Every lesson in course order, one week's unit each (groups, "what's next", the home). */
  units: (lang: Lang) => GroupUnit[];
  /** The outline the LMS components draw (modules of lessons, ticked from `done`). */
  outline: (lang: Lang, done: Set<string>) => OutlineModule[];
}

/** The steps a lesson walks: one per step lesson, all four in a whole-step part, none before the start. */
export function lessonMoves(part: StudyPart, move?: Move): Move[] {
  if ((MOVES as readonly string[]).includes(part)) return [part as Move];
  if (isWholeStepPart(part)) return [...MOVES];
  return move ? [move] : [];
}

export const COURSE_CONTENT = {
  course: {
    units: (lang) =>
      getSessions(lang).map((s, i) => ({
        n: s.n,
        pos: i + 1,
        key: courseKey('course', s.n),
        href: courseHref('course', s.n),
        title: s.title,
        question: s.question,
        section: { id: s.unit, badge: s.unit, title: s.unitTitle },
        moves: [],
        passage: s.passage,
        practice: s.practice,
        minutes: s.minutes,
        prompts: [],
        leaderNote: '',
        translated: s.translated,
      })),
    outline: (lang, done) => courseModules(lang, done),
  },
  study: {
    units: (lang) =>
      getLessons(lang).map((l) => ({
        n: l.n,
        pos: l.pos,
        key: courseKey('study', l.n),
        href: courseHref('study', l.n),
        title: l.title,
        question: l.question,
        section: { id: l.part, badge: STUDY_PARTS[l.part].badge, title: pick(STUDY_PARTS[l.part], lang) },
        moves: lessonMoves(l.part, l.move),
        passage: l.example,
        practice: '',
        minutes: l.minutes,
        prompts: l.notebook.map((f) => ({ q: f.label, hint: f.hint ?? '' })),
        leaderNote: pick(RBW_LEADER_NOTES[l.part], lang),
        translated: l.translated,
      })),
    outline: (lang, done) => studyModules(lang, done),
  },
} satisfies Record<CourseId, CourseContent>;

/** A course's lesson numbers in course order (the study's are not 1..N: see src/lib/study.ts). */
export const courseOrder = (c: CourseId, lang: Lang): number[] => COURSE_CONTENT[c].units(lang).map((u) => u.n);

/** Every course's lesson numbers in course order: what pickUp and the home's progress rings take. */
export const courseOrders = (lang: Lang): Record<CourseId, number[]> =>
  Object.fromEntries(COURSE_IDS.map((c) => [c, courseOrder(c, lang)])) as Record<CourseId, number[]>;
