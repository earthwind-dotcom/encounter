'use client';

import { useLayoutEffect } from 'react';

/**
 * Puts the reader's chosen theme back on <html> when the layout mounts.
 *
 * The head script sets `data-theme` once, when the document loads. A language switch (/ → /es) keeps the
 * document but mounts this layout again, and React clears every attribute on <html> that it did not render
 * itself. A reader who had chosen Light on a dark device dropped to dark until a reload, and the other way
 * round (found 2026-12-21). A layout effect runs before the next paint, so no frame is drawn in the wrong theme.
 */
export function ThemeKeeper() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (root.dataset.theme) return;
    try {
      const t = localStorage.getItem('enc-theme');
      if (t === 'light' || t === 'dark') root.dataset.theme = t;
    } catch {}
  }, []);
  return null;
}
