import 'server-only';
import { cookies, headers } from 'next/headers';
import { LANG_COOKIE, LANG_COOKIE_OPTIONS, isLang, langFrom, langToRestore, type Lang } from './i18n';
import { LANG_HEADER } from './lang-url';

/**
 * The reader's language. On a public page the URL decides (/es/..., /pt/..., bare = English): the
 * proxy passes it in LANG_HEADER, and no cookie is read. Elsewhere (private pages, actions posted
 * from them): their saved choice, else the browser's preference, else English.
 */
export async function getLang(): Promise<Lang> {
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
