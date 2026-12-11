'use client';

import { useEffect, useRef } from 'react';
import { IndentDecrease, IndentIncrease } from 'lucide-react';
import { saveNotebookEntry } from '@/app/actions';
import type { AutosaveLabels } from '@/lib/autosave-copy';
import { appendLine } from '@/lib/notebook';
import { indentLines } from '@/lib/outline';
import { AutosaveChip, AutosaveNotice } from '../autosave-status';
import { useAutosave } from '../use-autosave';

/** Window event other parts of a page send to add text to a notebook answer. */
export const NOTEBOOK_APPEND = 'notebook:append';
export interface NotebookAppend { studyId: number; field: string; text: string; handled?: boolean }

export interface FieldSpec {
  id: string;
  label: string;
  hint?: string;
  kind: 'line' | 'long' | 'outline';
}

export interface NotebookLabels {
  indent?: string;
  outdent?: string;
  /** Under the outline box on a keyboard: how Tab behaves and how to leave the box. */
  tabHint?: string;
}

/**
 * One lesson's worksheet. Every answer saves on its own (src/components/use-autosave.ts): a moment
 * after you stop typing, when you leave the box or the page, and from a copy kept on this device
 * if the connection drops. Nothing needs a save button and nothing is lost on a phone.
 */
export function NotebookFields({
  userId,
  studyId,
  fields,
  initial,
  labels,
  autosave,
}: {
  userId: number;
  studyId: number;
  fields: FieldSpec[];
  initial: Record<string, string>;
  labels: NotebookLabels;
  autosave: AutosaveLabels;
}) {
  return (
    <div className="space-y-5">
      {fields.map((f) => (
        <Field key={`${studyId}:${f.id}`} userId={userId} studyId={studyId} spec={f} initial={initial[f.id] ?? ''} labels={labels} autosave={autosave} />
      ))}
    </div>
  );
}

function Field({ userId, studyId, spec, initial, labels, autosave }: { userId: number; studyId: number; spec: FieldSpec; initial: string; labels: NotebookLabels; autosave: AutosaveLabels }) {
  const { value, change, flush, current, status, restored, retryNow, focused, over, length } = useAutosave({
    userId,
    target: { kind: 'entry', studyId, field: spec.id },
    initial,
    save: (text) => saveNotebookEntry(studyId, spec.id, text),
    labels: autosave,
  });
  const area = useRef<HTMLTextAreaElement>(null);
  // Escape lets Tab leave the outline box again (a keyboard trap otherwise).
  const tabFree = useRef(false);

  // The word study's "save to notebook" adds to this box when it's on the page, so the box and the
  // saved answer never disagree. It marks the event handled; otherwise it saves on the server.
  useEffect(() => {
    const onAppend = (e: Event) => {
      const d = (e as CustomEvent<NotebookAppend>).detail;
      if (d.studyId !== studyId || d.field !== spec.id) return;
      d.handled = true;
      change(appendLine(current(), d.text));
      void flush();
    };
    window.addEventListener(NOTEBOOK_APPEND, onAppend);
    return () => window.removeEventListener(NOTEBOOK_APPEND, onAppend);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studyId, spec.id]);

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
    onFocus: focused,
    'aria-invalid': over > 0 || undefined,
    'aria-describedby': describedBy,
  };

  return (
    <div className="notebook-field">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="sans text-ui font-semibold text-[var(--ink)]">{spec.label}</label>
        <AutosaveChip status={status} labels={autosave} />
      </div>
      {spec.hint && <p id={`${id}-hint`} className="sans mb-2 mt-1 text-small leading-snug text-[var(--ink-soft)]">{spec.hint}</p>}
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
          className={`input notebook-area ${spec.kind === 'outline' ? 'mono !text-small !leading-[1.65]' : ''}`}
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
          {...common}
          onFocus={() => {
            tabFree.current = false;
            focused();
          }}
        />
      )}
      <AutosaveNotice status={status} labels={autosave} restored={restored} length={length} over={over} text={value} onRetry={retryNow} />
      {spec.kind === 'outline' && labels.tabHint && <p id={`${id}-keys`} className="outline-keys sans mt-1.5 text-micro text-[var(--ink-soft)]">{labels.tabHint}</p>}
    </div>
  );
}
