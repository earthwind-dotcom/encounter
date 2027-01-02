import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { signOut } from '@/app/actions';
import { AuthShell } from '@/components/auth-shell';
import { GoogleButton } from '@/components/google-button';
import { ConfirmForm } from '@/components/second-step-forms';
import { safeNext } from '@/lib/access';
import { isRecent } from '@/lib/ask-again';
import { signInMethods } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { googleEnabled } from '@/lib/google';
import { pick, t } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { lhref } from '@/lib/lang-url';
import { stepHref, STEP_SETUP_PATH } from '@/lib/second-step';
import { stepStatus } from '@/lib/second-step-db';
import { requireUser } from '@/lib/session';
import { STEP } from '@/lib/step-copy';

/**
 * Asked in two places: of an admin who has just signed in, with a password or with Google, and of anyone about to change
 * how they sign in who last said who they are more than ten minutes ago. What it asks for is src/lib/second-step-db.ts.
 */
export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(STEP.title, await getLang()), robots: { index: false } };
}

export default async function SecondStep({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const user = await requireUser(stepHref('enter', next));
  const recent = await isRecent();
  // Required and not set up yet: on to setting it up, which also asks who they are first when it has been a while.
  if (user.step === 'setup' && recent) redirect(STEP_SETUP_PATH);
  const lang = await getLang();
  const c = (k: keyof typeof STEP) => pick(STEP[k], lang);
  const db = await getDb();

  if (!user.step && recent) {
    return (
      <AuthShell title={c('allSet')} intro={c('allSetIntro')}>
        <Link href={lhref(lang, next)} className="btn mt-8 min-h-12 w-full lg:mt-0">{c('go')}</Link>
      </AuthShell>
    );
  }
  const code = user.step === 'enter' || (user.role === 'admin' && (await stepStatus(db, user.id)).on);
  const { hasPassword, googleEmail } = await signInMethods(db, user.id);
  const google = !code && !!googleEmail && googleEnabled();
  return (
    <AuthShell title={user.step === 'enter' ? c('title') : c('again')} intro={user.step === 'enter' ? c('codeIntro') : c('againIntro')}>
      {(code || hasPassword) && <ConfirmForm next={next} ask={code ? 'code' : 'password'} lang={lang} />}
      {google && <div className={hasPassword ? 'mt-3' : 'mt-8 lg:mt-0'}><GoogleButton next={stepHref('enter', next)} lang={lang} /></div>}
      {!code && !hasPassword && !google && (
        <div className="mt-8 lg:mt-0">
          <p className="text-ui leading-relaxed">{c('noPassword')}</p>
          <Link href={lhref(lang, '/forgot')} className="btn mt-6 min-h-12 w-full">{c('getLink')}</Link>
        </div>
      )}
      <form action={signOut} data-clears-drafts className="mt-6 border-t border-[var(--rule)] pt-4">
        <button className="sans inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-small font-medium text-[var(--ink-soft)]"><LogOut size={15} aria-hidden="true" /> {t('signOut', lang)}</button>
      </form>
    </AuthShell>
  );
}
