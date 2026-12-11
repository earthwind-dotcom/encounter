'use client';

import { useActionState, useEffect, useId, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, Send } from 'lucide-react';
import { suggestEditAction, type SuggestState } from '@/app/suggest-actions';
import { pick, type Lang } from '@/lib/i18n';
import { SUGGEST } from '@/lib/suggest-copy';
import { LIMITS } from '@/lib/suggestions';

/** The form itself: what's wrong, suggested wording, an optional source. "Suggest something else" starts a fresh one, open. */
export function SuggestEditForm({ page, lang }: { page: string; lang: Lang }) {
  const [n, setN] = useState(0);
  return <Form key={n} page={page} lang={lang} reopened={n > 0} onAgain={() => setN((x) => x + 1)} />;
}

/** Keeps what was typed when the server says no, and moves focus to the error (or the thank-you). */
function Form({ page, lang, reopened, onAgain }: { page: string; lang: Lang; reopened: boolean; onAgain: () => void }) {
  const c = (k: keyof typeof SUGGEST) => pick(SUGGEST[k], lang);
  const [kept, setKept] = useState<Record<string, string>>({});
  const [round, setRound] = useState(0);
  const [state, action, pending] = useActionState<SuggestState, FormData>(async (prev, data) => {
    const res = await suggestEditAction(prev, data);
    if (res?.error) {
      setKept(Object.fromEntries([...data.entries()].filter(([, v]) => typeof v === 'string')) as Record<string, string>);
      setRound((r) => r + 1);
    }
    return res;
  }, undefined);
  const alert = useRef<HTMLParagraphElement>(null);
  const done = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state?.error) alert.current?.focus();
    if (state?.ok) done.current?.focus();
  }, [state, round]);
  const v = (k: string) => kept[k] ?? '';
  // The error is tied to every field (aria-describedby), like the other forms (F185).
  const id = useId();
  const errId = `${id}-err`;
  const describe = (...ids: string[]) => [...ids, state?.error ? errId : ''].filter(Boolean).join(' ') || undefined;

  if (state?.ok) {
    return (
      <div ref={done} tabIndex={-1} role="status" className="suggest-edit-done">
        <CheckCircle2 size={18} aria-hidden="true" className="shrink-0 text-[var(--ok)]" />
        <div>
          <p className="m-0 text-[var(--ink)]">{c('thanks')}</p>
          <button type="button" className="suggest-edit-link" onClick={onAgain}>{c('another')}</button>
        </div>
      </div>
    );
  }
  return (
    <details className="suggest-edit-details" open={reopened || round > 0 || undefined}>
      <summary className="suggest-edit-summary">
        <span>{c('open')}</span>
        <ChevronDown size={16} aria-hidden="true" className="suggest-edit-chev" />
      </summary>
      <p className="mt-2 mb-4">{c('lead')}</p>
      <form action={action} key={round}>
        <input type="hidden" name="page" value={page} />
        <label className="field">
          <span>{c('wrong')}</span>
          <textarea className="input !min-h-24" name="wrong" required minLength={3} maxLength={LIMITS.wrong} defaultValue={v('wrong')} aria-describedby={describe(`${id}-wrong`)} />
          <small id={`${id}-wrong`} className="suggest-edit-hint">{c('wrongHint')}</small>
        </label>
        <label className="field">
          <span>{c('suggested')}</span>
          <textarea className="input !min-h-20" name="suggested" aria-describedby={describe()} maxLength={LIMITS.suggested} defaultValue={v('suggested')} />
        </label>
        <label className="field">
          <span>{c('source')}</span>
          <input className="input" name="source" maxLength={LIMITS.source} defaultValue={v('source')} aria-describedby={describe(`${id}-source`)} />
          <small id={`${id}-source`} className="suggest-edit-hint">{c('sourceHint')}</small>
        </label>
        <p className="mb-4 text-micro text-[var(--faint)]">{c('privacy')}</p>
        {state?.error && <p ref={alert} id={errId} tabIndex={-1} className="error mb-4" role="alert">{state.error}</p>}
        <button className="btn btn-sm min-h-11" disabled={pending}><Send size={14} aria-hidden="true" /> {pending ? c('sending') : c('send')}</button>
      </form>
    </details>
  );
}
