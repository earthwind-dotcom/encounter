'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { setLanguage } from '@/app/actions';
import { goToLanguage } from '@/components/lang-context';
import { HTML_LANG, t, type Lang } from '@/lib/i18n';

/**
 * The quiet note on a translation whose English changed after it was stamped (F240). Its button
 * switches the reader to English and opens this page's English address, so the English of this
 * same page is one tap away. Never shown in English.
 */
export function StaleNote({ lang, className = 'article' }: { lang: Lang; className?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (lang === 'en') return null;
  return (
    <p className={className} data-stale-note="">
      <span className="xlate block">
        {t('staleTranslation', lang)}{' '}
        <button
          type="button"
          className="stale-en"
          aria-busy={pending || undefined}
          onClick={() => {
            document.documentElement.lang = HTML_LANG.en;
            document.documentElement.dataset.elang = 'en';
            start(async () => {
              await goToLanguage('en', router, setLanguage);
            });
          }}
        >
          {t('readEnglish', lang)}
        </button>
      </span>
    </p>
  );
}
