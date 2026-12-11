'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, Check, CheckCircle2, Circle, Loader2, LogIn, PartyPopper, RotateCcw } from 'lucide-react';
import { publishLessonState } from './lesson-state';
import type { ToggleProgress } from './types';
import { completionAction, DONE_STATE_MS, progressSaved } from '@/lib/completion';
import { atLastStep, requestStep, subscribeStep, type StepPosition } from './step-signal';
import { useLhref } from '@/components/lang-context';

interface Neighbor {
  href: string;
  title: string;
  label: string;
  /** The next lesson's question, shown on the end card so you see what you're moving on to. */
  question?: string;
}

export interface LessonCompleteLabels {
  complete: string;
  completeContinue: string;
  completed: string;
  undo: string;
  signInToTrack: string;
  endOf: string;
  finished: string;
  finishedHint: string;
  next: string;
  prev: string;
  /** Shown when a save didn't go through (signed out, or the connection dropped). */
  saveError: string;
  retry: string;
  /** The button after the last lesson is done, e.g. "Look back on the course". */
  finishLabel: string;
  /** The phone bar's centre button before the last step ("Next step"), and on it ("Finish"). */
  nextStep: string;
  finish: string;
}


/**
 * The end of a lesson or session: one action. Not done yet, it reads "Done, next lesson" and only
 * moves on once the save is confirmed, after a short done state (a check, about 650ms) so the
 * moment is seen; done, it reads "Next: <title>". Finishing the last lesson goes to `finishHref`.
 * On phones the same action rides in a bar fixed to the bottom of the screen, which steps aside
 * while the end card is on screen (so the two never stack), while you scroll down, and while you
 * type. Until the reader reaches the lesson's last step, the bar's centre button is "Next step".
 */
export function LessonComplete({
  itemKey,
  signedIn,
  initialDone,
  prev,
  next,
  lessonLabel,
  finishHref,
  returnTo,
  labels,
  extra,
  toggle,
}: {
  itemKey: string;
  signedIn: boolean;
  initialDone: boolean;
  prev?: Neighbor;
  next?: Neighbor;
  lessonLabel: string;
  finishHref: string;
  returnTo: string;
  labels: LessonCompleteLabels;
  /** Something optional to offer at the end of this lesson (Session 1 asks the faith-status question). */
  extra?: React.ReactNode;
  /** The host's "mark done" (a server action): answers with the saved state. */
  toggle: ToggleProgress;
}) {
  const lh = useLhref();
  const [done, setDone] = useState(initialDone);
  const [failed, setFailed] = useState(false);
  const [announce, setAnnounce] = useState('');
  const [endVisible, setEndVisible] = useState(false);
  // The short done state between a confirmed save and moving on.
  const [celebrating, setCelebrating] = useState(false);
  const [step, setStep] = useState<StepPosition | null>(null);
  // After "Next step" scrolls the page down, the bar stays put (it would otherwise hide while
  // scrolling down) until the reader scrolls by hand.
  const [pinned, setPinned] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const card = useRef<HTMLElement>(null);
  // A signed-out reader has no account yet, so the quiet invitation goes to sign-up (which links to sign-in).
  const signInHref = `/signup?next=${encodeURIComponent(returnTo)}`;
  const action = completionAction(done, !!next);

  // The bar steps aside while the end card is on screen.
  useEffect(() => {
    const el = card.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setEndVisible(e.isIntersecting), { rootMargin: '0px 0px -40px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => subscribeStep(setStep), []);
  useEffect(() => {
    if (!pinned) return;
    const release = () => setPinned(false);
    const opts = { passive: true, once: true } as const;
    addEventListener('wheel', release, opts);
    addEventListener('touchmove', release, opts);
    addEventListener('keydown', release, { once: true });
    return () => {
      removeEventListener('wheel', release);
      removeEventListener('touchmove', release);
      removeEventListener('keydown', release);
    };
  }, [pinned]);

  const save = async (value: boolean) => {
    try {
      // toggleProgress answers with the saved state; false on "mark done" means it didn't save.
      const ok = progressSaved(value, await toggle(itemKey, value));
      if (!ok) throw new Error('not saved');
      setFailed(false);
      setDone(value);
      publishLessonState({ itemKey, read: value });
      setAnnounce(value ? `${lessonLabel}: ${labels.completed}` : '');
      return true;
    } catch {
      setFailed(true);
      setAnnounce(labels.saveError);
      return false;
    }
  };

  const busy = pending || celebrating;
  const primary = () =>
    start(async () => {
      if (action === 'next') return router.push(lh(next!.href));
      if (action === 'finish') return router.push(lh(finishHref));
      const to = action === 'complete-continue' ? next!.href : finishHref;
      router.prefetch(lh(to));
      const ok = await save(true);
      // Move on only once the save is confirmed, and after the done state has been seen.
      if (!ok) return;
      setCelebrating(true);
      await new Promise((r) => setTimeout(r, DONE_STATE_MS));
      router.push(lh(to));
    });
  const undo = () => start(async () => void (await save(false)));

  const primaryText =
    celebrating ? labels.completed
    : action === 'complete-continue' ? labels.completeContinue
    : action === 'complete' ? labels.complete
    : action === 'next' ? `${labels.next}: ${next!.title}`
    : labels.finishLabel;

  // The phone bar: "Next step" until the reader reaches the last step, then "Finish".
  const walking = !done && !celebrating && !atLastStep(step);
  const barText = !done && !celebrating ? labels.finish : primaryText;

  return (
    <>
      <section ref={card} id="end" className="paper no-print relative scroll-mt-36 overflow-hidden !rounded-surface p-6 sm:p-8" aria-label={labels.endOf}>
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -left-16 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,var(--accent-glow),transparent)] blur-2xl" />
        <div className="relative flex flex-wrap items-center gap-5">
          <span
            className={`complete-mark grid h-14 w-14 shrink-0 place-items-center rounded-control transition-colors duration-500 ${
              done ? 'bg-[var(--ok)] text-[var(--paper)]' : 'bg-[var(--accent-soft)] text-[var(--accent)]'
            }`}
            data-done={done || undefined}
          >
            {done ? (next ? <Check size={24} /> : <PartyPopper size={24} />) : <Circle size={22} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="kicker">{labels.endOf} · {lessonLabel}</p>
            <p className="mt-1 text-title font-medium leading-snug">
              {done ? (next ? labels.completed : labels.finished) : next ? `${labels.next}: ${next.title}` : labels.finishedHint}
            </p>
          </div>
          <div className="flex w-full flex-wrap gap-3 sm:w-auto">
            {signedIn ? (
              <>
                {done && (
                  <button type="button" className="btn btn-ghost" onClick={() => !busy && undo()} aria-disabled={busy || undefined} aria-pressed="true">
                    <CheckCircle2 size={16} className="text-[var(--ok)]" /> {labels.undo}
                  </button>
                )}
                <button
                  type="button"
                  className={`btn flex-1 sm:flex-none ${celebrating ? 'btn-done' : ''}`}
                  onClick={() => !busy && primary()}
                  aria-disabled={busy || undefined}
                  data-complete-button
                  data-celebrating={celebrating || undefined}
                >
                  {celebrating ? <Check size={16} className="done-check" aria-hidden="true" /> : pending ? <Loader2 size={16} className="animate-spin motion-reduce:animate-none" /> : null}
                  {primaryText} {!celebrating && <ArrowRight size={16} />}
                </button>
              </>
            ) : (
              <>
                <Link href={lh(signInHref)} className="btn btn-ghost"><LogIn size={15} /> {labels.signInToTrack}</Link>
                {next && <Link href={lh(next.href)} className="btn">{labels.next} <ArrowRight size={16} /></Link>}
              </>
            )}
          </div>
          {failed && (
            <p className="sans m-0 flex w-full flex-wrap items-center gap-3 text-small text-[var(--danger)]">
              {labels.saveError}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => !pending && primary()}>
                <RotateCcw size={14} /> {labels.retry}
              </button>
            </p>
          )}
        </div>
        {next?.question && (
          // The next session as a card: its number and its question, so the reader knows what they're
          // walking into. The button above is the way on (it marks this one done first).
          <div className="end-next relative mt-6 border-t border-[var(--rule)] pt-5" data-end-next="">
            <p className="kicker">{next.label}</p>
            <p className="mt-2 max-w-[44ch] text-body italic leading-snug text-[var(--ink-soft)]">{next.question}</p>
          </div>
        )}
        {extra && <div className="relative mt-7 border-t border-[var(--rule)] pt-6">{extra}</div>}
        {/* Completion is announced, not only shown. */}
        <p role="status" aria-live="polite" className="sr-only">{announce}</p>
      </section>

      {/* Phone bar: previous, the same one action, next. */}
      <div
        className="lesson-bar no-print fixed inset-x-3 bottom-3 z-40 lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        data-away={endVisible || undefined}
        data-pinned={pinned || undefined}
        aria-hidden={endVisible || undefined}
        inert={endVisible || undefined}
      >
        <div className="glass-strong flex items-center gap-2 !rounded-full p-1.5 shadow-[var(--shadow-lift)]">
          {prev ? (
            <Link href={lh(prev.href)} aria-label={`${labels.prev}: ${prev.title}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--ink)] hover:bg-[var(--glass-inner-hover)]">
              <ArrowLeft size={18} />
            </Link>
          ) : <span className="h-11 w-11" />}
          {signedIn && walking ? (
            // Before the last step, the bar walks the lesson; finishing stays on the end card.
            <button
              type="button"
              onClick={() => {
                setPinned(true);
                requestStep(step!.index + 1);
              }}
              data-bar-action="next-step"
              className="sans relative flex h-11 min-w-0 flex-1 items-center justify-center gap-2 overflow-hidden rounded-full bg-[var(--glass-inner-2)] px-3 text-small font-medium text-[var(--ink)] transition-colors hover:bg-[var(--glass-inner-hover)]"
            >
              <span aria-hidden="true" className="bar-progress absolute inset-x-5 top-0 h-[2px] origin-left rounded-full bg-[var(--accent)]" style={{ transform: `scaleX(${(step!.index + 1) / step!.count})` }} />
              <ArrowDown size={16} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{labels.nextStep}</span>
              <span className="mono shrink-0 text-micro text-[var(--faint)]">{step!.index + 1}/{step!.count}</span>
            </button>
          ) : signedIn ? (
            <button
              type="button"
              onClick={() => !busy && primary()}
              aria-disabled={busy || undefined}
              aria-label={barText === primaryText ? undefined : primaryText}
              data-bar-action={done ? 'after' : 'finish'}
              data-celebrating={celebrating || undefined}
              className={`sans flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full px-3 text-small font-medium transition-colors ${
                done || celebrating ? 'bg-[var(--ok-soft)] text-[var(--ink)]' : 'bg-[var(--accent)] text-[var(--on-accent)]'
              }`}
            >
              {celebrating ? <Check size={16} className="done-check shrink-0 text-[var(--ok)]" aria-hidden="true" /> : pending ? <Loader2 size={16} className="shrink-0 animate-spin motion-reduce:animate-none" /> : done ? <CheckCircle2 size={16} className="shrink-0 text-[var(--ok)]" /> : <Check size={16} className="shrink-0" aria-hidden="true" />}
              <span className="truncate">{barText}</span>
            </button>
          ) : (
            <Link href={lh(signInHref)} className="sans flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-small font-medium text-[var(--ink-soft)]">
              <LogIn size={15} /> {labels.signInToTrack}
            </Link>
          )}
          {next ? (
            <Link href={lh(next.href)} aria-label={`${labels.next}: ${next.title}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--ink)] hover:bg-[var(--glass-inner-hover)]">
              <ArrowRight size={18} />
            </Link>
          ) : <span className="h-11 w-11" />}
        </div>
      </div>
    </>
  );
}
