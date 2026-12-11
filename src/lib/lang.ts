import 'server-only';
import { cookies, headers } from 'next/headers';
import { lang as rootLang } from 'next/root-params';
import { LANG_COOKIE, LANG_COOKIE_OPTIONS, isLang, langFrom, langToRestore, type Lang } from './i18n';
import { LANG_HEADER } from './lang-url';

/**
 * The reader's language. In a page, layout or metadata it is the [lang] route param (every page
 * lives under src/app/[lang]/), read through next/root-params so a cached public page never
 * touches the request. The proxy chose that param: on a public page from the URL (/es/...,
 * /pt/..., bare = English), on a private page from the saved choice or the browser's preference.
 *
 * Server actions and route handlers have no root params (Next throws): there the proxy's
 * LANG_HEADER decides on a public page, else their saved choice, else the browser, else English.
 */
export async function getLang(): Promise<Lang> {
  const fromRoute = await routeLang();
  if (fromRoute) return fromRoute;
  const h = await headers();
  const fromUrl = h.get(LANG_HEADER);
  if (isLang(fromUrl)) return fromUrl;
  return langFrom((await cookies()).get(LANG_COOKIE)?.value, h.get('accept-language'));
}

/** After sign-in: a browser with no language cookie gets the language saved on the account. */
export async function restoreSavedLang(saved: Lang) {
  const jar = await cookies();
  const lang = langToRestore(jar.get(LANG_COOKIE)?.value, saved);
  if (lang) jar.set(LANG_COOKIE, lang, LANG_COOKIE_OPTIONS);
}

/** The [lang] root param, or null outside a page render (server actions, route handlers). */
async function routeLang(): Promise<Lang | null> {
  let pending: Promise<string | undefined>;
  try {
    pending = rootLang();
  } catch {
    return null;
  }
  const value = await pending;
  return isLang(value) ? value : null;
}
