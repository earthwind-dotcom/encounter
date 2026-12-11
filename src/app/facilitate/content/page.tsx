import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AlertTriangle, Check, CircleDashed, Clock, Languages, MessageSquareText, ShieldCheck, Minus, type LucideIcon } from 'lucide-react';
import { requireUser } from '@/lib/session';
import { getDb } from '@/lib/db';
import { getLang } from '@/lib/lang';
import { pick, t, type Lang } from '@/lib/i18n';
import { lhref } from '@/lib/lang-url';
import { PageHeader } from '@/components/ui';
import { openSuggestionsByPage } from '@/lib/suggestions';
import { buildDesk, deskCounts, DESK_KINDS, DESK_NEEDS, filterDesk, isDeskKind, isDeskNeed, withSuggestions, type CellState, type DeskKind, type DeskNeed, type DeskRow } from '@/lib/content-desk';
import { DESK, DESK_CELL, DESK_KIND, DESK_NEED, LANG_NAME } from '@/lib/desk-copy';

/**
 * The content desk (F243): every content item with its translations (F240 staleness), review
 * ledger (F237), English word count and open suggestions (#88), filterable to "what needs me".
 * Admins only: facilitators and members get a 404, the same as a page that doesn't exist.
 */
export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(DESK.title, await getLang()), robots: { index: false } };
}

const LANGS: Lang[] = ['en', 'es', 'pt'];
const NEED_ICON: Record<DeskNeed, LucideIcon> = { missing: Languages, stale: Clock, unreviewed: ShieldCheck, suggested: MessageSquareText };

function cellLook(state: CellState, l: Lang): { key: keyof typeof DESK_CELL; cls: string; Icon: LucideIcon } {
  if (l === 'en') return { key: 'source', cls: 'pill-ok', Icon: Check };
  if (state === 'present') return { key: 'present', cls: 'pill-ok', Icon: Check };
  if (state === 'stale' || state === 'unstamped') return { key: state, cls: 'pill-warn', Icon: Clock };
  // Spanish is required everywhere; Portuguese only where a translator has started.
  return l === 'es' ? { key: 'missing', cls: 'pill-danger', Icon: AlertTriangle } : { key: 'none', cls: 'desk-none', Icon: Minus };
}

function Cell({ row, l, lang, showLang }: { row: DeskRow; l: Lang; lang: Lang; showLang?: boolean }) {
  const { key, cls, Icon } = cellLook(row.langs[l], l);
  return (
    <span className={`pill whitespace-nowrap ${cls}`} data-lang={l} data-state={l === 'en' ? 'source' : row.langs[l]}>
      <Icon size={11} aria-hidden="true" />
      {showLang && <span aria-hidden="true" className="font-semibold uppercase">{l}</span>}
      <span className="sr-only">{pick(LANG_NAME[l], lang)}: </span>
      {pick(DESK_CELL[key], lang)}
    </span>
  );
}

function ReviewState({ row, lang }: { row: DeskRow; lang: Lang }) {
  if (!row.reviews.length) {
    return (
      <span className="pill whitespace-nowrap desk-none" data-review="none">
        <CircleDashed size={11} aria-hidden="true" /> {pick(DESK.unreviewed, lang)}
      </span>
    );
  }
  const r = row.reviews[0];
  return (
    <span className="pill pill-ok whitespace-nowrap" data-review="yes" title={`${r.who} · ${r.role}`}>
      <ShieldCheck size={11} aria-hidden="true" /> {pick(DESK.reviewedBy, lang)} {r.date}
    </span>
  );
}

export default async function ContentDesk({ searchParams }: { searchParams: Promise<{ need?: string; kind?: string }> }) {
  const me = await requireUser('/facilitate/content');
  if (me.role !== 'admin') notFound();
  const lang = await getLang();
  const c = (k: keyof typeof DESK) => pick(DESK[k], lang);
  const sp = await searchParams;
  const need = isDeskNeed(sp.need) ? sp.need : undefined;
  const kind = isDeskKind(sp.kind) ? sp.kind : undefined;

  const open = await openSuggestionsByPage(await getDb(), me);
  if (!open) notFound();
  const all = withSuggestions(buildDesk(process.cwd()), open);
  const counts = deskCounts(all);
  const rows = filterDesk(all, need, kind);
  const nf = new Intl.NumberFormat({ en: 'en-US', es: 'es-MX', pt: 'pt-BR' }[lang]);

  const href = (n?: DeskNeed, k?: DeskKind) => {
    const q = new URLSearchParams();
    if (n) q.set('need', n);
    if (k) q.set('kind', k);
    const s = q.toString();
    return lhref(lang, `/facilitate/content${s ? `?${s}` : ''}`);
  };
  const kindCount = (k: DeskKind) => filterDesk(all, need, k).length;

  return (
    <div className="shell">
      <PageHeader crumb={{ href: lhref(lang, '/facilitate'), label: t('desk', lang) }} kicker={c('kicker')} title={c('title')} dek={c('dek')} />

      <section aria-labelledby="desk-needs" className="mt-10">
        <h2 id="desk-needs" className="kicker">{c('needsHeading')}</h2>
        <ul className="mt-4 grid list-none grid-cols-2 gap-3 p-0 lg:grid-cols-4">
          {DESK_NEEDS.map((n) => {
            const on = need === n;
            const Icon = NEED_ICON[n];
            return (
              <li key={n}>
                <Link
                  href={on ? href(undefined, kind) : href(n, kind)}
                  aria-current={on ? 'page' : undefined}
                  className={`desk-need paper lift flex h-full min-h-11 flex-col gap-3 p-4 sm:p-5 ${on ? 'is-on' : ''}`}
                  data-need={n}
                >
                  <span className="flex items-center justify-between gap-2">
                    <Icon size={18} aria-hidden="true" className="text-[var(--accent)]" />
                    <span className="sans text-heading font-semibold leading-none tracking-[-.02em] text-[var(--ink)]" data-count>{nf.format(counts[n])}</span>
                  </span>
                  <span className="sans block text-small font-medium text-[var(--ink)]">{pick(DESK_NEED[n].label, lang)}</span>
                  <span className="sans hidden text-micro text-[var(--ink-soft)] sm:block">{pick(DESK_NEED[n].hint, lang)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <nav aria-label={c('kinds')} className="no-print mt-6 -mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <ul className="flex w-max list-none gap-2 p-0 sm:w-auto sm:flex-wrap">
          {[undefined, ...DESK_KINDS].map((k) => {
            const on = kind === k;
            const n = k ? kindCount(k) : filterDesk(all, need).length;
            if (k && n === 0 && !on) return null;
            return (
              <li key={k ?? 'all'}>
                <Link
                  href={href(need, k)}
                  aria-current={on ? 'page' : undefined}
                  className={`sans inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-small font-medium transition-colors ${
                    on ? 'border-transparent bg-[var(--ink)] text-[var(--paper)]' : 'border-[var(--glass-border)] bg-[var(--glass)] text-[var(--ink-soft)] hover:text-[var(--ink)]'
                  }`}
                >
                  {k ? pick(DESK_KIND[k], lang) : c('allKinds')}
                  <span className={`text-micro ${on ? 'opacity-70' : 'text-[var(--faint)]'}`}>{n}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <p className="sans mt-5 text-small text-[var(--ink-soft)]" aria-live="polite" data-showing>
        {c('showing')} <strong className="text-[var(--ink)]">{nf.format(rows.length)}</strong> {c('of')} {nf.format(counts.all)}
        {need && <> · {pick(DESK_NEED[need].label, lang)}</>}
      </p>

      {rows.length === 0 ? (
        <p className="paper mt-4 flex flex-col items-center gap-3 p-12 text-center text-[var(--ink-soft)]">
          <Check size={22} aria-hidden="true" className="text-[var(--ok)]" />
          {c('none')}
        </p>
      ) : (
        <>
          {/* Phone and tablet: one card per item. */}
          <ul className="mt-4 grid list-none gap-3 p-0 md:hidden" data-desk-cards>
            {rows.map((r) => (
              <li key={r.file} className="paper p-4" data-row={r.file}>
                <p className="kicker">{pick(DESK_KIND[r.kind], lang)}</p>
                <Link href={lhref(lang, r.href)} className="flex min-h-11 items-center font-medium leading-snug text-[var(--ink)]">{r.title}</Link>
                <p className="mono mt-1 break-all text-micro text-[var(--faint)]">{r.file}</p>
                <div className="sans mt-3 flex flex-wrap gap-1.5">
                  {LANGS.map((l) => <Cell key={l} row={r} l={l} lang={lang} showLang />)}
                </div>
                <div className="sans mt-2 flex flex-wrap items-center gap-1.5">
                  <ReviewState row={r} lang={lang} />
                  <span className="pill whitespace-nowrap desk-none">{nf.format(r.words)} {c('words').toLowerCase()}</span>
                  {r.suggestions > 0 && (
                    <Link href={lhref(lang, '/facilitate/suggestions?status=new')} className="inline-flex min-h-11 items-center">
                      <span className="pill pill-accent whitespace-nowrap"><MessageSquareText size={11} aria-hidden="true" /> {c('suggestions')}: {r.suggestions}</span>
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {/* Desktop: a table that scrolls inside its own frame if it ever has to. */}
          <div className="paper desk-table mt-4 hidden overflow-x-auto p-0 md:block" data-desk-table>
            <table className="sans w-full border-collapse text-small">
              <caption className="sr-only">{c('title')}</caption>
              <thead>
                <tr>
                  <th scope="col">{c('item')}</th>
                  {LANGS.map((l) => <th key={l} scope="col"><abbr title={pick(LANG_NAME[l], lang)} className="no-underline">{l.toUpperCase()}</abbr></th>)}
                  <th scope="col">{c('review')}</th>
                  <th scope="col" className="text-right">{c('words')}</th>
                  <th scope="col" className="text-right">{c('suggestions')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.file} data-row={r.file}>
                    <th scope="row" className="min-w-0">
                      <span className="kicker block">{pick(DESK_KIND[r.kind], lang)}</span>
                      <Link href={lhref(lang, r.href)} className="flex min-h-11 items-center font-medium leading-snug text-[var(--ink)]">{r.title}</Link>
                      <span className="mono mt-0.5 block text-micro font-normal text-[var(--faint)]">{r.file}</span>
                    </th>
                    {LANGS.map((l) => <td key={l}><Cell row={r} l={l} lang={lang} /></td>)}
                    <td><ReviewState row={r} lang={lang} /></td>
                    <td className="text-right tabular-nums">{nf.format(r.words)}</td>
                    <td className="text-right tabular-nums">
                      {r.suggestions > 0 ? (
                        <Link href={lhref(lang, '/facilitate/suggestions?status=new')} className="-my-2.5 inline-flex min-h-11 min-w-11 items-center justify-end" aria-label={`${c('suggestions')}: ${r.suggestions}. ${c('openSuggestions')}`}>
                          <span className="pill pill-accent">{r.suggestions}</span>
                        </Link>
                      ) : (
                        <span className="text-[var(--faint)]">0</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <div className="well p-5">
          <p className="sans text-small font-medium text-[var(--ink)]">{c('howTo')}</p>
          <p className="sans mt-2 text-small leading-relaxed text-[var(--ink-soft)]">{c('howToBody')}</p>
        </div>
        <div className="well p-5">
          <p className="sans text-small leading-relaxed text-[var(--ink-soft)]">{c('ptNote')}</p>
          <p className="sans mt-2 text-small leading-relaxed text-[var(--ink-soft)]">{c('datesNote')}</p>
        </div>
      </div>
    </div>
  );
}
