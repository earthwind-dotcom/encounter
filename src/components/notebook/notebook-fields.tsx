'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, CloudOff, Loader2 } from 'lucide-react';
import { saveNotebookEntry } from '@/app/actions';
import { appendLine } from '@/lib/notebook';

/** Window event other parts of a page send to add text to a notebook answer. */
export const NOTEBOOK_APPEND = 'notebook:append';
export interface NotebookAppend { studyId: number; field: string; text: string; handled?: boolean }

export interface FieldSpec {
  id: string;
  label: string;
  hint?: string;
  kind: 'line' | 'long' | 'outline';
}

type Status = 'idle' | 'saving' | 'saved' | 'error';

/**
 * One lesson's worksheet. Every answer saves on its own, a moment after you stop typing and again
 * when you leave the box, so nothing needs a save button and nothing is lost on a phone.
 */
export function NotebookFields({
  studyId,
  fields,
  initial,
  labels,
}: {
  studyId: number;
  fields: FieldSpec[];
  initial: Record<string, string>;
  labels: { saving: string; saved: string; error: string };
}) {
  return (
    <div className="space-y-5">
      {fields.map((f) => (
        <Field key={`${studyId}:${f.id}`} studyId={studyId} spec={f} initial={initial[f.id] ?? ''} labels={labels} />
      ))}
    </div>
  );
}

function Field({ studyId, spec, initial, labels }: { studyId: number; spec: FieldSpec; initial: string; labels: { saving: string; saved: string; error: string } }) {
  const [value, setValue] = useState(initial);
  const [status, setStatus] = useState<Status>('idle');
  const saved = useRef(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The newest text, for saves that fire from a timer or on leaving the page.
  const latest = useRef(initial);

  async function flush() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const text = latest.current;
    if (text === saved.current) return;
    setStatus('saving');
    const ok = await saveNotebookEntry(studyId, spec.id, text).catch(() => false);
    if (ok) saved.current = text;
    setStatus(ok ? (latest.current === text ? 'saved' : 'saving') : 'error');
  }

  function change(v: string) {
    latest.current = v;
    setValue(v);
    setStatus('saving');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 900);
  }

  // The word study's "save to notebook" adds to this box when it's on the page, so the box and the
  // saved answer never disagree. It marks the event handled; otherwise it saves on the server.
  useEffect(() => {
    const onAppend = (e: Event) => {
      const d = (e as CustomEvent<NotebookAppend>).detail;
      if (d.studyId !== studyId || d.field !== spec.id) return;
      d.handled = true;
      change(appendLine(latest.current, d.text));
      void flush();
    };
    window.addEventListener(NOTEBOOK_APPEND, onAppend);
    return () => window.removeEventListener(NOTEBOOK_APPEND, onAppend);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studyId, spec.id]);

  // Leaving the page with an unsaved answer: send it.
  useEffect(() => {
    const onHide = () => void (latest.current !== saved.current && flush());
    window.addEventListener('pagehide', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const id = `nb-${spec.id}`;
  const common = {
    id,
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change(e.target.value),
    onBlur: () => void flush(),
    maxLength: 20000,
    'aria-describedby': spec.hint ? `${id}-hint` : undefined,
  };

  return (
    <div className="notebook-field">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="sans text-[.92rem] font-semibold text-[var(--ink)]">{spec.label}</label>
        <span className="sans inline-flex shrink-0 items-center gap-1 text-[.74rem] text-[var(--faint)]" aria-live="polite">
          {status === 'saving' && <><Loader2 size={12} className="animate-spin motion-reduce:animate-none" /> {labels.saving}</>}
          {status === 'saved' && <><Check size={12} className="text-[var(--ok)]" /> {labels.saved}</>}
          {status === 'error' && <><CloudOff size={12} className="text-[var(--accent)]" /> {labels.error}</>}
        </span>
      </div>
      {spec.hint && <p id={`${id}-hint`} className="sans mb-2 mt-1 text-[.82rem] leading-snug text-[var(--ink-soft)]">{spec.hint}</p>}
      {spec.kind === 'line' ? (
        <input className="input" type="text" {...common} />
      ) : (
        <textarea
          className={`input notebook-area ${spec.kind === 'outline' ? 'mono !text-[.86rem] !leading-[1.65]' : ''}`}
          rows={spec.kind === 'outline' ? 10 : 5}
          spellCheck={spec.kind !== 'outline'}
          onKeyDown={
            spec.kind === 'outline'
              ? (e) => {
                  // Tab indents a line of the outline instead of leaving the box.
                  if (e.key !== 'Tab' || e.shiftKey) return;
                  e.preventDefault();
                  const el = e.currentTarget;
                  const { selectionStart: a, selectionEnd: b } = el;
                  const next = value.slice(0, a) + '  ' + value.slice(b);
                  change(next);
                  requestAnimationFrame(() => el.setSelectionRange(a + 2, a + 2));
                }
              : undefined
          }
          {...common}
        />
      )}
    </div>
  );
}
