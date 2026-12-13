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
 * The six kinds-of-writing courses open once On Its Own Terms is finished. A lesson keeps its number,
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

/**
 * Whether the six kinds-of-writing courses are open to this reader:
 *  - facilitators and admins always (they lead and review them);
 *  - anyone who has finished every lesson of On Its Own Terms;
 *  - anyone who already finished a kinds lesson before the lock existed (their progress stays theirs).
 * Visitors never: they need an account for any lesson past the first anyway.
 */
export function kindsOpen(
  viewer: { role?: string } | null,
  done: Set<string>,
  lessons: { n: number; part: string }[],
): boolean {
  if (!viewer) return false;
  if (viewer.role === 'admin' || viewer.role === 'facilitator') return true;
  const basics = lessons.filter((l) => trackOf(l.part) === 'basics');
  if (basics.length && basics.every((l) => done.has(`study:${l.n}`))) return true;
  return lessons.some((l) => trackOf(l.part) !== 'basics' && done.has(`study:${l.n}`));
}

/** The first On Its Own Terms lesson not done yet, in course order: where a locked reader is sent. */
export function nextBasics<L extends { n: number; part: string }>(lessons: L[], done: Set<string>): L | undefined {
  return lessons.find((l) => trackOf(l.part) === 'basics' && !done.has(`study:${l.n}`));
}
