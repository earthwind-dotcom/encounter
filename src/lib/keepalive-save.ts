/** Sends a last save that survives the page unloading (see src/app/api/notebook/route.ts). */
export function keepaliveSave(payload: { kind: 'entry'; studyId: number; field: string; body: string } | { kind: 'note'; itemKey: string; body: string }) {
  try {
    void fetch('/api/notebook', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), keepalive: true, credentials: 'same-origin' }).catch(() => {});
  } catch {}
}
