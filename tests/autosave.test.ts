import { describe, expect, it, vi } from 'vitest';
import {
  clearAllDrafts,
  clearOtherUsersDrafts,
  draftKey,
  fieldOf,
  MAX_ENTRY,
  outcomeOf,
  readDraft,
  restoreDraft,
  retryDelay,
  saveWithFallback,
  writeDraft,
  type DraftStore,
} from '@/lib/autosave';
import { autosaveLabels, fill } from '@/lib/autosave-copy';

/** A Storage stand-in: the same calls as localStorage, over a Map. */
function memoryStore(): DraftStore & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
  };
}

const note = draftKey(7, fieldOf({ kind: 'note', itemKey: 'question:trinity' }));
const entry = draftKey(7, fieldOf({ kind: 'entry', studyId: 3, field: 'observe' }));

describe('autosave drafts: the restore path', () => {
  it('keys a draft by user and field', () => {
    expect(note).toBe('enc-draft:7:note:question:trinity');
    expect(entry).toBe('enc-draft:7:entry:3:observe');
  });

  it('restores a draft the server never got, and keeps it until a confirmed save', () => {
    const store = memoryStore();
    writeDraft(store, entry, 'Written offline, then the tab was closed.', 1000);
    const r = restoreDraft(store, entry, 'older text on the server');
    expect(r).toEqual({ text: 'Written offline, then the tab was closed.', restored: true });
    // Restoring does not remove it: only a confirmed save does.
    expect(readDraft(store, entry)?.body).toBe('Written offline, then the tab was closed.');
  });

  it('restores a draft even over an empty server answer (a first answer, never saved)', () => {
    const store = memoryStore();
    writeDraft(store, note, 'first thoughts');
    expect(restoreDraft(store, note, '')).toEqual({ text: 'first thoughts', restored: true });
  });

  it('drops a draft that matches the server (the keepalive save landed after all)', () => {
    const store = memoryStore();
    writeDraft(store, note, 'same words');
    expect(restoreDraft(store, note, 'same words')).toEqual({ text: 'same words', restored: false });
    expect(readDraft(store, note)).toBeNull();
  });

  it('shows the server text when there is no draft, or the draft is unreadable', () => {
    const store = memoryStore();
    expect(restoreDraft(store, note, 'server')).toEqual({ text: 'server', restored: false });
    store.setItem(note, '{not json');
    expect(restoreDraft(store, note, 'server')).toEqual({ text: 'server', restored: false });
    expect(restoreDraft(null, note, 'server')).toEqual({ text: 'server', restored: false });
  });

  it('never shows one person’s draft to another: keys are per user, sign-out clears them all', () => {
    const store = memoryStore();
    writeDraft(store, note, 'mine');
    writeDraft(store, draftKey(9, 'note:question:trinity'), 'someone else');
    store.setItem('enc-theme', 'dark');
    expect(restoreDraft(store, draftKey(9, 'note:question:trinity'), '').text).toBe('someone else');
    clearOtherUsersDrafts(7, store);
    expect(readDraft(store, draftKey(9, 'note:question:trinity'))).toBeNull();
    expect(readDraft(store, note)?.body).toBe('mine');
    clearAllDrafts(store);
    expect(readDraft(store, note)).toBeNull();
    expect(store.getItem('enc-theme')).toBe('dark');
  });

  it('survives storage that throws (full or blocked)', () => {
    const broken: DraftStore = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
      key: () => null,
      length: 0,
    };
    expect(() => writeDraft(broken, note, 'x')).not.toThrow();
    expect(restoreDraft(broken, note, 'server')).toEqual({ text: 'server', restored: false });
  });
});

describe('autosave: saving with the stable-route fallback', () => {
  const payload = { kind: 'note', itemKey: 'question:trinity', body: 'hello' } as const;
  const res = (status: number) => Promise.resolve(new Response('{}', { status }));

  it('uses the server action when it works', async () => {
    const fetcher = vi.fn();
    expect(await saveWithFallback(() => Promise.resolve(true), payload, fetcher)).toBe('ok');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('falls back to POST /api/notebook when the action throws (an old deploy’s action id)', async () => {
    const fetcher = vi.fn(() => res(200));
    expect(await saveWithFallback(() => Promise.reject(new Error('Failed to find Server Action')), payload, fetcher)).toBe('ok');
    expect(fetcher).toHaveBeenCalledWith('/api/notebook', expect.objectContaining({ method: 'POST', body: JSON.stringify(payload) }));
  });

  it('tells signed out, too long and offline apart', async () => {
    const no = () => Promise.resolve(false);
    expect(await saveWithFallback(no, payload, () => res(401))).toBe('signed_out');
    expect(await saveWithFallback(no, payload, () => res(413))).toBe('too_long');
    expect(await saveWithFallback(no, payload, () => res(500))).toBe('error');
    expect(await saveWithFallback(no, payload, () => Promise.reject(new TypeError('Failed to fetch')))).toBe('error');
  });

  it('never sends text past the limit (it would be refused, not cut)', async () => {
    const action = vi.fn(() => Promise.resolve(true));
    const long = { ...payload, body: 'x'.repeat(MAX_ENTRY + 1) };
    expect(await saveWithFallback(action, long, vi.fn())).toBe('too_long');
    expect(action).not.toHaveBeenCalled();
  });

  it('maps statuses and backs off', () => {
    expect(outcomeOf(200)).toBe('ok');
    expect(outcomeOf(403)).toBe('error');
    expect([0, 1, 2, 3, 9].map(retryDelay)).toEqual([2000, 5000, 12000, 30000, 30000]);
  });
});

describe('autosave copy', () => {
  it('has every message in en, es and pt, with the numbers written the local way', () => {
    for (const lang of ['en', 'es', 'pt'] as const) {
      const l = autosaveLabels(lang);
      for (const [k, v] of Object.entries(l)) expect(v, `${lang}.${k}`).toBeTruthy();
      expect(l.signedOut).toMatch(/cop/i);
      expect(fill(l.tooLong, lang, { n: 12, max: MAX_ENTRY })).toMatch(/12.*20[.,]000/);
    }
    expect(autosaveLabels('en').signedOut).toContain('Copy your text, then sign in');
  });
});
