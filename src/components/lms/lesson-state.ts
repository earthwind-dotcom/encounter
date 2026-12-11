/**
 * Read vs practised (critic panel F104): when the end card marks a lesson done, or the practice card
 * checks in today's practice, the step rail hears it at once instead of waiting for a reload.
 */
export interface LessonStateChange {
  itemKey: string;
  read?: boolean;
  practised?: boolean;
}

const EVENT = 'enc-lesson-state';

export function publishLessonState(change: LessonStateChange) {
  dispatchEvent(new CustomEvent<LessonStateChange>(EVENT, { detail: change }));
}

export function onLessonState(fn: (change: LessonStateChange) => void): () => void {
  const h = (e: Event) => fn((e as CustomEvent<LessonStateChange>).detail);
  addEventListener(EVENT, h);
  return () => removeEventListener(EVENT, h);
}
