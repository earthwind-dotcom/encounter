import 'server-only';
import { cookies, headers } from 'next/headers';
import { LANG_COOKIE, LANG_COOKIE_OPTIONS, langFrom, langToRestore, type Lang } from './i18n';

/** The reader's language: their saved choice, else the browser's preference, else English. */
export async function getLang(): Promise<Lang> {
  return langFrom((await cookies()).get(LANG_COOKIE)?.value, (await headers()).get('accept-language'));
}

/** After sign-in: a browser with no language cookie gets the language saved on the account. */
export async function restoreSavedLang(saved: Lang) {
  const jar = await cookies();
  const lang = langToRestore(jar.get(LANG_COOKIE)?.value, saved);
  if (lang) jar.set(LANG_COOKIE, lang, LANG_COOKIE_OPTIONS);
}
