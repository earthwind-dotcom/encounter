import type { Metadata } from 'next';
import { headers } from 'next/headers';
import './fonts.css';
import './globals.css';
import './a11y.css';
import { HTML_LANG, pick } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { getCurrentUser } from '@/lib/session';
import { MISSING_HEADER } from '@/lib/not-found-route';
import { SiteBody } from '@/components/site-body';
import { JoinNotFoundPanel } from '@/components/join-not-found';
import { NotFoundPanel } from '@/components/not-found-panel';

/**
 * The server-rendered 404 for a path no route matches (F205). Every page lives under
 * src/app/[lang]/, so there is no layout above an unmatched path: this file draws the whole
 * document, with the same header, footer and theme as the layout. The proxy sends known-missing
 * content slugs and join codes here too (src/lib/not-found-route.ts), with the page's language in
 * LANG_HEADER and which message to show in MISSING_HEADER. Next adds the noindex itself.
 */
export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return { title: `${pick({ en: 'Not found', es: 'No encontrado', pt: 'Não encontrado' }, lang)} · Encounter` };
}

const themeScript = `try{var t=localStorage.getItem('enc-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;

export default async function GlobalNotFound() {
  const [lang, user, h] = await Promise.all([getLang(), getCurrentUser(), headers()]);
  return (
    <html lang={HTML_LANG[lang]} data-elang={lang} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <SiteBody lang={lang} user={user}>
          {h.get(MISSING_HEADER) === 'join' ? <JoinNotFoundPanel lang={lang} /> : <NotFoundPanel lang={lang} />}
        </SiteBody>
      </body>
    </html>
  );
}
