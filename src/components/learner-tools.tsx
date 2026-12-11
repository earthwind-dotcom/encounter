'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Bookmark, CheckCircle2, Circle, LogIn, NotebookPen } from 'lucide-react';
import { saveNote, toggleProgress } from '@/app/actions';
import type { AutosaveLabels } from '@/lib/autosave-copy';
import { AutosaveChip, AutosaveNotice } from './autosave-status';
import { useAutosave } from './use-autosave';

interface Labels {
  markDone: string;
  done: string;
  signInToTrack: string;
  yourNotes: string;
  notesHint: string;
  autosave: AutosaveLabels;
}

/**
 * Progress and private notes for one piece of content. Signed-out readers see a quiet
 * invitation to sign in.
 */
export function LearnerTools({
  itemKey,
  userId,
  signedIn,
  initialDone,
  initialNote,
  labels,
  notes = true,
  progress = true,
  returnTo,
}: {
  itemKey: string;
  /** The signed-in member, for the draft kept on this device; null when signed out. */
  userId: number | null;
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
  const [pending, start] = useTransition();
  // Notes save themselves, like the study notebook (src/components/use-autosave.ts): after a pause
  // in typing, on leaving the box, when the page is hidden, and from this device's copy if the
  // connection drops. There is no Save button to forget.
  const note = useAutosave({
    userId,
    target: { kind: 'note', itemKey },
    initial: initialNote,
    save: (text) => saveNote(itemKey, text),
    labels: labels.autosave,
  });

  if (!signedIn && !progress) return null;
  if (!signedIn) {
    return (
      <div className="paper no-print flex flex-wrap items-center gap-4 p-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]"><Bookmark size={18} /></span>
        <p className="sans m-0 min-w-0 flex-1 text-ui text-[var(--ink-soft)]">{labels.signInToTrack}</p>
        <Link href={`/signin?next=${encodeURIComponent(returnTo)}`} className="btn btn-ghost btn-sm">
          <LogIn size={14} /> {labels.markDone}
        </Link>
      </div>
    );
  }

  return (
    <section className="paper no-print p-5 sm:p-6" aria-label={labels.yourNotes}>
      {notes && (
        <div className="field">
          <label htmlFor={`note-${itemKey}`} className="!flex items-center gap-2 font-sans text-micro font-[550] text-[var(--ink-soft)] mb-[.4rem]"><NotebookPen size={14} /> {labels.yourNotes}</label>
          <textarea
            id={`note-${itemKey}`}
            className="input"
            value={note.value}
            onChange={(e) => note.change(e.target.value)}
            onBlur={() => void note.flush()}
            onFocus={note.focused}
            aria-invalid={note.over > 0 || undefined}
            aria-describedby={`note-${itemKey}-hint`}
          />
          <AutosaveNotice status={note.status} labels={labels.autosave} restored={note.restored} length={note.length} over={note.over} text={note.value} onRetry={note.retryNow} />
          <div className="sans mt-2 flex flex-wrap items-center justify-between gap-2 text-micro text-[var(--faint)]">
            <p id={`note-${itemKey}-hint`} className="m-0">{labels.notesHint}</p>
            <AutosaveChip status={note.status} labels={labels.autosave} />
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
