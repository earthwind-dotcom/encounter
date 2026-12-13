'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Check } from 'lucide-react';
import type { FormState } from '@/app/actions';

type Action = (state: FormState, form: FormData) => Promise<FormState>;

/**
 * A leader's form on the group page: shows "Saved" or the error beside the button, and keeps the
 * page's own server-rendered fields. `reset` clears it after a success (the co-leader email).
 */
export function GroupForm({
  action,
  children,
  saved,
  className = '',
  reset = false,
  label,
}: {
  action: Action;
  children: React.ReactNode;
  saved?: string;
  className?: string;
  reset?: boolean;
  label?: string;
}) {
  const [state, run, pending] = useActionState<FormState, FormData>(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && reset) ref.current?.reset();
  }, [state, reset]);
  // Marks the form as live (hydrated), so a browser check doesn't tap it before React has it.
  useEffect(() => {
    if (ref.current) ref.current.dataset.ready = '1';
  }, []);
  return (
    <form ref={ref} action={run} className={className} aria-label={label}>
      {children}
      <span aria-live="polite" className="contents">
        {state?.error && <p className="error mt-2 w-full basis-full" role="alert">{state.error}</p>}
        {state?.ok && saved && !pending && (
          <p className="sans mt-2 inline-flex w-full basis-full items-center gap-1.5 text-small text-[var(--ok)]"><Check size={14} aria-hidden="true" /> {saved}</p>
        )}
      </span>
    </form>
  );
}

/** A submit button that shows it's busy while its form is saving. */
export function SubmitButton({ children, className = 'btn min-h-11', label }: { children: React.ReactNode; className?: string; label?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} aria-disabled={pending || undefined} aria-label={label} onClick={(e) => pending && e.preventDefault()}>
      {children}
    </button>
  );
}

/**
 * A button that asks once before it acts: "Remove Ana?" then "Yes, remove" / "Keep". For things a
 * leader can't undo with one tap (removing someone, a new code that retires the printed cards).
 */
export function ConfirmButton({
  action,
  label,
  question,
  yes,
  no,
  icon,
  className = 'btn btn-ghost btn-sm',
}: {
  action: Action;
  label: string;
  question: string;
  yes: string;
  no: string;
  icon?: React.ReactNode;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  const [state, run, pending] = useActionState<FormState, FormData>(async (prev, form) => {
    const r = await action(prev, form);
    if (r?.ok) setAsking(false);
    return r;
  }, undefined);
  const yesRef = useRef<HTMLButtonElement>(null);
  const askRef = useRef<HTMLButtonElement>(null);
  const wasAsking = useRef(false);
  useEffect(() => {
    if (asking) yesRef.current?.focus();
    else if (wasAsking.current) askRef.current?.focus();
    wasAsking.current = asking;
  }, [asking]);
  if (!asking)
    return (
      <span className="inline-flex flex-col items-end">
        <button ref={askRef} type="button" className={className} onClick={() => setAsking(true)}>{icon}{label}</button>
        {state?.error && <span className="error mt-1" role="alert">{state.error}</span>}
      </span>
    );
  return (
    <form action={run} className="confirm-pop sans flex flex-wrap items-center justify-end gap-2 text-small" role="group" aria-label={question}>
      <span className="font-medium text-[var(--ink)]">{question}</span>
      <button ref={yesRef} className="btn btn-sm btn-danger" disabled={pending}>{yes}</button>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAsking(false)}>{no}</button>
    </form>
  );
}
