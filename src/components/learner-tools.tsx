'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Bookmark, Check, CheckCircle2, Circle, LogIn, NotebookPen } from 'lucide-react';
import { saveNote, toggleProgress } from '@/app/actions';
import { keepaliveSave } from '@/lib/keepalive-save';

interface Labels {
  markDone: string;
  done: string;
  signInToTrack: string;
  yourNotes: string;
  notesHint: string;
  save: string;
  saved: string;
  saving: string;
  saveError: string;
}

/**
 * Progress and private notes for one piece of content. Signed-out readers see a quiet
 * invitation to sign in.
 */
export function LearnerTools({
  itemKey,
  signedIn,
  initialDone,
  initialNote,
  labels,
  notes = true,
  progress = true,
  returnTo,
}: {
  itemKey: string;
  signedIn: boolean;
  initialDone: boolean;
  initialNote: string;
  labels: Labels;
  notes?: boolean;
  /** False when the page has its own completion control (course lessons). */
  progress?: boolean;
  returnTo: string;
}) {
  const [done, setDone] = useState(initialDone);
  const [note, setNote] = useState(initialNote);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [pending, start] = useTransition();
  // Notes save themselves, like the study notebook: after a pause in typing, on leaving the box,
  // and when the page is hidden. There is no Save button to forget.
  const saved = useRef(initialNote);
  const latest = useRef(initialNote);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function flush() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const text = latest.current;
    if (text === saved.current) return;
    setStatus('saving');
    const ok = await saveNote(itemKey, text).catch(() => false);
    if (ok) saved.current = text;
    setStatus(ok ? (latest.current === text ? 'saved' : 'idle') : 'error');
  }

  function change(v: string) {
    latest.current = v;
    setNote(v);
    // Nothing shows while you type; "Saving" appears only while the request is in flight.
    setStatus((s) => (s === 'error' ? s : 'idle'));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 900);
  }

  useEffect(() => {
    // Leaving the page: a request that outlives it (a server action is often cut off on unload).
    const onHide = () => {
      if (latest.current === saved.current) return;
      keepaliveSave({ kind: 'note', itemKey, body: latest.current });
      saved.current = latest.current;
    };
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      if (timer.current) clearTimeout(timer.current);
      // Navigating inside the app unmounts this without a pagehide: send what's left.
      onHide();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!signedIn && !progress) return null;
  if (!signedIn) {
    return (
      <div className="glass no-print flex flex-wrap items-center gap-4 p-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"><Bookmark size={18} /></span>
        <p className="sans m-0 min-w-0 flex-1 text-[.92rem] text-[var(--ink-soft)]">{labels.signInToTrack}</p>
        <Link href={`/signin?next=${encodeURIComponent(returnTo)}`} className="btn btn-ghost btn-sm">
          <LogIn size={14} /> {labels.markDone}
        </Link>
      </div>
    );
  }

  return (
    <section className="glass no-print p-5 sm:p-6" aria-label={labels.yourNotes}>
      {notes && (
        <div className="field">
          <label htmlFor={`note-${itemKey}`} className="!flex items-center gap-2 font-sans text-[.8rem] font-[550] text-[var(--ink-soft)] mb-[.4rem]"><NotebookPen size={14} /> {labels.yourNotes}</label>
          <textarea id={`note-${itemKey}`} className="input" value={note} onChange={(e) => change(e.target.value)} onBlur={() => void flush()} maxLength={20000} />
          <div className="sans mt-2 flex flex-wrap items-center justify-between gap-2 text-[.8rem] text-[var(--faint)]">
            <p className="m-0">{labels.notesHint}</p>
            <p role="status" aria-live="polite" className={`m-0 inline-flex items-center gap-1 ${status === 'error' ? 'text-[var(--danger)]' : ''}`}>
              {status === 'saving' && labels.saving}
              {status === 'saved' && <><Check size={13} /> {labels.saved}</>}
              {status === 'error' && labels.saveError}
            </p>
          </div>
        </div>
      )}
      {progress && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className={done ? 'btn btn-ghost !text-[var(--ok)]' : 'btn'}
            aria-pressed={done}
            // aria-disabled, not disabled: a disabled button drops keyboard focus to <body>.
            aria-disabled={pending || undefined}
            onClick={() => !pending && start(async () => setDone(await toggleProgress(itemKey, !done)))}
          >
            {done ? <CheckCircle2 size={16} /> : <Circle size={16} />}
            {done ? labels.done : labels.markDone}
          </button>
          <span role="status" className="sr-only">{done ? labels.done : ''}</span>
        </div>
      )}
    </section>
  );
}
