import { t, type Lang } from '@/lib/i18n';
import type { User } from '@/lib/auth';
import { DraftJanitor } from '@/components/draft-janitor';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { PageViewBeacon } from '@/components/measure-beacon';
import { LangProvider } from '@/components/lang-context';

/**
 * Everything inside <body> around a page: the dawn backdrop, the skip link, the header, <main>,
 * the footer. Shared by the root layout (src/app/[lang]/layout.tsx) and the server-rendered 404
 * (src/app/global-not-found.tsx), which has no layout above it.
 */
export function SiteBody({ lang, user, children }: { lang: Lang; user: User | null; children: React.ReactNode }) {
  return (
    <LangProvider lang={lang}>
      {/* The dawn backdrop: decorative, fixed, and outside every glass panel. */}
      <div className="dawn" aria-hidden="true"><i /><i /><i /><i /></div>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 btn">
        {t('skipToContent', lang)}
      </a>
      <SiteHeader lang={lang} user={user ? { id: user.id, name: user.name, email: user.email, role: user.role, step: user.step } : null} />
      <DraftJanitor userId={user?.id ?? null} />
      <main id="main" className="min-h-[60vh]">{children}</main>
      <SiteFooter lang={lang} signedIn={!!user} />
      <PageViewBeacon />
    </LangProvider>
  );
}
