'use client';

import { useEffect } from 'react';

/**
 * Gives the reading space back on phones. Sets two flags on <html> that CSS reads:
 * `data-scroll="down"` while the reader is scrolling down past the top of the page (the header
 * slides away and the lesson bar hides), cleared on any scroll up; and `data-typing` while a text
 * field has focus (the lesson bar hides so it never sits on top of the keyboard and the answer).
 * Renders nothing.
 */
export function ScrollChrome() {
  useEffect(() => {
    const root = document.documentElement;
    let last = scrollY;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = scrollY;
        const dy = y - last;
        if (Math.abs(dy) < 6) return;
        // Near the top, or back up the page: show everything.
        const down = dy > 0 && y > 120;
        if (down) root.dataset.scroll = 'down';
        else delete root.dataset.scroll;
        last = y;
      });
    };
    const isField = (t: EventTarget | null) =>
      t instanceof HTMLElement &&
      (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|range|color|file)$/.test((t as HTMLInputElement).type)));
    const onFocusIn = (e: FocusEvent) => {
      if (isField(e.target)) root.dataset.typing = '';
    };
    const onFocusOut = (e: FocusEvent) => {
      if (isField(e.target) && !isField(e.relatedTarget)) delete root.dataset.typing;
    };
    addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('scroll', onScroll);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      delete root.dataset.scroll;
      delete root.dataset.typing;
    };
  }, []);
  return null;
}
