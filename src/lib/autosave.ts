/**
 * The pieces of autosave that don't need React (see src/components/use-autosave.ts), kept here so
 * they can be tested on their own.
 *
 * A note is the most personal thing anyone writes on this site, so it is never only in memory:
 * every change is mirrored to a draft in this browser's localStorage, keyed by the signed-in
 * user and the field, and the draft is removed only after the server confirms the same text.
 * Signing out removes every draft on the device (shared computers).
 */

/** The server keeps at most this many characters in one note or notebook answer. */
export const MAX_ENTRY = 20_000;

export const DRAFT_PREFIX = 'enc-draft:';

/** One unsaved note, as kept in localStorage. */
export interface Draft {
  body: string;
  /** When it was last typed (ms since epoch). */
  at: number;
}

/** What /api/notebook takes: one notebook answer, or the note on one page. */
export type NotePayload = NoteTarget & { body: string };

/** The part of Storage this uses, so tests can pass a plain object. */
export type DraftStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

/** `enc-draft:<user id>:<field>`, e.g. `enc-draft:12:note:question:trinity` or `enc-draft:12:entry:4:observe`. */
export const draftKey = (userId: number, field: string) => `${DRAFT_PREFIX}${userId}:${field}`;

/** Which field a note belongs to: one notebook answer, or the note on one page. */
export type NoteTarget = { kind: 'entry'; studyId: number; field: string } | { kind: 'note'; itemKey: string };

/** The field part of a draft key. */
export const fieldOf = (p: NoteTarget) => (p.kind === 'entry' ? `entry:${p.studyId}:${p.field}` : `note:${p.itemKey}`);

/** localStorage, or null where it is missing or blocked (private modes, storage turned off). */
export function browserStore(): DraftStore | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readDraft(store: DraftStore | null, key: string): Draft | null {
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<Draft>;
    return typeof d.body === 'string' ? { body: d.body, at: typeof d.at === 'number' ? d.at : 0 } : null;
  } catch {
    return null;
  }
}

export function writeDraft(store: DraftStore | null, key: string, body: string, at = Date.now()) {
  try {
    store?.setItem(key, JSON.stringify({ body, at } satisfies Draft));
  } catch {
    // Storage full or blocked: the server save still runs; there is just no local copy.
  }
}

export function clearDraft(store: DraftStore | null, key: string) {
  try {
    store?.removeItem(key);
  } catch {}
}

/** Every draft key on this device, or only those not belonging to `keepUserId`. */
function draftKeys(store: DraftStore, keepUserId?: number): string[] {
  const keep = keepUserId === undefined ? null : `${DRAFT_PREFIX}${keepUserId}:`;
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k && k.startsWith(DRAFT_PREFIX) && !(keep && k.startsWith(keep))) keys.push(k);
  }
  return keys;
}

/** Signing out (or deleting the account): no one else on this device should find their words. */
export function clearAllDrafts(store: DraftStore | null = browserStore()) {
  if (!store) return;
  try {
    for (const k of draftKeys(store)) store.removeItem(k);
  } catch {}
}

/** Someone else signed in on this device: drop every draft that isn't theirs. */
export function clearOtherUsersDrafts(userId: number, store: DraftStore | null = browserStore()) {
  if (!store) return;
  try {
    for (const k of draftKeys(store, userId)) store.removeItem(k);
  } catch {}
}

/**
 * What a field shows when it opens. The server's text, unless this device holds a draft that
 * differs from it: then the draft wins (it is newer by definition, since a draft is removed as
 * soon as the server confirms it) and must be saved. A draft that matches the server is stale
 * and is removed.
 */
export function restoreDraft(store: DraftStore | null, key: string, server: string): { text: string; restored: boolean } {
  const d = readDraft(store, key);
  if (!d) return { text: server, restored: false };
  if (d.body === server) {
    clearDraft(store, key);
    return { text: server, restored: false };
  }
  return { text: d.body, restored: true };
}

/** How a save attempt ended. */
export type SaveOutcome = 'ok' | 'error' | 'signed_out' | 'too_long';

/** Characters over the limit, or 0. */
export const overLimit = (text: string) => Math.max(0, text.length - MAX_ENTRY);

/** Waits before trying a failed save again: 2s, 5s, 12s, then every 30s until it lands. */
export const RETRY_MS = [2000, 5000, 12000, 30000];
export const retryDelay = (attempt: number) => RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)];

/** Reads /api/notebook's answer. */
export function outcomeOf(status: number): SaveOutcome {
  if (status >= 200 && status < 300) return 'ok';
  if (status === 401) return 'signed_out';
  if (status === 413) return 'too_long';
  return 'error';
}

/**
 * Saves one note: the server action first, then, if that throws or says no, one plain POST to the
 * stable /api/notebook route. A server action's id changes with every deploy, so a tab opened
 * before a deploy can never reach it again; the route's URL never changes. The route also says
 * why it refused (401 signed out, 413 too long), which a server action's `false` cannot.
 */
export async function saveWithFallback(
  action: () => Promise<boolean>,
  payload: NotePayload,
  fetcher: typeof fetch = fetch,
): Promise<SaveOutcome> {
  if (overLimit(payload.body) > 0) return 'too_long';
  const ok = await action().catch(() => false);
  if (ok) return 'ok';
  try {
    const res = await fetcher('/api/notebook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'same-origin',
    });
    return outcomeOf(res.status);
  } catch {
    return 'error';
  }
}
