import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Check, CircleDot, Inbox, PencilLine, RotateCcw, X } from 'lucide-react';
import { requireUser } from '@/lib/session';
import { getDb } from '@/lib/db';
import { getLang } from '@/lib/lang';
import { pick, t } from '@/lib/i18n';
import { SUGGEST, SUGGEST_KIND, SUGGEST_STATUS } from '@/lib/suggest-copy';
import { listSuggestions, MAX_NOTE, suggestionCounts, SUGGESTION_STATUS, type SuggestionStatus } from '@/lib/suggestions';
import { reviewSuggestionAction } from '@/app/suggest-actions';
import { IconTile, PageHeader, Stat } from '@/components/ui';
import { lhref } from '@/lib/lang-url';

/**
 * Suggested edits (F243): what members flagged on content pages, for admins only. Accept, decline
 * or reopen, with a private note. Accepting marks the suggestion; the content changes only in a
 * pull request. Facilitators and members get a 404, the same as a page that doesn't exist.
 */
export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(SUGGEST.title, await getLang()), robots: { index: false } };
}

export default async function Suggestions({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const me = await requireUser('/facilitate/suggestions');
  if (me.role !== 'admin') notFound();
  const lang = await getLang();
  const c = (k: keyof typeof SUGGEST) => pick(SUGGEST[k], lang);
  const asked = (await searchParams).status;
  const status = (SUGGESTION_STATUS as readonly string[]).includes(asked ?? '') ? (asked as SuggestionStatus) : undefined;
  const db = await getDb();
  const [rows, counts] = await Promise.all([listSuggestions(db, me, status), suggestionCounts(db, me)]);
  if (!rows || !counts) notFound();
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const total = counts.new + counts.accepted + counts.declined;
  const fmt = (d: Date) => new Date(d).toLocaleString({ en: 'en-US', es: 'es-MX', pt: 'pt-BR' }[lang], { dateStyle: 'medium', timeStyle: 'short' });
  const chip = (id: SuggestionStatus | undefined, label: string, n: number) => {
    const on = status === id;
    return (
      <Link
        key={id ?? 'all'}
        href={lhref(lang, id ? `/facilitate/suggestions?status=${id}` : '/facilitate/suggestions')}
        aria-current={on ? 'page' : undefined}
        className={`sans inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-small font-medium transition-colors ${
          on ? 'border-transparent bg-[var(--ink)] text-[var(--paper)]' : 'border-[var(--glass-border)] bg-[var(--glass)] text-[var(--ink-soft)] hover:text-[var(--ink)]'
        }`}
      >
        {label}
        <span className={`text-micro ${on ? 'opacity-70' : 'text-[var(--faint)]'}`}>{n}</span>
      </Link>
    );
  };

  return (
    <div className="shell">
      <PageHeader crumb={{ href: lhref(lang, '/facilitate'), label: t('desk', lang) }} kicker={c('deskKicker')} title={c('title')} dek={c('dek')} />

      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        <Stat label={cap(pick(SUGGEST_STATUS.new, lang))} value={counts.new} icon={<Inbox size={19} />} />
        <Stat label={cap(pick(SUGGEST_STATUS.accepted, lang))} value={counts.accepted} icon={<Check size={19} />} />
        <Stat label={cap(pick(SUGGEST_STATUS.declined, lang))} value={counts.declined} icon={<X size={19} />} />
      </div>

      <nav aria-label={c('title')} className="no-print mt-8 flex flex-wrap gap-2">
        {chip(undefined, c('all'), total)}
        {SUGGESTION_STATUS.map((s) => chip(s, pick(SUGGEST_STATUS[s], lang), counts[s]))}
      </nav>

      <ul className="mt-6 list-none space-y-4 p-0" data-suggestions>
        {rows.length === 0 && (
          <li className="paper flex flex-col items-center gap-3 p-12 text-center text-[var(--ink-soft)]">
            <IconTile><PencilLine size={19} /></IconTile>
            {c('none')}
          </li>
        )}
        {rows.map((s) => (
          <li key={s.id} className={`paper relative overflow-hidden p-5 sm:p-6 ${s.status === 'new' ? '' : 'opacity-90'}`} data-status={s.status}>
            {s.status === 'new' && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[var(--accent)] to-[var(--gold)]" />}
            <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
              <div className="min-w-0 flex-1">
                <p className="sans text-micro text-[var(--ink-soft)]">
                  {pick(SUGGEST_KIND[s.kind], lang)} · {c('onPage')}{' '}
                  <Link href={lhref(lang, s.page)} className="mono break-all">{s.page}</Link>
                </p>
                <p className="sans mt-1 text-small text-[var(--ink-soft)]">
                  {c('from')} <span className="font-medium text-[var(--ink)]">{s.author ?? c('deleted')}</span> · <time dateTime={new Date(s.created_at).toISOString()}>{fmt(s.created_at)}</time>
                </p>
              </div>
              <div className="sans flex flex-wrap items-center gap-1.5">
                <span className={`pill ${s.status === 'new' ? 'pill-accent' : s.status === 'accepted' ? 'pill-ok' : ''}`}><CircleDot size={11} aria-hidden="true" /> {pick(SUGGEST_STATUS[s.status], lang)}</span>
                <span className="pill uppercase">{s.lang}</span>
              </div>
            </div>
            <dl className="sans mt-4 grid gap-3 text-ui">
              <div className="well p-4">
                <dt className="text-micro font-medium text-[var(--ink-soft)]">{c('saysWrong')}</dt>
                <dd className="m-0 mt-1 whitespace-pre-line leading-relaxed">{s.wrong}</dd>
              </div>
              {s.suggested && (
                <div className="well p-4">
                  <dt className="text-micro font-medium text-[var(--ink-soft)]">{c('saysSuggested')}</dt>
                  <dd className="m-0 mt-1 whitespace-pre-line leading-relaxed">{s.suggested}</dd>
                </div>
              )}
              {s.source && (
                <div className="px-1">
                  <dt className="text-micro font-medium text-[var(--ink-soft)]">{c('saysSource')}</dt>
                  <dd className="m-0 mt-1 break-words">{s.source}</dd>
                </div>
              )}
            </dl>
            {s.reviewer && s.reviewed_at && (
              <p className="sans mt-3 text-micro text-[var(--faint)]">{c('reviewedBy')} {s.reviewer} · {fmt(s.reviewed_at)}</p>
            )}
            <form action={reviewSuggestionAction} className="mt-4">
              <input type="hidden" name="id" value={s.id} />
              <label className="field !mb-3">
                <span>{c('note')}</span>
                <textarea className="input !min-h-16" name="note" maxLength={MAX_NOTE} defaultValue={s.note} />
              </label>
              <div className="flex flex-wrap gap-2">
                {s.status !== 'accepted' && <button name="intent" value="accepted" className="btn btn-sm min-h-11"><Check size={14} aria-hidden="true" /> {c('accept')}</button>}
                {s.status !== 'declined' && <button name="intent" value="declined" className="btn btn-ghost btn-sm min-h-11"><X size={14} aria-hidden="true" /> {c('decline')}</button>}
                {s.status !== 'new' && <button name="intent" value="new" className="btn btn-ghost btn-sm min-h-11"><RotateCcw size={14} aria-hidden="true" /> {c('reopen')}</button>}
                <button name="intent" value="note" className="btn btn-ghost btn-sm min-h-11">{c('saveNote')}</button>
              </div>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
