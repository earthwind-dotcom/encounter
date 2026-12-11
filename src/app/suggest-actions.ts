'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { getDb } from '@/lib/db';
import { throttle } from '@/lib/auth';
import { clientIpFrom } from '@/lib/client-ip';
import { getCurrentUser } from '@/lib/session';
import { getLang } from '@/lib/lang';
import { pick } from '@/lib/i18n';
import { SUGGEST } from '@/lib/suggest-copy';
import { noteSuggestion, reviewSuggestion, submitSuggestion } from '@/lib/suggestions';

/**
 * "Suggest an edit" (F243). Signed-in members only, throttled like Talk (five a quarter hour from
 * one address), stored for admins to read. Nothing is emailed or sent anywhere.
 */
export type SuggestState = { ok?: boolean; error?: string } | undefined;

const str = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v : '');

export async function suggestEditAction(_: SuggestState, form: FormData): Promise<SuggestState> {
  const lang = await getLang();
  const user = await getCurrentUser();
  if (!user) return { error: pick(SUGGEST.errSignin, lang) };
  const ip = clientIpFrom(await headers());
  if (throttle.isBlocked(ip, 'suggest')) return { error: pick(SUGGEST.errBusy, lang) };
  throttle.fail(ip, 'suggest'); // every suggestion counts toward the limit
  const r = await submitSuggestion(await getDb(), user, {
    page: str(form.get('page')),
    wrong: str(form.get('wrong')),
    suggested: str(form.get('suggested')),
    source: str(form.get('source')),
    lang,
  });
  if (r.ok) {
    revalidatePath('/facilitate/suggestions');
    return { ok: true };
  }
  const message = { signin: SUGGEST.errSignin, page: SUGGEST.errPage, wrong: SUGGEST.errWrong, suggested: SUGGEST.errLong, source: SUGGEST.errLong }[r.error];
  return { error: pick(message, lang) };
}

/** Accept, decline, reopen or just save the note. Admins only (checked in src/lib/suggestions.ts). */
export async function reviewSuggestionAction(form: FormData) {
  const user = await getCurrentUser();
  const id = Number(str(form.get('id')));
  const intent = str(form.get('intent'));
  const note = str(form.get('note'));
  const db = await getDb();
  const done = intent === 'note' ? await noteSuggestion(db, user, id, note) : await reviewSuggestion(db, user, id, intent, note);
  if (done) revalidatePath('/facilitate/suggestions');
}
