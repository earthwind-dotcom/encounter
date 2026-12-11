'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { setLanguage } from '@/app/actions';
import { goToLanguage, useLang } from '@/components/lang-context';
import { localizeLinks } from '@/lib/lang-url';
import { isLang } from '@/lib/i18n';
// The Roots entries show Hebrew and Greek word cards; the fonts load only where those glyphs appear.
import '@/app/orig-fonts.css';

/**
 * Renders an imported Marginalia article. The HTML is our own authored content from
 * content/library/<section>/<slug>.html, never user input. The only behaviour it needs is the
 * "read in English" buttons (data-setlang) on untranslated entries.
 */
export function ArticleHtml({ html }: { html: string }) {
  const router = useRouter();
  const [, start] = useTransition();
  const pageLang = useLang();
  return (
    <div
      className="article"
      onClick={(e) => {
        const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-setlang]');
        const lang = btn?.dataset.setlang;
        if (!isLang(lang)) return;
        document.documentElement.dataset.elang = lang;
        start(async () => {
          await goToLanguage(lang, router, setLanguage);
        });
      }}
      dangerouslySetInnerHTML={{ __html: localizeLinks(pageLang, html) }}
    />
  );
}
