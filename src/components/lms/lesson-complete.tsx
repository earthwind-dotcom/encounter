'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Circle, Loader2, LogIn, PartyPopper, RotateCcw } from 'lucide-react';
import { toggleProgress } from '@/app/actions';
import { completionAction, progressSaved } from '@/lib/completion';

interface Neighbor {
  href: string;
  title: string;
  label: string;
}

interface Labels {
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
  /** The button after the last lesson is done, e.g. "Read your whole study". */
  finishLabel: string;
}


/**
 * The end of a lesson or session: one action. Not done yet, it reads "Done, next lesson" and only
 * moves on once the save is confirmed; done, it reads "Next: <title>". On phones the same action
 * rides in a bar fixed to the bottom of the screen, which steps aside while the end card is on
 * screen (so the two never stack), while you scroll down, and while you type.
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
}: {
  itemKey: string;
  signedIn: boolean;
  initialDone: boolean;
  prev?: Neighbor;
  next?: Neighbor;
  lessonLabel: string;
  finishHref: string;
  returnTo: string;
  labels: Labels;
  /** Something optional to offer at the end of this lesson (Session 1 asks the faith-status question). */
  extra?: React.ReactNode;
}) {
  const [done, setDone] = useState(initialDone);
  const [failed, setFailed] = useState(false);
  const [announce, setAnnounce] = useState('');
  const [endVisible, setEndVisible] = useState(false);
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

  const save = async (value: boolean) => {
    try {
      // toggleProgress answers with the saved state; false on "mark done" means it didn't save.
      const ok = progressSaved(value, await toggleProgress(itemKey, value));
      if (!ok) throw new Error('not saved');
      setFailed(false);
      setDone(value);
      setAnnounce(value ? `${lessonLabel}: ${labels.completed}` : '');
      return true;
    } catch {
      setFailed(true);
      setAnnounce(labels.saveError);
      return false;
    }
  };

  const primary = () =>
    start(async () => {
      if (action === 'next') return router.push(next!.href);
      if (action === 'finish') return router.push(finishHref);
      const ok = await save(true);
      // Move on only once the save is confirmed.
      if (ok && action === 'complete-continue') router.push(next!.href);
    });
  const undo = () => start(async () => void (await save(false)));

  const primaryText =
    action === 'complete-continue' ? labels.completeContinue
    : action === 'complete' ? labels.complete
    : action === 'next' ? `${labels.next}: ${next!.title}`
    : labels.finishLabel;

  return (
    <>
      <section ref={card} className="paper no-print relative overflow-hidden !rounded-surface p-6 sm:p-8" aria-label={labels.endOf}>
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
                  <button type="button" className="btn btn-ghost" onClick={() => !pending && undo()} aria-disabled={pending || undefined} aria-pressed="true">
                    <CheckCircle2 size={16} className="text-[var(--ok)]" /> {labels.undo}
                  </button>
                )}
                <button type="button" className="btn flex-1 sm:flex-none" onClick={() => !pending && primary()} aria-disabled={pending || undefined}>
                  {pending ? <Loader2 size={16} className="animate-spin motion-reduce:animate-none" /> : null}
                  {primaryText} <ArrowRight size={16} />
                </button>
              </>
            ) : (
              <>
                <Link href={signInHref} className="btn btn-ghost"><LogIn size={15} /> {labels.signInToTrack}</Link>
                {next && <Link href={next.href} className="btn">{labels.next} <ArrowRight size={16} /></Link>}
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
        {extra && <div className="relative mt-7 border-t border-[var(--rule)] pt-6">{extra}</div>}
        {/* Completion is announced, not only shown. */}
        <p role="status" aria-live="polite" className="sr-only">{announce}</p>
      </section>

      {/* Phone bar: previous, the same one action, next. */}
      <div
        className="lesson-bar no-print fixed inset-x-3 bottom-3 z-40 lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        data-away={endVisible || undefined}
        aria-hidden={endVisible || undefined}
        inert={endVisible || undefined}
      >
        <div className="glass-strong flex items-center gap-2 !rounded-full p-1.5 shadow-[var(--shadow-lift)]">
          {prev ? (
            <Link href={prev.href} aria-label={`${labels.prev}: ${prev.title}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--ink)] hover:bg-[var(--glass-inner-hover)]">
              <ArrowLeft size={18} />
            </Link>
          ) : <span className="h-11 w-11" />}
          {signedIn ? (
            <button
              type="button"
              onClick={() => !pending && primary()}
              aria-disabled={pending || undefined}
              className={`sans flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full px-3 text-small font-medium transition-colors ${
                done ? 'bg-[var(--ok-soft)] text-[var(--ink)]' : 'bg-[var(--accent)] text-[var(--on-accent)]'
              }`}
            >
              {pending ? <Loader2 size={16} className="shrink-0 animate-spin motion-reduce:animate-none" /> : done ? <CheckCircle2 size={16} className="shrink-0 text-[var(--ok)]" /> : <Circle size={16} className="shrink-0" />}
              <span className="truncate">{primaryText}</span>
            </button>
          ) : (
            <Link href={signInHref} className="sans flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-small font-medium text-[var(--ink-soft)]">
              <LogIn size={15} /> {labels.signInToTrack}
            </Link>
          )}
          {next ? (
            <Link href={next.href} aria-label={`${labels.next}: ${next.title}`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--ink)] hover:bg-[var(--glass-inner-hover)]">
              <ArrowRight size={18} />
            </Link>
          ) : <span className="h-11 w-11" />}
        </div>
      </div>
    </>
  );
}
