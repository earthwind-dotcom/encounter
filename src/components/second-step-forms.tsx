'use client';

import { useActionState, useState } from 'react';
import { Check, ChevronDown, Download } from 'lucide-react';
import { confirmItsYouAction, finishSecondStepAction, newRecoveryCodesAction, startSecondStepAction, turnOffSecondStepAction, type StepState } from '@/app/step-actions';
import { CopyLink } from '@/components/copy-link';
import { pick, type Lang } from '@/lib/i18n';
import { STEP } from '@/lib/step-copy';

const sayer = (lang: Lang) => (k: keyof typeof STEP) => pick(STEP[k], lang);

function CodeField({ label, invalid }: { label: string; invalid: boolean }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input className="input mono !text-title tracking-[.2em]" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} required aria-invalid={invalid || undefined} />
    </label>
  );
}

/** /second-step: the code from the app or a recovery code, or the password again. */
export function ConfirmForm({ next, ask, lang }: { next: string; ask: 'code' | 'password'; lang: Lang }) {
  const [state, act, pending] = useActionState<StepState, FormData>(confirmItsYouAction, undefined);
  const [recovering, setRecovering] = useState(false);
  const c = sayer(lang);
  const error = state?.error && <p className="error" role="alert">{state.error}</p>;
  if (ask === 'password') {
    return (
      <form action={act} className="mt-8 lg:mt-0">
        <input type="hidden" name="next" value={next} />
        <label className="field">
          <span>{c('password')}</span>
          <input className="input" name="password" type="password" autoComplete="current-password" required maxLength={200} aria-invalid={!!error || undefined} />
        </label>
        {error}
        <button className="btn w-full" disabled={pending}>{c('go')}</button>
      </form>
    );
  }
  return (
    <div className="mt-8 lg:mt-0">
      <form action={act}>
        <input type="hidden" name="next" value={next} />
        <CodeField label={c('code')} invalid={!!error && !recovering} />
        {!recovering && error}
        <button className="btn w-full" disabled={pending}>{c('go')}</button>
      </form>
      <details className="group mt-5" open={recovering} onToggle={(e) => setRecovering(e.currentTarget.open)}>
        <summary className="sans inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-small font-medium text-[var(--accent-ink)] [&::-webkit-details-marker]:hidden">
          {c('noPhone')} <ChevronDown size={15} aria-hidden="true" className="transition-transform group-open:rotate-180" />
        </summary>
        <form action={act} className="well mt-3 p-5">
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="recovery" value="1" />
          <label className="field">
            <span>{c('recovery')}</span>
            <input className="input mono" name="code" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} required aria-describedby="recovery-hint" aria-invalid={(!!error && recovering) || undefined} />
          </label>
          <p id="recovery-hint" className="sans mb-4 text-small leading-relaxed text-[var(--ink-soft)]">{c('recoveryHint')}</p>
          {recovering && error}
          <button className="btn btn-ghost min-h-11 w-full" disabled={pending}>{c('useRecovery')}</button>
          <p className="sans mt-4 text-small leading-relaxed text-[var(--ink-soft)]">{c('lostBoth')}</p>
        </form>
      </details>
    </div>
  );
}

/**
 * /account/second-step. One component for every state, because the recovery codes live only in the last answer: the page
 * redraws around it when the step turns on, and a different component there would throw them away unseen.
 */
export function StepManager({ lang, on, canScan, secret, children }: { lang: Lang; on: boolean; /** The server has its key, so a phone can be added. */ canScan: boolean; /** The key waiting to be scanned, in words; the picture is in `children`. */ secret: string | null; children?: React.ReactNode }) {
  const [state, act, pending] = useActionState<StepState, FormData>((was, form) => (form.has('code') ? finishSecondStepAction(was, form) : newRecoveryCodesAction()), undefined);
  const [put, setPut] = useState<string[] | null>(null); // the codes they said they saved
  const c = sayer(lang);

  if (state?.codes && put !== state.codes) {
    const text = state.codes.join('\n');
    return (
      <section aria-labelledby="codes-h" data-recovery-codes>
        <h2 id="codes-h" className="text-title font-medium leading-snug">{c('saveThese')}</h2>
        <p className="mt-2 text-ui leading-relaxed text-[var(--ink-soft)]">{c('saveWhy')}</p>
        <ol className="well mono m-0 mt-5 grid list-none gap-x-8 gap-y-2 p-5 text-small sm:grid-cols-2 sm:text-ui">
          {state.codes.map((x) => <li key={x}>{x}</li>)}
        </ol>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <CopyLink value={text} label={c('copy')} done={c('copied')} />
          <a className="btn btn-ghost btn-sm" download="encounter-recovery-codes.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(`Encounter\n\n${text}\n`)}`}><Download size={14} aria-hidden="true" /> {c('download')}</a>
        </div>
        <button type="button" className="btn mt-7 min-h-12" onClick={() => setPut(state.codes!)}><Check size={16} aria-hidden="true" /> {c('saved')}</button>
      </section>
    );
  }

  if (secret) {
    return (
      <div data-step-setup>
        <h2 className="text-title font-medium leading-snug">{c('scan')}</h2>
        <div className="mt-5 flex flex-wrap items-start gap-6">
          {children}
          <div className="min-w-0 flex-1 basis-52">
            <p className="sans text-small text-[var(--ink-soft)]">{c('byHand')}</p>
            <p className="mono mt-2 break-words text-ui" data-step-secret>{secret}</p>
          </div>
        </div>
        <form action={act} className="mt-8">
          <CodeField label={c('thenCode')} invalid={!!state?.error} />
          {state?.error && <p className="error" role="alert">{state.error}</p>}
          <button className="btn min-h-12" disabled={pending}>{c('turnOn')}</button>
        </form>
        <form action={startSecondStepAction} className="mt-3"><button className="btn btn-ghost btn-sm min-h-11">{c('startAgain')}</button></form>
      </div>
    );
  }

  if (!on) return <form action={startSecondStepAction}><button className="btn min-h-12">{c('start')}</button></form>;
  return (
    <div className="flex flex-wrap gap-2.5">
      <form action={act}><button className="btn btn-ghost min-h-11" disabled={pending}>{c('newCodes')}</button></form>
      {canScan && <form action={startSecondStepAction}><button className="btn btn-ghost min-h-11">{c('newPhone')}</button></form>}
      <details className="basis-full">
        <summary className="sans inline-flex min-h-11 cursor-pointer list-none items-center text-small font-medium text-[var(--danger)] [&::-webkit-details-marker]:hidden">{c('turnOff')}</summary>
        <form action={turnOffSecondStepAction} className="well mt-2 max-w-md p-5">
          <p className="mb-4 text-ui leading-relaxed">{c('offWarn')}</p>
          <button className="btn !bg-none !bg-[var(--danger)] !text-[var(--paper)]">{c('turnOffYes')}</button>
        </form>
      </details>
    </div>
  );
}
