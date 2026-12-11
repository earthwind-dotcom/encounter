'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { BellOff, Sunrise, X } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import type { HomeNudge } from '@/lib/learner-home';
import { NUDGE_COPY } from '@/lib/nudge-copy';
import { lhref } from '@/lib/lang-url';

const KEY = 'enc-nudge-hidden';


// The dismissal lives only in this browser. A storage event keeps other tabs in step.
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener('storage', fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', fn);
  };
};
const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

/**
 * "You read Session 3 last week; this week's practice is ...": a private, dismissible line on the
 * member home. It appears after hydration (the server can't know what this browser hid), with a
 * short fade that is off under reduced motion.
 */
export function HomeNudgeCard({ nudge, practice, lang }: { nudge: HomeNudge; practice: { title: string | null; href: string } | null; lang: Lang }) {
  const hidden = useSyncExternalStore(subscribe, read, () => nudge.key);
  if (hidden === nudge.key) return null;
  const c = (k: keyof typeof NUDGE_COPY) => pick(NUDGE_COPY[k], lang);
  const when = c(nudge.when).replace('{d}', String(nudge.days));
  const hide = () => {
    try {
      localStorage.setItem(KEY, nudge.key);
    } catch {
      /* private mode: hide for this view only */
    }
    listeners.forEach((fn) => fn());
  };

  return (
    <aside className="home-nudge paper relative mt-6 flex items-start gap-3.5 !rounded-surface py-4 pl-4 pr-14 sm:gap-4 sm:py-5 sm:pl-5" aria-label={c('label')} data-home-nudge>
      <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
        <Sunrise size={17} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-ui leading-relaxed text-[var(--ink)]">
          {c('read').replace('{n}', String(nudge.lastN)).replace('{when}', when)}{' '}
          {practice &&
            (practice.title ? (
              <>
                {c('practice')} <Link href={lhref(lang, practice.href)} className="font-medium">{practice.title}</Link>.{' '}
              </>
            ) : (
              <Link href={lhref(lang, practice.href)} className="font-medium">{c('practiceIn').replace('{n}', String(nudge.lastN))}</Link>
            ))}{' '}
          {nudge.nextN && (
            <Link href={lhref(lang, `/course/${nudge.nextN}`)} className="font-medium">{c('next').replace('{n}', String(nudge.nextN))}</Link>
          )}
        </p>
        <p className="sans mt-1.5 flex items-center gap-1.5 text-micro text-[var(--faint)]">
          <BellOff size={12} aria-hidden="true" /> {c('private')}
        </p>
      </div>
      <button
        type="button"
        onClick={hide}
        aria-label={c('hide')}
        title={c('hide')}
        className="absolute right-2 top-2 grid h-11 w-11 cursor-pointer place-items-center rounded-full text-[var(--ink-soft)] transition-colors hover:bg-[var(--glass-inner-hover)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      >
        <X size={17} aria-hidden="true" />
      </button>
    </aside>
  );
}
