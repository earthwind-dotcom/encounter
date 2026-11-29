'use client';

import { useSyncExternalStore } from 'react';
import { LANGS, type Lang } from '@/lib/i18n';

const read = (): Lang => {
  const l = document.documentElement.dataset.elang ?? document.documentElement.lang;
  return (LANGS as readonly string[]).includes(l) ? (l as Lang) : 'en';
};
const subscribe = (cb: () => void) => {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'data-elang'] });
  return () => mo.disconnect();
};

/** The page language for client-only screens (loading, errors) that can't read the cookie. */
export function useDocLang(): Lang {
  return useSyncExternalStore(subscribe, read, () => 'en');
}
