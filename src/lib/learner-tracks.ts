import 'server-only';
import { COURSE_CONTENT } from './courses-content';
import { COURSE_IDS, COURSES, type CourseId } from './courses';
import { KIND_PARTS, STUDY_PARTS, isKindPart, type StudyPart } from './study';
import { pick, type Lang } from './i18n';

/**
 * The courses an admin tracks per learner (/facilitate/learners): every course in the registry,
 * with Reading the Bible Well split into its first part (the method) and each kind-of-writing part,
 * which are short courses of their own. Names and lesson counts come from the registry and the
 * content, never typed here, so a renamed course or a new lesson shows up on its own.
 */
export interface TrackLesson {
  key: string;
  /** Its place in this track, from 1. */
  pos: number;
  title: string;
}
export interface Track {
  id: string;
  course: CourseId;
  label: string;
  /** The course's word for one lesson ("Session", "Lesson"). */
  unit: string;
  lessons: TrackLesson[];
}

const lessonsOf = (units: { key: string; title: string }[]): TrackLesson[] => units.map((u, i) => ({ key: u.key, pos: i + 1, title: u.title }));

export function courseTracks(lang: Lang): Track[] {
  return COURSE_IDS.flatMap((course): Track[] => {
    const units = COURSE_CONTENT[course].units(lang);
    const base = { course, unit: pick(COURSES[course].labels.unit, lang) };
    if (course !== 'study') return [{ ...base, id: course, label: pick(COURSES[course].labels.name, lang), lessons: lessonsOf(units) }];
    const part = (id: string) => id as StudyPart;
    return [
      { ...base, id: course, label: pick(COURSES[course].labels.name, lang), lessons: lessonsOf(units.filter((u) => !isKindPart(part(u.section.id)))) },
      ...KIND_PARTS.map((p) => ({ ...base, id: `${course}-${p}`, label: pick(STUDY_PARTS[p], lang), lessons: lessonsOf(units.filter((u) => u.section.id === p)) })),
    ].filter((t) => t.lessons.length > 0);
  });
}

/** How many of a track's lessons are in `done`. */
export const doneIn = (track: Track, done: Set<string>) => track.lessons.reduce((n, l) => n + (done.has(l.key) ? 1 : 0), 0);
