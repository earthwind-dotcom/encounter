/**
 * The one completion button at the end of a lesson or session: what it does from where the
 * reader is. Not done: "Done, next lesson" (or "Mark as done" on the last one). Done: "Next: <title>",
 * or the finish link after the last one.
 */
export type CompletionAction = 'complete-continue' | 'complete' | 'next' | 'finish';

export function completionAction(done: boolean, hasNext: boolean): CompletionAction {
  if (!done) return hasNext ? 'complete-continue' : 'complete';
  return hasNext ? 'next' : 'finish';
}

/** Whether a progress save went through: toggleProgress answers with the state it saved. */
export const progressSaved = (asked: boolean, answer: unknown) => answer === asked;

/** How long the done state (a check on the button) shows after a confirmed save, before moving on. */
export const DONE_STATE_MS = 650;
