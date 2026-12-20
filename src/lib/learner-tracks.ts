import 'server-only';
import { COURSE_CONTENT } from './courses-content';
import { COURSE_IDS, COURSES, type CourseId } from './courses';
import { KIND_TRACKS, TRACK_META, trackOf } from './study-tracks';
import { pick, type Lang } from './i18n';

/**
 * The courses an admin tracks per learner (/facilitate/learners): every course in the registry,
 * with the study lessons split into On Its Own Terms and the six kinds-of-writing courses. Names and lesson counts come from the registry and the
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
    // The study lessons are seven courses (src/lib/study-tracks.ts): On Its Own Terms, then one per kind of writing.
    return [
      { ...base, id: course, label: pick(TRACK_META.basics.name, lang), lessons: lessonsOf(units.filter((u) => trackOf(u.section.id) === 'basics')) },
      ...KIND_TRACKS.map((k) => ({ ...base, id: `${course}-${k}`, label: pick(TRACK_META[k].name, lang), lessons: lessonsOf(units.filter((u) => u.section.id === k)) })),
    ].filter((t) => t.lessons.length > 0);
  });
}

/** How many of a track's lessons are in `done`. */
export const doneIn = (track: Track, done: Set<string>) => track.lessons.reduce((n, l) => n + (done.has(l.key) ? 1 : 0), 0);
