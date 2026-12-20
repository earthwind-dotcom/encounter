import 'server-only';
import type { Move } from './study';
import { baseCourse, isStudyCourse, kindOf, type GroupCourse } from './group-course';
import { KIND_TRACKS, trackOf } from './study-tracks';
import type { Lang } from './i18n';
import { COURSE_CONTENT } from './courses-content';

export { lessonMoves } from './courses-content';

/**
 * One week's unit of a group's course, in one shape for every course: a session of Come and See or a
 * lesson of On Its Own Terms or one of the six. Built from the content files, in course order.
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
  /** On Its Own Terms: the steps of the method this lesson walks. Empty for a session. */
  moves: Move[];
  /** The passage: the session's text, or the lesson's worked example. */
  passage: string;
  /** The session's practice for the week (Come and See only). */
  practice: string;
  minutes: number;
  /** On Its Own Terms: the lesson's own notebook questions, for the group to talk through. */
  prompts: { q: string; hint: string }[];
  /** On Its Own Terms: the leader note for the lesson's part. */
  leaderNote: string;
  /** False when the page is the English fallback in this language. */
  translated: boolean;
}

/** A group's course, week by week, in course order: read from the course registry's content adapter. */
export function groupUnits(course: GroupCourse, lang: Lang): GroupUnit[] {
  const units = COURSE_CONTENT[baseCourse(course)].units(lang);
  if (!isStudyCourse(course)) return units;
  // The study lessons are seven courses; a group walks one, numbered from 1 in its own order.
  const kind = kindOf(course);
  return units
    .filter((u) => trackOf(u.section.id) === (kind ?? 'basics'))
    .map((u, i) => ({ ...u, pos: i + 1, section: kind ? { ...u.section, badge: String(KIND_TRACKS.indexOf(kind) + 1) } : u.section }));
}
