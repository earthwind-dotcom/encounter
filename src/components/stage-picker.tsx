'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { ArrowRight, BookOpen, Check, DoorOpen, Footprints, HandHeart, MessageCircle, Sunrise, X } from 'lucide-react';
import { clearStageAction, setStage } from '@/app/actions';
import { pick, type Lang } from '@/lib/i18n';
import type { JourneyStage } from '@/lib/journey';
import { CHECK_IN_HREF, FIRST_PRACTICES, STAGE_COPY, STAGE_OPTIONS } from '@/lib/stage-copy';
import { OFFER_HREF } from '@/lib/routes';
import { FOLLOW_HREF } from '@/lib/follow-copy';
import { lhref } from '@/lib/lang-url';

/**
 * The course's standing question, answered privately. Every answer is a fine answer, including no.
 * After a choice, a calm panel answers it in place. Nothing is sent to anyone from here: the only
 * way to reach a person is the opt-in link to /talk, where they still have to write and press Send.
 */
export function StagePicker({ initial, lang }: { initial: string | null; lang: Lang }) {
  const [stage, set] = useState(initial);
  // Which panel to show: only after a choice made here, so a revisit isn't greeted by it again.
  const [answered, setAnswered] = useState<JourneyStage | 'cleared' | null>(null);
  const [pending, start] = useTransition();
  const c = (k: keyof typeof STAGE_COPY) => pick(STAGE_COPY[k], lang);

  const choose = (id: JourneyStage) =>
    start(async () => {
      set(id);
      setAnswered(id);
      await setStage(id);
    });
  const clear = () =>
    start(async () => {
      set(null);
      setAnswered('cleared');
      await clearStageAction();
    });

  return (
    <div className="mt-4">
      <fieldset className="grid gap-2 sm:grid-cols-2" disabled={pending}>
        <legend className="sr-only">{c('legend')}</legend>
        {STAGE_OPTIONS.map((o) => (
          <label
            key={o.id}
            className={`well relative cursor-pointer p-4 pr-10 transition-all has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--accent)] ${
              stage === o.id ? '!border-[var(--accent)] !bg-[var(--accent-soft)] shadow-[0_0_0_3px_var(--accent-soft)]' : 'hover:!bg-[var(--glass-inner-hover)]'
            }`}
          >
            <span aria-hidden="true" className={`absolute right-4 top-4 grid h-5 w-5 place-items-center rounded-full border-2 ${stage === o.id ? 'border-[var(--accent)] bg-[var(--accent)]' : 'border-[var(--rule-strong)]'}`}>
              {stage === o.id && <span className="h-1.5 w-1.5 rounded-full bg-[var(--on-accent)]" />}
            </span>
            <input type="radio" name="stage" value={o.id} checked={stage === o.id} onChange={() => choose(o.id)} className="sr-only" />
            <span className="block font-medium">{pick(o.label, lang)}</span>
            <span className="sans mt-1 block text-small leading-snug text-[var(--ink-soft)]">{pick(o.hint, lang)}</span>
          </label>
        ))}
      </fieldset>

      {stage && (
        <p className="sans mt-3 text-micro text-[var(--faint)]">
          <button type="button" onClick={clear} disabled={pending} className="min-h-11 underline decoration-[var(--rule-strong)] underline-offset-4 hover:text-[var(--accent-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]">
            {c('rather')}
          </button>{' '}
          <span>{c('ratherHint')}</span>
        </p>
      )}

      <div role="status" aria-live="polite">
        {answered && <StagePanel key={answered} stage={answered} lang={lang} onClose={() => setAnswered(null)} />}
      </div>
    </div>
  );
}

function StagePanel({ stage, lang, onClose }: { stage: JourneyStage | 'cleared'; lang: Lang; onClose: () => void }) {
  const c = (k: keyof typeof STAGE_COPY) => pick(STAGE_COPY[k], lang);
  const close = (
    <button type="button" onClick={onClose} aria-label={c('close')} className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--faint)] transition-colors hover:bg-[var(--glass-inner-hover)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
      <X size={16} aria-hidden="true" />
    </button>
  );
  const saved = (
    <span className="kicker kicker-accent flex items-center gap-2">
      <Check size={14} aria-hidden="true" /> {c('saved')}
    </span>
  );
  const shell = 'rise mt-5 rounded-[var(--radius-sm)] border border-[var(--rule)] bg-[var(--glass-inner-2)] p-5 sm:p-6';

  if (stage === 'cleared') {
    return (
      <div className={`${shell} flex items-start justify-between gap-3`} data-stage-panel="cleared">
        <p className="sans text-small leading-relaxed text-[var(--ink-soft)]">{c('cleared')}</p>
        {close}
      </div>
    );
  }

  if (stage === 'curious' || stage === 'exploring') {
    const [body, link, href] = stage === 'curious' ? [c('curious'), c('curiousLink'), '/questions'] : [c('exploring'), c('exploringLink'), '/practices'];
    return (
      <div className={shell} data-stage-panel={stage}>
        <div className="flex items-start justify-between gap-3">{saved}{close}</div>
        <p className="sans mt-3 max-w-[62ch] text-small leading-relaxed text-[var(--ink-soft)]">{body}</p>
        <Link href={lhref(lang, href)} className="btn btn-ghost btn-sm mt-4">{link} <ArrowRight size={14} aria-hidden="true" /></Link>
      </div>
    );
  }

  if (stage === 'not_for_me' || stage === 'taking_space') {
    return (
      <div className={shell} data-stage-panel={stage}>
        <div className="flex items-start justify-between gap-3">
          <span className="kicker flex items-center gap-2 text-[var(--ink-soft)]"><DoorOpen size={14} aria-hidden="true" /> {c('saved')}</span>
          {close}
        </div>
        <p className="mt-3 max-w-[60ch] text-body leading-relaxed">{c(stage === 'not_for_me' ? 'notForMe' : 'takingSpace')}</p>
        {stage === 'taking_space' && (
          <p className="sans mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-small leading-relaxed text-[var(--ink-soft)]">
            <span>{c('takingSpaceTalk')}</span>
            <Link href={lhref(lang, '/talk')} className="btn btn-ghost btn-sm"><MessageCircle size={14} aria-hidden="true" /> {c('talk')}</Link>
          </p>
        )}
      </div>
    );
  }

  // ready / following: a welcome, then what happens next, if they want it. Someone ready reads the
  // offer first; someone already following goes straight to After the yes (/follow). Both can reach both.
  const offerLink = <Link href={lhref(lang, OFFER_HREF)} className="font-medium leading-snug">{c('stepRead')} <ArrowRight size={13} className="inline -translate-y-px" aria-hidden="true" /></Link>;
  const followLink = <Link href={lhref(lang, FOLLOW_HREF)} className="font-medium leading-snug" data-follow-link>{c('stepNext')} <ArrowRight size={13} className="inline -translate-y-px" aria-hidden="true" /></Link>;
  const steps: { icon: React.ReactNode; title: string; body: React.ReactNode }[] = [
    {
      icon: <BookOpen size={16} aria-hidden="true" />,
      title: c(stage === 'ready' ? 'stepRead' : 'stepNext'),
      body: (
        <>
          {stage === 'ready' ? offerLink : followLink}
          <span className="sans mt-1 block text-small">{stage === 'ready' ? followLink : offerLink}</span>
        </>
      ),
    },
    {
      icon: <Footprints size={16} aria-hidden="true" />,
      title: c('stepPractice'),
      body: (
        <ul className="sans mt-1 grid list-none gap-1 p-0 text-small">
          {FIRST_PRACTICES.map((p) => (
            <li key={p.slug}><Link href={lhref(lang, `/practices/${p.slug}`)}>{pick(p.title, lang)}</Link></li>
          ))}
        </ul>
      ),
    },
    {
      icon: <HandHeart size={16} aria-hidden="true" />,
      title: c('stepPerson'),
      body: (
        <>
          <Link href={lhref(lang, CHECK_IN_HREF)} className="btn btn-sm mt-1 max-w-full whitespace-normal text-left" data-check-in>
            <MessageCircle size={14} className="shrink-0" aria-hidden="true" /> {c('checkIn')}
          </Link>
          <span className="sans mt-2 block text-micro leading-relaxed text-[var(--faint)]">{c('checkInNote')}</span>
        </>
      ),
    },
  ];
  return (
    <div className={`${shell} relative overflow-hidden`} data-stage-panel={stage}>
      <div className="flex items-start justify-between gap-3">
        <span className="kicker kicker-accent flex items-center gap-2"><Sunrise size={14} aria-hidden="true" /> {c('saved')}</span>
        {close}
      </div>
      <p className="mt-3 max-w-[58ch] text-title italic leading-snug">{c(stage === 'ready' ? 'readyWelcome' : 'followingWelcome')}</p>
      <h3 className="kicker mt-6 text-[var(--ink-soft)]">{c('nextTitle')}</h3>
      <ol className="mt-3 grid list-none gap-0 p-0">
        {steps.map((s, i) => (
          <li key={i} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3 border-t border-[var(--rule)] py-4 first:border-t-0 first:pt-1 last:pb-0">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)]">{s.icon}</span>
            <div className="min-w-0">
              {i !== 0 && <span className="block font-medium leading-snug">{s.title}</span>}
              {s.body}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
