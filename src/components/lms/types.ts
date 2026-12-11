/**
 * The shapes the LMS components work with. They know nothing about Encounter's content
 * (sessions, units, languages): a page maps its own content into these and passes labels in,
 * so the same components can run another course (see ./README.md).
 */
export interface OutlineLesson {
  /** Stable key, also the progress item key (e.g. "course:3"). */
  id: string;
  href: string;
  /** Position shown in the node ("03"). */
  n: number;
  title: string;
  done: boolean;
  minutes?: number;
  /** The lesson has a video or audio talk. */
  media?: 'video' | 'audio';
  /** The viewer needs an account to open it (shown with a lock). */
  locked?: boolean;
  /**
   * The lesson's text is in another language than the page, e.g. English on a Spanish page.
   * `chip` is the short tag shown after the title ("EN"); `chipLabel` is what a screen reader hears.
   */
  chip?: string;
  chipLabel?: string;
}

export interface OutlineModule {
  id: string;
  /** Short badge, e.g. "A" or "1". */
  badge: string;
  title: string;
  lessons: OutlineLesson[];
}

export interface LessonStep {
  id: string;
  text: string;
}

/** One stop on the step rail: a section of the lesson, in page order. */
export interface ReaderEntry {
  /** The id of the element on the page it jumps to. */
  id: string;
  text: string;
  kind: 'read' | 'step' | 'write' | 'practice' | 'questions' | 'end';
  /** For the guide's own steps: their index among the lesson's steps (what "pick up where you left off" saves). */
  step?: number;
  /** Boxes inside this step ("Behind this", and the depth blocks), listed under it. */
  subs?: ReaderSub[];
}

/** A box inside a step. `kind` is set for the depth blocks (no kind: a "Behind this" box). */
export interface ReaderSub {
  id: string;
  text: string;
  kind?: 'check' | 'reflect' | 'deeper' | 'lookback';
}
