import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { safeNext } from '@/lib/access';
import { getCurrentUser } from '@/lib/session';
import { SignInForm } from '@/components/forms';
import { getLang } from '@/lib/lang';
import { pick } from '@/lib/i18n';
import { AuthShell } from '@/components/auth-shell';
import { GoogleChoice, GoogleNotice } from '@/components/google-button';
import { googleEnabled, isGoogleError } from '@/lib/google';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return {
    title: pick({ en: 'Sign in', es: 'Entrar', pt: 'Entrar' }, lang), robots: { index: false },
  };
}

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string; google?: string }> }) {
  const params = await searchParams;
  const next = safeNext(params.next);
  const notice = isGoogleError(params.google) ? params.google : null;
  if (await getCurrentUser()) redirect(next);
  const lang = await getLang();
  return (
    <AuthShell
      title={pick({ en: 'Welcome back.', es: 'Qué bueno verte de nuevo.', pt: 'Que bom ver você de novo.' }, lang)}
      intro={pick({ en: 'Pick up where you left off: your place in the course, your notes, and your group.', es: 'Sigue donde te quedaste: tu lugar en el curso, tus notas y tu grupo.', pt: 'Continue de onde parou: seu lugar no curso, suas notas e seu grupo.' }, lang)}
    >
      {notice && <div className="mt-8 lg:mt-0"><GoogleNotice code={notice} lang={lang} /></div>}
      {googleEnabled() && <GoogleChoice next={next} lang={lang} />}
      <div className={notice || googleEnabled() ? '[&>form]:!mt-0' : undefined}>
        <SignInForm next={next} lang={lang} />
      </div>
    </AuthShell>
  );
}
