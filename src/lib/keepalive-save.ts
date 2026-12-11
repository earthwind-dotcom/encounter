import type { NotePayload } from './autosave';

/**
 * Sends a last save that survives the page unloading (see src/app/api/notebook/route.ts). Fire and
 * forget: nobody is left to read the answer, so the caller must not treat the text as saved. The
 * local draft stays until a confirmed save, and the next visit settles it.
 */
export function keepaliveSave(payload: NotePayload) {
  // Known to be offline: it cannot arrive, and the draft already holds the text.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  try {
    void fetch('/api/notebook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), keepalive: true, credentials: 'same-origin' }).catch(() => {});
  } catch {}
}
