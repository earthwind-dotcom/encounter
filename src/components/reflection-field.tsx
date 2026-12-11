'use client';

import { Lock } from 'lucide-react';
import { saveNote } from '@/app/actions';
import type { AutosaveLabels } from '@/lib/autosave-copy';
import { AutosaveChip, AutosaveNotice } from './autosave-status';
import { useAutosave } from './use-autosave';

/**
 * One private reflection, kept in the member's notebook under a fixed key (Session 1's first
 * impression, "Has anything changed?" at the end of a course). It saves itself through the shared
 * autosave (src/components/use-autosave.ts): after a pause, on leaving the box, when the page is
 * hidden, and from this device's copy if the connection drops. Only its owner ever sees it.
 */
export function ReflectionField({
  itemKey,
  userId,
  initial,
  label,
  hint,
  privacy,
  placeholder,
  autosave,
  rows = 5,
}: {
  itemKey: string;
  userId: number;
  initial: string;
  label: string;
  hint?: string;
  privacy: string;
  placeholder?: string;
  autosave: AutosaveLabels;
  rows?: number;
}) {
  const note = useAutosave({ userId, target: { kind: 'note', itemKey }, initial, save: (text) => saveNote(itemKey, text), labels: autosave });
  const id = `reflect-${itemKey.replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <div className="field reflection-field">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <label htmlFor={id} className="text-title font-medium italic leading-snug text-[var(--ink)]">{label}</label>
        <AutosaveChip status={note.status} labels={autosave} />
      </div>
      {hint && <p className="sans mb-3 max-w-[60ch] text-small leading-relaxed text-[var(--ink-soft)]">{hint}</p>}
      <textarea
        id={id}
        className="input notebook-area"
        rows={rows}
        value={note.value}
        placeholder={placeholder}
        onChange={(e) => note.change(e.target.value)}
        onBlur={() => void note.flush()}
        onFocus={note.focused}
        aria-invalid={note.over > 0 || undefined}
        aria-describedby={`${id}-privacy`}
        data-reflection={itemKey}
      />
      <AutosaveNotice status={note.status} labels={autosave} restored={note.restored} length={note.length} over={note.over} text={note.value} onRetry={note.retryNow} />
      <p id={`${id}-privacy`} className="sans mt-2 flex items-center gap-1.5 text-micro text-[var(--faint)]">
        <Lock size={12} aria-hidden="true" /> {privacy}
      </p>
    </div>
  );
}
