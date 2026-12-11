import 'server-only';
import { getSessions } from './content';
import { getLessons, isWholeStepPart, MOVES, STUDY_PARTS, type Move, type StudyPart } from './study';
import { RBW_LEADER_NOTES } from './group-course-copy';
import { GROUP_COURSES, type GroupCourse } from './group-course';
import { pick, type Lang } from './i18n';

/**
 * One week's unit of a group's course, in one shape for both courses: a session of The Course or a
 * lesson of Reading the Bible Well. Built from the content files, in course order.
 */
export interface GroupUnit {
  /** The session or lesson number: its id, URL and progress key. Not its place in the course. */
  n: number;
  /** Its place in the course (1, 2, 3...): what the leader's grid and picker show. */
  pos: number;
  key: string;
  href: string;
  title: string;
  question: string;
  /** The unit (A to D) or part (Before you start, Observe, ... Letter) it belongs to. */
  section: { id: string; badge: string; title: string };
  /** Reading the Bible Well: the steps of the method this lesson walks. Empty for a session. */
  moves: Move[];
  /** The passage: the session's text, or the lesson's worked example. */
  passage: string;
  /** The session's practice for the week (The Course only). */
  practice: string;
  minutes: number;
  /** Reading the Bible Well: the lesson's own notebook questions, for the group to talk through. */
  prompts: { q: string; hint: string }[];
  /** Reading the Bible Well: the leader note for the lesson's part. */
  leaderNote: string;
  /** False when the page is the English fallback in this language. */
  translated: boolean;
}

/** The steps a lesson walks: one per step lesson, all four in a whole-step part, none before the start. */
export function lessonMoves(part: StudyPart, move?: Move): Move[] {
  if ((MOVES as readonly string[]).includes(part)) return [part as Move];
  if (isWholeStepPart(part)) return [...MOVES];
  return move ? [move] : [];
}

export function groupUnits(course: GroupCourse, lang: Lang): GroupUnit[] {
  if (course === 'study') {
    return getLessons(lang).map((l) => ({
      n: l.n,
      pos: l.pos,
      key: `${GROUP_COURSES.study.prefix}:${l.n}`,
      href: `/study/${l.n}`,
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
    }));
  }
  return getSessions(lang).map((s, i) => ({
    n: s.n,
    pos: i + 1,
    key: `${GROUP_COURSES.course.prefix}:${s.n}`,
    href: `/course/${s.n}`,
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
  }));
}
