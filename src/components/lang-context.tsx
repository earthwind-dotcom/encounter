'use client';

import { createContext, useCallback, useContext } from 'react';
import { usePathname } from 'next/navigation';
import { lhref, routeBarePath, twinHref } from '@/lib/lang-url';
import type { Lang } from '@/lib/i18n';

/**
 * The page's language for client components that have no `lang` prop, so their links stay in the
 * reader's edition (/es/..., /pt/...). The root layout provides it from getLang().
 */
const LangContext = createContext<Lang>('en');

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

/** lhref() bound to the page's language. */
export function useLhref() {
  const lang = useLang();
  return useCallback((href: string) => lhref(lang, href), [lang]);
}

/**
 * The route without its language prefix: the same on the server (which renders the rewritten
 * route, /en/... or /es/signed-in/...) and in the browser (which shows /es/...), so "which page
 * am I on" checks agree.
 */
export const useBarePath = () => routeBarePath(usePathname() ?? '/');

/**
 * Change language: save the choice (the cookie, and the account when signed in), then go to the
 * same page's address in that language. A page with no language editions (/you, /account)
 * re-renders in place.
 */
export async function goToLanguage(l: Lang, router: { push: (href: string) => void; refresh: () => void }, save: (l: Lang) => Promise<unknown>) {
  await save(l);
  const here = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  const there = twinHref(here, l);
  if (there === here) router.refresh();
  else router.push(there);
}
