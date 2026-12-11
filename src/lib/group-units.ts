import 'server-only';
import type { Move } from './study';
import type { GroupCourse } from './group-course';
import type { Lang } from './i18n';
import { COURSE_CONTENT } from './courses-content';

export { lessonMoves } from './courses-content';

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

/** A group's course, week by week, in course order: read from the course registry's content adapter. */
export function groupUnits(course: GroupCourse, lang: Lang): GroupUnit[] {
  return COURSE_CONTENT[course].units(lang);
}
