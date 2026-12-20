'use client';

import { useActionState } from 'react';
import { Undo2 } from 'lucide-react';
import { undoClaudeChangeAction } from '@/app/claude-actions';

/** The Undo button beside one of Claude's changes, with the reason under the row when it can't. */
export function ClaudeUndo({ change, label, pendingLabel, about }: { change: number; label: string; pendingLabel: string; about: string }) {
  const [state, act, pending] = useActionState(undoClaudeChangeAction, undefined);
  return (
    <form action={act} className="contents">
      <input type="hidden" name="change" value={change} />
      <button className="btn btn-ghost btn-sm min-h-11 shrink-0" disabled={pending} aria-label={`${label}: ${about}`}>
        <Undo2 size={14} aria-hidden="true" /> {pending ? pendingLabel : label}
      </button>
      {state?.error && <p className="error basis-full" role="alert">{state.error}</p>}
    </form>
  );
}
