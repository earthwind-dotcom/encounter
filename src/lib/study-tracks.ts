import type { Lang } from './i18n';

/**
 * The reading courses (2026-12-12). The study lessons are seven courses, not one:
 *
 *   On Its Own Terms        Parts 0 to 4: the method (observe, investigate, interpret, reflect).
 *   Rescue Before Rules     reading law
 *   The Quiet Narrator      reading story
 *   Ears to Hear            reading parables
 *   Lines That Echo         reading poetry
 *   Warning and Vision      reading prophecy and apocalyptic
 *   Someone Else's Mail     reading letters
 *
 * The six kinds-of-writing courses are read with a group (2026-12-19): see trackOpen. A lesson keeps its number,
 * URL (/study/NN) and progress key (study:NN); only which course it sits in, and its place in that
 * course, are new. So nothing saved before the split moves.
 *
 * Pure, no server imports: pages, client components and tests share it.
 */
export const KIND_TRACKS = ['law', 'story', 'parable', 'poetry', 'prophecy', 'letter'] as const;
export type KindTrack = (typeof KIND_TRACKS)[number];
export type Track = 'basics' | KindTrack;
export const TRACKS: Track[] = ['basics', ...KIND_TRACKS];

export const isKindTrack = (v: unknown): v is KindTrack => typeof v === 'string' && (KIND_TRACKS as readonly string[]).includes(v);
/** The course a lesson's part belongs to: a kind of writing is its own course, every other part is On Its Own Terms. */
export const trackOf = (part: string): Track => (isKindTrack(part) ? part : 'basics');

type T = Record<Lang, string>;
export interface TrackMeta {
  /** The course home. */
  path: string;
  name: T;
  /** The plain line above the name: what kind of writing it reads. */
  kicker: T;
}

export const TRACK_META: Record<Track, TrackMeta> = {
  basics: {
    path: '/study',
    name: { en: 'On Its Own Terms', es: 'En sus propios términos', pt: 'Nos termos dela' },
    kicker: { en: 'How to read the Bible for yourself', es: 'Cómo leer la Biblia por tu cuenta', pt: 'Como ler a Bíblia por conta própria' },
  },
  law: {
    path: '/study/law',
    name: { en: 'Rescue Before Rules', es: 'Primero el rescate', pt: 'Primeiro o resgate' },
    kicker: { en: 'Reading law', es: 'Leer la ley', pt: 'Ler a lei' },
  },
  story: {
    path: '/study/story',
    name: { en: 'The Quiet Narrator', es: 'El narrador callado', pt: 'O narrador silencioso' },
    kicker: { en: 'Reading story', es: 'Leer una historia', pt: 'Ler uma história' },
  },
  parable: {
    path: '/study/parable',
    name: { en: 'Ears to Hear', es: 'Oídos para oír', pt: 'Ouvidos para ouvir' },
    kicker: { en: 'Reading parables', es: 'Leer parábolas', pt: 'Ler parábolas' },
  },
  poetry: {
    path: '/study/poetry',
    name: { en: 'Lines That Echo', es: 'Versos que hacen eco', pt: 'Versos que ecoam' },
    kicker: { en: 'Reading poetry', es: 'Leer poesía', pt: 'Ler poesia' },
  },
  prophecy: {
    path: '/study/prophecy',
    name: { en: 'Warning and Vision', es: 'Advertencia y visión', pt: 'Advertência e visão' },
    kicker: { en: 'Reading prophecy', es: 'Leer profecía', pt: 'Ler profecia' },
  },
  letter: {
    path: '/study/letter',
    name: { en: 'Someone Else’s Mail', es: 'Correo ajeno', pt: 'Correspondência alheia' },
    kicker: { en: 'Reading letters', es: 'Leer cartas', pt: 'Ler cartas' },
  },
};

type LessonRef = { n: number; part: string };

/** Every lesson of On Its Own Terms done: what joining an open group takes. */
export function basicsDone(lessons: readonly LessonRef[], done: ReadonlySet<string>): boolean {
  const basics = lessons.filter((l) => trackOf(l.part) === 'basics');
  return basics.length > 0 && basics.every((l) => done.has(`study:${l.n}`));
}

/**
 * Whether a reading course is open to this reader (Irwin, 2026-12-19). On Its Own Terms is open to any
 * member. Each of the six is read with a group, so it opens for:
 *  - facilitators and admins always (they lead and review them);
 *  - anyone in, or co-leading, a group that runs it (`groupTracks`, from src/lib/cohorts.ts);
 *  - anyone who has already finished a lesson of it: their place stays theirs, whatever the group does.
 * Visitors never: they need an account for any lesson past the first anyway.
 */
export function trackOpen(
  track: Track,
  viewer: { role?: string } | null,
  done: ReadonlySet<string>,
  lessons: readonly LessonRef[],
  groupTracks: ReadonlySet<KindTrack>,
): boolean {
  if (!viewer) return false;
  if (track === 'basics' || viewer.role === 'admin' || viewer.role === 'facilitator') return true;
  return groupTracks.has(track) || lessons.some((l) => l.part === track && done.has(`study:${l.n}`));
}

/** The courses of the six that are open to this reader. */
export const openTracks = (...[viewer, done, lessons, groups]: [{ role?: string } | null, ReadonlySet<string>, readonly LessonRef[], ReadonlySet<KindTrack>]): Set<KindTrack> =>
  new Set(KIND_TRACKS.filter((t) => trackOpen(t, viewer, done, lessons, groups)));

/** The lesson numbers open to this reader, in course order: what "pick up where you left off" may offer. */
export const openLessonNumbers = (lessons: readonly LessonRef[], open: ReadonlySet<KindTrack>): number[] =>
  lessons.filter((l) => !isKindTrack(l.part) || open.has(l.part)).map((l) => l.n);

/** The first On Its Own Terms lesson not done yet, in course order: where a locked reader is sent. */
export function nextBasics<L extends { n: number; part: string }>(lessons: L[], done: Set<string>): L | undefined {
  return lessons.find((l) => trackOf(l.part) === 'basics' && !done.has(`study:${l.n}`));
}
