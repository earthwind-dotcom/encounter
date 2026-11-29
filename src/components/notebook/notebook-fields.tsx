'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, CloudOff, IndentDecrease, IndentIncrease, Loader2, RotateCcw } from 'lucide-react';
import { saveNotebookEntry } from '@/app/actions';
import { appendLine } from '@/lib/notebook';
import { keepaliveSave } from '@/lib/keepalive-save';
import { indentLines } from '@/lib/outline';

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

export interface NotebookLabels {
  saving: string;
  saved: string;
  error: string;
  retry?: string;
  indent?: string;
  outdent?: string;
  /** Under the outline box on a keyboard: how Tab behaves and how to leave the box. */
  tabHint?: string;
}

/** Waits before trying a failed save again: 2s, 5s, then 12s. */
const RETRY_MS = [2000, 5000, 12000];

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
  labels: NotebookLabels;
}) {
  return (
    <div className="space-y-5">
      {fields.map((f) => (
        <Field key={`${studyId}:${f.id}`} studyId={studyId} spec={f} initial={initial[f.id] ?? ''} labels={labels} />
      ))}
    </div>
  );
}

function Field({ studyId, spec, initial, labels }: { studyId: number; spec: FieldSpec; initial: string; labels: NotebookLabels }) {
  const [value, setValue] = useState(initial);
  const [status, setStatus] = useState<Status>('idle');
  const saved = useRef(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retries = useRef(0);
  const area = useRef<HTMLTextAreaElement>(null);
  // The newest text, for saves that fire from a timer or on leaving the page.
  const latest = useRef(initial);
  // Escape lets Tab leave the outline box again (a keyboard trap otherwise).
  const tabFree = useRef(false);

  async function flush() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const text = latest.current;
    if (text === saved.current) return;
    // "Saving" shows only while the request is actually in flight, never on every keystroke.
    setStatus('saving');
    const ok = await saveNotebookEntry(studyId, spec.id, text).catch(() => false);
    if (ok) {
      saved.current = text;
      retries.current = 0;
      setStatus(latest.current === text ? 'saved' : 'idle');
      return;
    }
    setStatus('error');
    // Try again on its own, a few times, a little longer apart each time.
    const wait = RETRY_MS[retries.current];
    if (wait !== undefined) {
      retries.current += 1;
      timer.current = setTimeout(flush, wait);
    }
  }

  function change(v: string) {
    latest.current = v;
    setValue(v);
    // Nothing shows while you type; a failed save keeps its notice until the next try.
    setStatus((s) => (s === 'error' ? s : 'idle'));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 900);
  }

  const retryNow = () => {
    retries.current = 0;
    void flush();
  };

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

  // Leaving the page with an unsaved answer: send it in a request that outlives the page.
  useEffect(() => {
    const onHide = () => {
      if (latest.current === saved.current) return;
      keepaliveSave({ kind: 'entry', studyId, field: spec.id, body: latest.current });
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

  const indent = (out: boolean) => {
    const el = area.current;
    if (!el) return;
    const r = indentLines(value, el.selectionStart, el.selectionEnd, out);
    change(r.value);
    requestAnimationFrame(() => el.setSelectionRange(r.start, r.end));
  };

  const id = `nb-${spec.id}`;
  const describedBy = [spec.hint ? `${id}-hint` : '', spec.kind === 'outline' && labels.tabHint ? `${id}-keys` : ''].filter(Boolean).join(' ') || undefined;
  const common = {
    id,
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change(e.target.value),
    onBlur: () => void flush(),
    maxLength: 20000,
    'aria-describedby': describedBy,
  };

  return (
    <div className="notebook-field">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="sans text-[.92rem] font-semibold text-[var(--ink)]">{spec.label}</label>
        <span className="sans inline-flex shrink-0 items-center gap-1.5 text-[.8rem] text-[var(--ink-soft)]" role="status" aria-live="polite">
          {status === 'saving' && <><Loader2 size={12} className="animate-spin motion-reduce:animate-none" /> {labels.saving}</>}
          {status === 'saved' && <><Check size={12} className="text-[var(--ok)]" /> {labels.saved}</>}
          {status === 'error' && <><CloudOff size={12} className="text-[var(--danger)]" /> {labels.error}</>}
        </span>
      </div>
      {spec.hint && <p id={`${id}-hint`} className="sans mb-2 mt-1 text-[.82rem] leading-snug text-[var(--ink-soft)]">{spec.hint}</p>}
      {status === 'error' && labels.retry && (
        <button type="button" onClick={retryNow} className="btn btn-ghost btn-sm mb-2 min-h-10">
          <RotateCcw size={14} aria-hidden="true" /> {labels.retry}
        </button>
      )}
      {spec.kind === 'outline' && labels.indent && labels.outdent && (
        // Phones have no Tab key: two buttons do the same. They keep the keyboard up (no focus steal).
        <div className="outline-tools mb-2 gap-2" role="toolbar" aria-label={spec.label}>
          <button type="button" className="btn btn-ghost btn-sm min-h-10" onPointerDown={(e) => e.preventDefault()} onClick={() => indent(true)}>
            <IndentDecrease size={15} aria-hidden="true" /> {labels.outdent}
          </button>
          <button type="button" className="btn btn-ghost btn-sm min-h-10" onPointerDown={(e) => e.preventDefault()} onClick={() => indent(false)}>
            <IndentIncrease size={15} aria-hidden="true" /> {labels.indent}
          </button>
        </div>
      )}
      {spec.kind === 'line' ? (
        <input className="input" type="text" {...common} />
      ) : (
        <textarea
          ref={area}
          className={`input notebook-area ${spec.kind === 'outline' ? 'mono !text-[.86rem] !leading-[1.65]' : ''}`}
          rows={spec.kind === 'outline' ? 10 : 5}
          spellCheck={spec.kind !== 'outline'}
          onKeyDown={
            spec.kind === 'outline'
              ? (e) => {
                  if (e.key === 'Escape') {
                    tabFree.current = true;
                    return;
                  }
                  // Tab indents the lines instead of leaving the box (until Escape is pressed).
                  if (e.key !== 'Tab' || tabFree.current) return;
                  e.preventDefault();
                  indent(e.shiftKey);
                }
              : undefined
          }
          onFocus={() => {
            tabFree.current = false;
          }}
          {...common}
        />
      )}
      {spec.kind === 'outline' && labels.tabHint && <p id={`${id}-keys`} className="outline-keys sans mt-1.5 text-[.78rem] text-[var(--ink-soft)]">{labels.tabHint}</p>}
    </div>
  );
}
