import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowRight, ShieldAlert, ShieldCheck } from 'lucide-react';
import { QrCode } from '@/components/qr-code';
import { StepManager } from '@/components/second-step-forms';
import { IconTile, PageHeader } from '@/components/ui';
import { safeNext } from '@/lib/access';
import { isRecent } from '@/lib/ask-again';
import { getDb } from '@/lib/db';
import { pick, t } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { lhref } from '@/lib/lang-url';
import { base32, otpauthUri, RECENT_MINUTES_AWAY, stepHref, stepKey, STEP_SETUP_PATH } from '@/lib/second-step';
import { pendingSecret, stepStatus } from '@/lib/second-step-db';
import { requireUser } from '@/lib/session';
import { STEP } from '@/lib/step-copy';

/** Setting up the second sign-in step, and changing it (src/lib/second-step.ts). Admins only; a 404 for anyone else. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(STEP.name, await getLang()), robots: { index: false } };
}

export default async function SecondStepSetup({ searchParams }: { searchParams: Promise<{ recovered?: string; next?: string }> }) {
  const user = await requireUser(STEP_SETUP_PATH);
  if (user.step === 'enter') redirect(stepHref('enter', STEP_SETUP_PATH));
  if (user.role !== 'admin' && !user.step) notFound();
  const lang = await getLang();
  const c = (k: keyof typeof STEP) => pick(STEP[k], lang);
  const db = await getDb();
  const params = await searchParams;
  const available = stepKey() !== null;
  const { on, since, codesLeft } = await stepStatus(db, user.id);
  // Shown only to someone who has just said who they are, and only until its 15 minutes are up.
  const secret = (await isRecent(RECENT_MINUTES_AWAY)) ? await pendingSecret(db, user.id) : null;

  return (
    <div className="shell max-w-3xl pb-10">
      <PageHeader crumb={{ href: lhref(lang, '/account'), label: t('accountSettings', lang) }} kicker={t('account', lang)} title={c('name')} dek={c('dek')} />
      {params.recovered && on && (
        <div className="well mt-8 p-5">
          <p className="text-ui leading-relaxed" role="status">{c('recovered')}</p>
          <Link href={lhref(lang, safeNext(params.next, '/facilitate'))} className="sans mt-2 inline-flex min-h-11 items-center gap-1.5 text-small font-medium">{c('go')} <ArrowRight size={14} aria-hidden="true" /></Link>
        </div>
      )}
      <section className="paper rise rise-1 mt-8 !rounded-surface p-6 sm:p-9" data-second-step={on ? 'on' : 'off'}>
        <div className="mb-7 flex items-start gap-4">
          <IconTile>{on ? <ShieldCheck size={19} /> : <ShieldAlert size={19} />}</IconTile>
          <div className="min-w-0">
            {on ? (
              <>
                <p className="text-title font-medium leading-snug">{c('isOn')}</p>
                <p className="sans mt-1 text-small text-[var(--ink-soft)]">
                  {c('since')} {new Date(since!).toLocaleDateString({ en: 'en-US', es: 'es-MX', pt: 'pt-BR' }[lang], { dateStyle: 'medium', timeZone: process.env.GROUP_TZ || 'America/Denver' })} · <span className={codesLeft < 3 ? 'text-[var(--danger)]' : ''} data-codes-left={codesLeft}>{c('left').replace('{n}', String(codesLeft))}</span>
                </p>
              </>
            ) : available ? (
              <div className="space-y-2 text-ui leading-relaxed">
                {user.step === 'setup' && <p className="font-medium">{c('required')}</p>}
                <p>{c('need')}</p>
                <p className="sans text-small text-[var(--ink-soft)]">{c('effects')}</p>
              </div>
            ) : (
              <p className="text-ui leading-relaxed" role="status">{c('unavailable')}</p>
            )}
          </div>
        </div>
        {(available || on) && (
          <StepManager lang={lang} on={on} canScan={available} secret={secret ? base32(secret).match(/.{4}/g)!.join(' ') : null}>
            {secret && <QrCode value={otpauthUri(secret, user.email)} label={c('qr')} className="w-52 max-w-full rounded-control" />}
          </StepManager>
        )}
      </section>
    </div>
  );
}
