'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { setLanguage } from '@/app/actions';
import { goToLanguage } from '@/components/lang-context';
import { HTML_LANG, LANGS, PARTIAL_LANGS, t, type Lang } from '@/lib/i18n';

function useSetLang() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [target, setTarget] = useState<Lang | null>(null);
  const set = (l: Lang) => {
    setTarget(l);
    // The screen-reader voice and the language-dependent styles switch at once, before the reload.
    document.documentElement.lang = HTML_LANG[l];
    document.documentElement.dataset.elang = l;
    start(async () => {
      await goToLanguage(l, router, setLanguage);
    });
  };
  return [pending, set, target] as const;
}

/** Segmented EN / ES / PT (parcial): Portuguese is labelled partial until a native reviewer signs it off (P11).
 *  Stays focused while the page reloads in the new language, with a spinner on the choice. */
export function LangSwitch({ lang }: { lang: Lang }) {
  const [pending, set, target] = useSetLang();
  const group = useRef<HTMLDivElement>(null);
  const wasPending = useRef(false);
  // When the new language arrives, put focus back on its button (the page re-rendered around it).
  useEffect(() => {
    if (wasPending.current && !pending && target) group.current?.querySelector<HTMLButtonElement>(`button[lang="${target}"]`)?.focus();
    wasPending.current = pending;
  }, [pending, target]);
  return (
    <div ref={group} className="flex items-center rounded-full border border-[var(--rule)] bg-[var(--glass-inner-2)] p-0.5" role="group" aria-label={t('language', lang)} aria-busy={pending || undefined}>
      {LANGS.map((l) => {
        const on = pending && target ? l === target : l === lang;
        return (
          <button
            key={l}
            type="button"
            lang={l}
            title={PARTIAL_LANGS.includes(l) ? t('partialNote', lang) : undefined}
            aria-pressed={on}
            // aria-disabled, not disabled: a disabled button would drop keyboard focus to the page.
            aria-disabled={pending || undefined}
            onClick={() => !pending && l !== lang && set(l)}
            className={`sans inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-full px-3 text-micro font-semibold uppercase tracking-[.06em] transition-colors ${
              on ? 'bg-[var(--glass-strong)] text-[var(--accent-ink)] shadow-[var(--shadow-glass)]' : 'text-[var(--ink-soft)] hover:text-[var(--ink)]'
            }`}
          >
            {pending && target === l && <Loader2 size={12} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
            {l}
            {PARTIAL_LANGS.includes(l) && <span className="font-medium normal-case tracking-normal">({t('partial', 'pt')})</span>}
          </button>
        );
      })}
    </div>
  );
}
