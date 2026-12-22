'use client';

import { useEffect } from 'react';

/**
 * A link to the page you are already on takes you back to its top.
 *
 * A Next link to the current URL is a navigation to nowhere: nothing changes, so nothing scrolls. On any
 * other page the logo is a new page and lands at the top; on the home page, scrolled to the bottom, it did
 * nothing at all (found 2026-12-21). This listens for such clicks anywhere in the shell (logo, tab bar,
 * footer) and goes to the top at once, the way a fresh page opens. Links with a #hash, a new tab, or a
 * modifier key are left alone.
 */
export function isSamePageTop(href: string, here: { pathname: string; search: string; origin: string }) {
  const u = new URL(href, here.origin);
  const bare = (p: string) => p.replace(/\/+$/, '') || '/';
  return u.origin === here.origin && !u.hash && bare(u.pathname) === bare(here.pathname) && u.search === here.search;
}

export function SamePageTop() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      if (!isSamePageTop(a.href, location)) return;
      scrollTo({ top: 0, left: 0, behavior: 'instant' });
    };
    // Capture: the router's own handler marks the click handled (defaultPrevented) before a bubbling listener hears it.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);
  return null;
}
