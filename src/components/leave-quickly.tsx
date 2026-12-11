'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DoorOpen, EyeOff } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { doubleEscape, LEAVE_COPY, LEAVE_URL } from '@/lib/leave-quickly';

const leave = () => window.location.replace(LEAVE_URL);

/**
 * The fixed "Leave quickly" button (see src/lib/leave-quickly.ts). Small, always in the same
 * corner, reachable by keyboard, and Esc pressed twice does the same thing. Portaled to <body>:
 * an animated or blurred ancestor (PageHeader's rise) would otherwise trap position: fixed.
 */
export function LeaveQuickly({ lang }: { lang: Lang }) {
  const esc = useRef(doubleEscape());
  const [host, setHost] = useState<HTMLElement | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- document.body exists only after hydration
  useEffect(() => setHost(document.body), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (esc.current(performance.now(), { repeat: e.repeat, handled: e.defaultPrevented })) leave();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  if (!host) return null;
  return createPortal(
    <button type="button" onClick={leave} className="leave-quickly no-print" aria-describedby="leave-quickly-hint" title={pick(LEAVE_COPY.hint, lang)}>
      <DoorOpen size={16} aria-hidden="true" />
      <span>{pick(LEAVE_COPY.button, lang)}</span>
      <span id="leave-quickly-hint" className="sr-only">{pick(LEAVE_COPY.hint, lang)}</span>
    </button>,
    host,
  );
}

/** The plain advice that goes with the button: what it does, and what it can't do. */
export function LeaveQuicklyNote({ lang, className = '' }: { lang: Lang; className?: string }) {
  return (
    <aside className={`leave-note no-print ${className}`} aria-label={pick(LEAVE_COPY.noteTitle, lang)}>
      <EyeOff size={16} aria-hidden="true" className="mt-0.5 flex-none text-[var(--accent-ink)]" />
      <p className="m-0">
        <strong className="font-semibold text-[var(--ink)]">{pick(LEAVE_COPY.noteTitle, lang)}.</strong> {pick(LEAVE_COPY.note, lang)}
      </p>
    </aside>
  );
}
