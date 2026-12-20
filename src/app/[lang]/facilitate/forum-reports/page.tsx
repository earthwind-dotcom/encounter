import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Flag, HeartHandshake } from 'lucide-react';
import { IconTile, PageHeader } from '@/components/ui';
import { HandleForm, ModerateForm } from '@/components/forum/forms';
import { AboutItem, Gone, PlainText } from '@/components/forum/parts';
import { getDb } from '@/lib/db';
import { openReports, reportQueue, type ContextPost } from '@/lib/forum';
import { FORUM, REASONS, ago, fill } from '@/lib/forum-copy';
import { excerpt } from '@/lib/forum-text';
import { getLang } from '@/lib/lang';
import { lhref } from '@/lib/lang-url';
import { pick, t } from '@/lib/i18n';
import { SAFEGUARDING_PATH } from '@/lib/safeguarding';
import { requireUser } from '@/lib/session';

/**
 * The forum reports: what someone in a group asked an admin to look at, with the words around it.
 * Admins only. Everyone else, group leaders included, gets a 404.
 */
export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(FORUM.qTitle, await getLang()), robots: { index: false, follow: false } };
}

export default async function ForumReports({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const me = await requireUser('/facilitate/forum-reports');
  if (me.role !== 'admin') notFound();
  const lang = await getLang();
  const c = (k: keyof typeof FORUM) => pick(FORUM[k], lang);
  const show = (await searchParams).show === 'handled' ? 'handled' : 'open';
  const db = await getDb();
  const [items, waiting] = await Promise.all([reportQueue(db, me, show), openReports(db, me)]);
  if (!items) notFound();
  const tab = (id: 'open' | 'handled', label: string, n?: number) => {
    const on = show === id;
    return (
      <Link href={lhref(lang, id === 'open' ? '/facilitate/forum-reports' : '/facilitate/forum-reports?show=handled')} aria-current={on ? 'page' : undefined} className={`sans inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-small font-medium transition-colors ${on ? 'border-transparent bg-[var(--ink)] text-[var(--paper)] hover:text-[var(--paper)]' : 'border-[var(--glass-border)] bg-[var(--glass)] text-[var(--ink-soft)] hover:text-[var(--ink)]'}`}>
        {label}{n !== undefined && <span className={`text-micro ${on ? 'opacity-80' : 'text-[var(--faint)]'}`}>{n}</span>}
      </Link>
    );
  };
  const around = (p: ContextPost) => (
    <li key={p.id} className="border-l-2 border-[var(--rule-strong)] py-1 pl-3.5 text-small leading-relaxed text-[var(--ink-soft)] [overflow-wrap:anywhere]">
      <span className="sans font-medium text-[var(--ink)]">{p.author}</span> <span className="sans text-micro text-[var(--faint)]">{ago(p.created_at, lang)}{p.hidden && ` · ${c('qIsHidden')}`}</span>
      <span className="block">{excerpt(p.body, 260)}</span>
    </li>
  );
  return (
    <div className="shell pb-16">
      <PageHeader crumb={{ href: lhref(lang, '/facilitate'), label: t('desk', lang) }} kicker={c('qKicker')} title={c('qTitle')} dek={c('qDek')}>
        <p className="sans m-0 mt-3"><Link href={lhref(lang, SAFEGUARDING_PATH)} className="inline-flex min-h-11 items-center gap-2 text-small font-medium"><HeartHandshake size={16} aria-hidden="true" /> {c('qSteps')}</Link></p>
      </PageHeader>
      <nav aria-label={c('qTitle')} className="mt-7 flex flex-wrap gap-2">{tab('open', c('qOpen'), waiting)}{tab('handled', c('qHandled'))}</nav>

      <ul className="m-0 mt-6 list-none space-y-5 p-0" data-forum-queue>
        {items.length === 0 && <li className="paper flex flex-col items-center gap-3 p-12 text-center text-[var(--ink-soft)]"><IconTile><Flag size={19} aria-hidden="true" /></IconTile>{show === 'open' ? c('qNoneOpen') : c('qNoneHandled')}</li>}
        {items.map((q) => {
          const first = q.reports[0];
          const harm = q.reports.some((r) => r.reason === 'harm');
          const p = q.post;
          return (
            <li key={q.key} className="paper relative overflow-hidden p-5 sm:p-7" data-report={first.id}>
              {show === 'open' && <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${harm ? 'bg-[var(--danger)]' : 'bg-gradient-to-b from-[var(--accent)] to-[var(--gold)]'}`} />}
              <div className="grid gap-7 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                <div className="min-w-0">
                  {p && <p className="kicker m-0 mb-1.5 [overflow-wrap:anywhere]">{q.group}</p>}
                  <h2 className="m-0 text-title font-medium leading-snug [overflow-wrap:anywhere]">{p ? (p.thread_title ?? c('deletedTitle')) : q.group}</h2>
                  {p?.item_key && <AboutItem itemKey={p.item_key} lang={lang} />}
                  {!p ? (
                    <div className="mt-4"><Gone>{c('qPostGone')}</Gone></div>
                  ) : (
                    <>
                      {q.before.length > 0 && <><p className="sr-only">{c('qContext')}</p><ul className="m-0 mt-4 list-none space-y-2 p-0">{q.before.map(around)}</ul></>}
                      <div className="well mt-4 !border-[var(--rule-strong)] p-4 sm:p-5" data-reported-post>
                        <p className="sans m-0 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-small text-[var(--faint)]">
                          <span className="text-ui font-semibold text-[var(--ink)] [overflow-wrap:anywhere]">{p.author}</span> {ago(p.created_at, lang)}
                          {p.edited_at && <span className={new Date(p.edited_at) > new Date(first.created_at) ? 'pill pill-warn' : ''}>{new Date(p.edited_at) > new Date(first.created_at) ? c('qEditedSince') : c('edited')}</span>}
                          {p.hidden && <span className="pill pill-warn">{c('qIsHidden')}</span>}
                        </p>
                        <PlainText body={p.body} lang={lang} className="mt-2 leading-relaxed" />
                      </div>
                      {q.after.length > 0 && <ul className="m-0 mt-3 list-none space-y-2 p-0">{q.after.map(around)}</ul>}
                      <Link href={lhref(lang, `/groups/${q.group_id}/${p.thread_id}#post-${p.id}`)} className="sans mt-3 inline-flex min-h-11 items-center gap-1.5 text-small font-medium">{c('qOpenThread')} <ArrowRight size={14} aria-hidden="true" /></Link>
                    </>
                  )}
                </div>
                <div className="sans min-w-0 lg:border-l lg:border-[var(--rule)] lg:pl-7">
                  <ul className="m-0 list-none space-y-4 p-0">
                    {q.reports.map((r) => (
                      <li key={r.id}>
                        <p className={`m-0 text-ui font-semibold leading-snug ${r.reason === 'harm' ? 'text-[var(--danger)]' : ''}`}>{pick(REASONS[r.reason], lang)}</p>
                        <p className="m-0 mt-0.5 text-small text-[var(--ink-soft)] [overflow-wrap:anywhere]">{c('qReportedBy')} {r.reporter}, {ago(r.created_at, lang)}</p>
                        {r.note && <p className="m-0 mt-2 whitespace-pre-wrap border-l-2 border-[var(--accent)] pl-3 text-ui leading-relaxed [overflow-wrap:anywhere]">{r.note}</p>}
                        {r.handled_at && <p className="m-0 mt-1.5 text-small text-[var(--ok)]">{fill(c('qHandledBy'), { name: r.handler ?? c('someone'), when: ago(r.handled_at, lang) })}</p>}
                      </li>
                    ))}
                  </ul>
                  {q.history.length > 0 && (
                    <div className="mt-5">
                      <h3 className="m-0 text-micro font-semibold text-[var(--ink-soft)]">{c('qHistory')}</h3>
                      <ul className="m-0 mt-1 list-none space-y-1.5 p-0 text-small leading-relaxed text-[var(--ink-soft)] [overflow-wrap:anywhere]">
                        {q.history.map((h, i) => <li key={i}>{fill(c(h.action === 'hide' ? 'qDidHide' : 'qDidRestore'), { name: h.admin ?? c('someone'), when: ago(h.created_at, lang) })}: {h.reason}</li>)}
                      </ul>
                    </div>
                  )}
                  <div className="mt-6 grid gap-4 border-t border-[var(--rule)] pt-5">
                    {p && <ModerateForm key={String(p.hidden)} lang={lang} post={p.id} hidden={p.hidden} />}
                    {show === 'open' && <HandleForm lang={lang} report={first.id} />}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
