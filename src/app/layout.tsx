import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Newsreader, IBM_Plex_Mono, Geist } from 'next/font/google';
import './globals.css';
import './a11y.css';
import { getLang } from '@/lib/lang';
import { HTML_LANG, t } from '@/lib/i18n';
import { getCurrentUser } from '@/lib/session';
import { siteUrl } from '@/lib/site';
import { HOME_TITLE, OG_LOCALE, SITE_DESCRIPTION, SITE_NAME } from '@/lib/seo';
import { DraftJanitor } from '@/components/draft-janitor';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { PageViewBeacon } from '@/components/measure-beacon';

const serif = Newsreader({ subsets: ['latin'], variable: '--font-serif', style: ['normal', 'italic'], weight: ['400', '500', '600'] });
const sans = Geist({ subsets: ['latin'], variable: '--font-sans' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], variable: '--font-mono', weight: ['400', '500'] });

/**
 * The site-wide defaults, in the reader's language. Pages add their own title, canonical URL and
 * og:url through seo() (src/lib/seo.ts).
 */
export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: HOME_TITLE[lang], template: '%s · Encounter' },
    description: SITE_DESCRIPTION[lang],
    openGraph: { siteName: SITE_NAME, type: 'website', locale: OG_LOCALE[lang] },
    twitter: { card: 'summary_large_image' },
    // Added to a home screen, it opens full-screen under its own name (manifest.ts).
    appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: 'default' },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f3ebe1' },
    { media: '(prefers-color-scheme: dark)', color: '#0f0d0b' },
  ],
};

// Applies the saved theme before first paint so dark-mode readers never see a white flash.
const themeScript = `try{var t=localStorage.getItem('enc-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [lang, user] = await Promise.all([getLang(), getCurrentUser()]);
  return (
    <html lang={HTML_LANG[lang]} data-elang={lang} className={`${serif.variable} ${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <body>
        <Script id="theme" strategy="beforeInteractive">{themeScript}</Script>
        {/* The dawn backdrop: decorative, fixed, and outside every glass panel. */}
        <div className="dawn" aria-hidden="true"><i /><i /><i /><i /></div>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 btn">
          {t('skipToContent', lang)}
        </a>
        <SiteHeader lang={lang} user={user ? { id: user.id, name: user.name, email: user.email, role: user.role } : null} />
        <DraftJanitor userId={user?.id ?? null} />
        <main id="main" className="min-h-[60vh]">{children}</main>
        <SiteFooter lang={lang} signedIn={!!user} />
        <PageViewBeacon />
      </body>
    </html>
  );
}
