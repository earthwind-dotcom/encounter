'use client';

import { useEffect, useRef } from 'react';
import { useBarePath } from '@/components/lang-context';
import { countBeacon } from '@/app/measure-actions';

/**
 * The browser side of the honest measures (src/lib/measures.ts). Each call adds one to an
 * anonymous daily counter on the server; nothing identifying is sent (no id, no query string, no
 * text). A browser that asks not to be tracked (Global Privacy Control or Do Not Track) sends
 * nothing at all.
 */
function optedOut(): boolean {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean; doNotTrack?: string | null };
  return n.globalPrivacyControl === true || n.doNotTrack === '1';
}

function send(e: string, i: string) {
  try {
    if (optedOut()) return;
    const l = document.documentElement.dataset.elang ?? 'en';
    countBeacon(e, i, l).catch(() => {});
  } catch {
    /* a measure must never break the page */
  }
}

/** Counts one page view per navigation, by path only. Mounted once, in the root layout. */
export function PageViewBeacon() {
  // The bare route (/questions/x for every language), never the internal /en/... address.
  const path = useBarePath();
  useEffect(() => {
    if (path) send('page_view', path);
  }, [path]);
  return null;
}

/** Counts "started" once per item per browser tab session (a reload isn't a second start). */
export function MeasureOnce({ event, item }: { event: 'session_started' | 'lesson_started'; item: string }) {
  useEffect(() => {
    const k = `enc-m:${event}:${item}`;
    try {
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, '1');
    } catch {
      /* private mode: count anyway */
    }
    send(event, item);
  }, [event, item]);
  return null;
}

/**
 * A sentinel near the end of an answer, session or lesson. When it scrolls into view the reader
 * has reached the end: counted once per page view, then it stops watching.
 */
export function ReadToEnd({ item }: { item: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    let sent = false;
    const io = new IntersectionObserver((entries) => {
      if (!sent && entries.some((x) => x.isIntersecting)) {
        sent = true;
        send('read_to_end', item);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [item]);
  return <span ref={ref} aria-hidden="true" data-read-to-end={item} className="block h-px w-full" />;
}
