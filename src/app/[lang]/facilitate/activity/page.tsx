import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Lock, ScrollText } from 'lucide-react';
import { IconTile, PageHeader } from '@/components/ui';
import { ACTIVITY_KINDS, isActivityKind, listActivity, noteOpened, type ActivityKind } from '@/lib/activity';
import { ACTIVITY_COPY, ACTIVITY_KIND_LABEL, ACTIVITY_LABEL } from '@/lib/activity-copy';
import { getDb } from '@/lib/db';
import { pick, t } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { lhref } from '@/lib/lang-url';
import { cleanCursor } from '@/lib/repo';
import { requireUser } from '@/lib/session';

/**
 * The record of sign-ins and of what admins did (src/lib/activity.ts). Admins only; anyone else gets a 404, the same
 * as a page that doesn't exist. There is nothing to press: the site has no way to change a row.
 */
export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(ACTIVITY_COPY.title, await getLang()), robots: { index: false } };
}

const PAGE = '/facilitate/activity';

export default async function ActivityRecord({ searchParams }: { searchParams: Promise<{ show?: string; before?: string }> }) {
  const me = await requireUser(PAGE);
  if (me.role !== 'admin') notFound();
  const lang = await getLang();
  const c = (k: keyof typeof ACTIVITY_COPY) => pick(ACTIVITY_COPY[k], lang);
  const params = await searchParams;
  const kind = isActivityKind(params.show) ? params.show : undefined;
  const before = cleanCursor(params.before);
  const db = await getDb();
  await noteOpened(db, 'activity_opened', me.id); // first, so this visit is on the page too
  const { rows, next } = await listActivity(db, { kind, before: before === null ? undefined : Math.min(before, 2_147_483_647) });

  const href = (show?: ActivityKind, at?: number) => {
    const q = new URLSearchParams({ ...(show ? { show } : {}), ...(at ? { before: String(at) } : {}) }).toString();
    return lhref(lang, q ? `${PAGE}?${q}` : PAGE);
  };
  const when = (d: Date) => new Date(d).toLocaleString({ en: 'en-US', es: 'es-MX', pt: 'pt-BR' }[lang], { dateStyle: 'medium', timeStyle: 'short', timeZone: process.env.GROUP_TZ || 'America/Denver' });
  const person = (id: number, name: string | null) =>
    name === null ? (
      <span>{c('account')} {id} ({c('deleted')})</span>
    ) : (
      <span><span className="font-medium text-[var(--ink)]">{name}</span> · {c('account').toLowerCase()} {id}</span>
    );

  return (
    <div className="shell">
      <PageHeader crumb={{ href: lhref(lang, '/facilitate'), label: t('desk', lang) }} kicker={c('kicker')} title={c('title')} dek={c('dek')}>
        <p className="sans mt-5 flex max-w-[60ch] items-start gap-2 text-small text-[var(--ink-soft)]">
          <Lock size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--accent)]" />
          <span>{c('privacy')}</span>
        </p>
      </PageHeader>

      <nav aria-label={c('show')} className="no-print mt-8 flex flex-wrap gap-2">
        {[undefined, ...(Object.keys(ACTIVITY_KINDS) as ActivityKind[])].map((k) => (
          <Link
            key={k ?? 'all'}
            href={href(k)}
            aria-current={kind === k ? 'page' : undefined}
            className={`sans inline-flex min-h-11 items-center rounded-full border px-4 text-small font-medium transition-colors ${
              kind === k ? 'border-transparent bg-[var(--ink)] text-[var(--paper)]' : 'border-[var(--glass-border)] bg-[var(--glass)] text-[var(--ink-soft)] hover:text-[var(--ink)]'
            }`}
          >
            {k ? pick(ACTIVITY_KIND_LABEL[k], lang) : c('all')}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <div className="paper mt-6 flex flex-col items-center gap-3 p-12 text-center text-[var(--ink-soft)]">
          <IconTile><ScrollText size={19} /></IconTile>
          {c('none')}
        </div>
      ) : (
        <ul className="paper ruled m-0 mt-6 list-none px-5 py-2 sm:px-7" data-activity>
          {rows.map((r) => {
            // Someone else, or nobody, on the other end. Their own account isn't said twice.
            const whom = r.subject_id !== null && r.subject_id !== r.actor_id;
            return (
              <li key={r.id} className="flex flex-wrap items-baseline gap-x-6 gap-y-1 py-3" data-event={r.event}>
                <div className="min-w-0 flex-1 basis-60">
                  <p className={`text-ui font-medium leading-snug ${r.event === 'sign_in_refused' || r.event === 'second_step_refused' ? 'text-[var(--danger)]' : ''}`}>{pick(ACTIVITY_LABEL[r.event], lang) || r.event}</p>
                  <p className="sans mt-0.5 flex flex-wrap items-center gap-x-2 break-words text-small text-[var(--ink-soft)]">
                    {r.actor_id !== null && person(r.actor_id, r.actor)}
                    {r.actor_id !== null && whom && <ArrowRight size={13} aria-hidden="true" />}
                    {whom && person(r.subject_id!, r.subject)}
                    {r.actor_id === null && r.subject_id === null && c('nobody')}
                  </p>
                </div>
                <time className="sans text-small text-[var(--ink-soft)]" dateTime={new Date(r.created_at).toISOString()}>{when(r.created_at)}</time>
              </li>
            );
          })}
        </ul>
      )}

      {(next || before) && (
        <p className="sans mt-4 flex flex-wrap gap-x-5 gap-y-2 text-small">
          {before && <Link href={href(kind)} className="inline-flex min-h-11 items-center font-medium">{c('newest')}</Link>}
          {next && <Link href={href(kind, next)} className="inline-flex min-h-11 items-center font-medium" data-activity-older>{c('older')} →</Link>}
        </p>
      )}
    </div>
  );
}
