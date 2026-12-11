'use client';

import { useEffect, useRef, useState } from 'react';
import { announce, ensureLiveRegions } from '@/lib/announce';
import type { AutosaveLabels } from '@/lib/autosave-copy';
import { fill } from '@/lib/autosave-copy';
import {
  browserStore,
  clearDraft,
  draftKey,
  fieldOf,
  MAX_ENTRY,
  overLimit,
  restoreDraft,
  retryDelay,
  saveWithFallback,
  writeDraft,
  type NotePayload,
  type NoteTarget,
} from '@/lib/autosave';
import { keepaliveSave } from '@/lib/keepalive-save';

export type AutosaveStatus = 'idle' | 'saving' | 'saved' | 'error' | 'offline' | 'signed_out' | 'too_long';

/** Statuses that stay on screen while typing, until a save settles them. */
const STICKY: AutosaveStatus[] = ['error', 'offline', 'signed_out'];
/** "Saving" stays up at least this long, so it reads as a state, not a flicker. */
const MIN_SAVING_MS = 400;
const DEBOUNCE_MS = 900;

type Target = NoteTarget;

/**
 * Autosave for one note or notebook answer, shared by every field that keeps someone's writing.
 *
 * - Every change is mirrored to a local draft (keyed by user and field) and removed only after the
 *   server confirms the same text. On opening, a draft that differs from the server's text is
 *   restored and saved.
 * - Saves a moment after typing stops, on leaving the box, when the page is hidden
 *   (`visibilitychange`, which iOS fires when switching apps) and on `pagehide`. A keepalive send
 *   is never taken as proof of a save.
 * - A failed save tries the stable /api/notebook route once, then retries with backoff and again
 *   when the browser comes back online. Signed out and too long are told apart from a network
 *   failure, because each needs something different from the person.
 */
export function useAutosave({
  userId,
  target,
  initial,
  save,
  labels,
}: {
  /** Null only where no one is signed in (then nothing is kept on the device). */
  userId: number | null;
  target: Target;
  initial: string;
  /** The server action. */
  save: (text: string) => Promise<boolean>;
  labels: AutosaveLabels;
}) {
  const [value, setValue] = useState(initial);
  const [status, setStatus] = useState<AutosaveStatus>('idle');
  const [restored, setRestored] = useState(false);
  const saved = useRef(initial);
  const latest = useRef(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retries = useRef(0);
  const inFlight = useRef(false);
  const statusRef = useRef<AutosaveStatus>('idle');
  // "Saved" is spoken once per visit to the box, not at every pause.
  const spokeSaved = useRef(false);
  const key = userId === null ? null : draftKey(userId, fieldOf(target));
  const payload = (body: string) => ({ ...target, body }) as NotePayload;

  const show = (s: AutosaveStatus) => {
    const before = statusRef.current;
    statusRef.current = s;
    setStatus(s);
    if (s === before) return;
    if (s === 'saved' && !spokeSaved.current) {
      spokeSaved.current = true;
      announce(labels.saved);
    } else if (s === 'error') announce(labels.error, 'assertive');
    else if (s === 'offline') announce(labels.offline, 'assertive');
    else if (s === 'signed_out') announce(labels.signedOut, 'assertive');
    else if (s === 'too_long') announce(fill(labels.tooLong, labels.lang, { n: overLimit(latest.current), max: MAX_ENTRY }), 'assertive');
  };

  const unsaved = () => latest.current !== saved.current;

  async function flush() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!unsaved()) return;
    const text = latest.current;
    if (overLimit(text) > 0) return show('too_long');
    // One request at a time, so an older text can never land after a newer one. A change made
    // meanwhile is sent when this one returns.
    if (inFlight.current) return;
    inFlight.current = true;
    const started = Date.now();
    show('saving');
    const outcome = await saveWithFallback(() => save(text), payload(text));
    inFlight.current = false;
    if (outcome === 'ok') {
      saved.current = text;
      retries.current = 0;
      if (latest.current === text && key) clearDraft(browserStore(), key);
      const wait = MIN_SAVING_MS - (Date.now() - started);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      setRestored(false);
      if (latest.current === text) show('saved');
      else {
        show('idle');
        void flush();
      }
      return;
    }
    if (outcome === 'signed_out' || outcome === 'too_long') return show(outcome);
    show(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'error');
    timer.current = setTimeout(flush, retryDelay(retries.current++));
  }

  function change(v: string) {
    latest.current = v;
    setValue(v);
    if (key) {
      if (v === saved.current) clearDraft(browserStore(), key);
      else writeDraft(browserStore(), key, v);
    }
    if (overLimit(v) > 0) {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      return show('too_long');
    }
    // Nothing shows while you type; a problem keeps its notice until a save settles it.
    if (!STICKY.includes(statusRef.current)) show('idle');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, DEBOUNCE_MS);
  }

  const retryNow = () => {
    retries.current = 0;
    void flush();
  };

  /** Call from the field's onFocus: a new visit to the box may speak "Saved" once more. */
  const focused = () => {
    spokeSaved.current = false;
  };

  // On opening: a draft this device kept (offline, a closed tab, a failed save) comes back.
  useEffect(() => {
    ensureLiveRegions();
    if (!key) return;
    const r = restoreDraft(browserStore(), key, initial);
    if (!r.restored) return;
    latest.current = r.text;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage exists only after hydration
    setValue(r.text);
    setRestored(true);
    void flush();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Leaving, backgrounding, reconnecting.
  useEffect(() => {
    const sendLast = () => {
      if (!unsaved() || overLimit(latest.current) > 0 || statusRef.current === 'signed_out') return;
      // Fire and forget: the draft stays until a confirmed save, so this is never counted as saved.
      keepaliveSave(payload(latest.current));
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') sendLast();
      // Back to the tab (perhaps after signing in elsewhere): settle anything still unsaved.
      else if (unsaved()) retryNow();
    };
    const onOnline = () => {
      if (unsaved()) retryNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', sendLast);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', sendLast);
      window.removeEventListener('online', onOnline);
      if (timer.current) clearTimeout(timer.current);
      // Navigating inside the app unmounts this without a pagehide: send what's left.
      sendLast();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { value, change, flush, current: () => latest.current, status, restored, retryNow, focused, over: overLimit(value), length: value.length };
}
