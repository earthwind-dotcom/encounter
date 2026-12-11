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
