/**
 * A small channel between LessonReader (which knows the section you're reading) and the phone bar in
 * LessonComplete (which offers "Next step" until the last one). The last value is kept, so a
 * listener that subscribes after the first publish still hears where the reader is.
 */
export interface StepPosition {
  index: number;
  count: number;
}

let last: StepPosition | null = null;
const positions = new Set<(p: StepPosition | null) => void>();
const requests = new Set<(index: number) => void>();

export function publishStep(p: StepPosition | null) {
  last = p;
  positions.forEach((fn) => fn(p));
}

/** Calls back now with the last known position, then on every change. */
export function subscribeStep(fn: (p: StepPosition | null) => void): () => void {
  positions.add(fn);
  fn(last);
  return () => void positions.delete(fn);
}

/** Ask the steps to jump to a step (the phone bar's "Next step"). */
export function requestStep(index: number) {
  requests.forEach((fn) => fn(index));
}

export function onStepRequest(fn: (index: number) => void): () => void {
  requests.add(fn);
  return () => void requests.delete(fn);
}

/** Whether the reader is on the last step (or the lesson has no steps to walk). */
export const atLastStep = (p: StepPosition | null) => !p || p.count < 2 || p.index >= p.count - 1;
