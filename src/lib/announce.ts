/**
 * One shared screen-reader voice for autosave, instead of a live region in every field (which
 * said "Saving… Saved" at every pause in typing). Polite news goes to a role=status region, problems
 * to a role=alert one. Both are created once, early (when the first field mounts), because a live
 * region added at the moment it speaks is often not read.
 */
const IDS = { polite: 'enc-live-status', assertive: 'enc-live-alert' } as const;

export function ensureLiveRegions() {
  if (typeof document === 'undefined') return;
  for (const [kind, id] of Object.entries(IDS)) {
    if (document.getElementById(id)) continue;
    const el = document.createElement('div');
    el.id = id;
    el.className = 'sr-only';
    el.setAttribute('role', kind === 'polite' ? 'status' : 'alert');
    el.setAttribute('aria-live', kind);
    el.setAttribute('aria-atomic', 'true');
    document.body.appendChild(el);
  }
}

export function announce(message: string, kind: 'polite' | 'assertive' = 'polite') {
  if (typeof document === 'undefined') return;
  ensureLiveRegions();
  const el = document.getElementById(IDS[kind]);
  if (!el) return;
  // Clearing first makes the same words ("Saved") read again on a later save.
  el.textContent = '';
  window.setTimeout(() => {
    el.textContent = message;
  }, 60);
}
