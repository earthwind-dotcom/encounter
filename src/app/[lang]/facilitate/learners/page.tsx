import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, Lock, Search } from 'lucide-react';
import { requireUser } from '@/lib/session';
import { getDb } from '@/lib/db';
import { getLang } from '@/lib/lang';
import { pick, t, type Lang } from '@/lib/i18n';
import { lhref } from '@/lib/lang-url';
import { PageHeader } from '@/components/ui';
import { cleanPeopleQuery } from '@/lib/repo';
import { cleanPage, lessonKeysFor, listLearners } from '@/lib/learner-progress';
import { courseTracks, doneIn, type Track } from '@/lib/learner-tracks';
import { LEARNERS } from '@/lib/learner-copy';

/**
 * Learner progress: every account, most recently active first, with how far each person is in
 * every course. Admins only: facilitators and members get a 404, as on the content desk.
 * Completion data only (src/lib/learner-progress.ts): never notes, notebook answers, Talk or stage.
 */
export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(LEARNERS.title, await getLang()), robots: { index: false } };
}

const LOCALE = { en: 'en-US', es: 'es-MX', pt: 'pt-BR' } as const;
const ROLE = {
  learner: { en: 'learner', es: 'participante', pt: 'participante' },
  facilitator: { en: 'facilitator', es: 'facilitador', pt: 'facilitador' },
  admin: { en: 'admin', es: 'admin', pt: 'admin' },
};

/** "today", "3 days ago": within the last month; null for older (shown as a date). */
function relativeDay(d: Date, lang: Lang, now = Date.now()): string | null {
  const days = Math.floor((now - new Date(d).getTime()) / 86_400_000);
  const rtf = new Intl.RelativeTimeFormat(LOCALE[lang], { numeric: 'auto' });
  if (days < 1) return rtf.format(0, 'day');
  if (days < 30) return rtf.format(-days, 'day');
  return null;
}

/** A compact "x/n" with a thin meter. */
function Meter({ done, total, label }: { done: number; total: number; label: string }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <span className={`learner-meter sans text-small ${done === 0 ? 'is-zero' : done === total ? 'is-full' : ''}`} data-meter={`${done}/${total}`}>
      <span aria-hidden="true">
        <span className="font-semibold">{done}</span>
        <span className="text-[var(--faint)]">/{total}</span>
      </span>
      <span className="sr-only">{`${label}: ${done} / ${total}`}</span>
      <span className="learner-meter-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
    </span>
  );
}

export default async function Learners({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const me = await requireUser('/facilitate/learners');
  if (me.role !== 'admin') notFound();
  const lang = await getLang();
  const c = (k: keyof typeof LEARNERS) => pick(LEARNERS[k], lang);
  const sp = await searchParams;
  const q = cleanPeopleQuery(sp.q);
  const page = cleanPage(sp.page);
  const db = await getDb();
  const { learners, more } = await listLearners(db, { q, page });
  const keys = await lessonKeysFor(db, learners.map((l) => l.id));
  const tracks = courseTracks(lang);

  const day = (d: Date | null) => (d ? new Date(d).toLocaleDateString(LOCALE[lang], { dateStyle: 'medium' }) : null);
  const ago = (d: Date | null) => (d ? (relativeDay(d, lang) ?? day(d)) : c('never'));
  const base = lhref(lang, '/facilitate/learners');
  const pageHref = (p: number) => {
    const s = new URLSearchParams({ ...(q ? { q } : {}), ...(p > 1 ? { page: String(p) } : {}) }).toString();
    return `${base}${s ? `?${s}` : ''}`;
  };
  const detail = (id: number) => lhref(lang, `/facilitate/learners/${id}`);
  const roleText = (r: string) => pick(ROLE[r as keyof typeof ROLE], lang) || r;
  const counts = (id: number) => tracks.map((tr: Track) => ({ tr, n: doneIn(tr, keys.get(id) ?? new Set()) }));

  return (
    <div className="shell">
      <PageHeader crumb={{ href: lhref(lang, '/facilitate'), label: t('desk', lang) }} kicker={c('kicker')} title={c('title')} dek={c('dek')}>
        <p className="sans mt-5 flex max-w-[60ch] items-start gap-2 text-small text-[var(--ink-soft)]" data-learners-privacy>
          <Lock size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--accent)]" />
          <span>{c('privacy')}</span>
        </p>
      </PageHeader>

      <form action={base} method="get" role="search" className="mt-10 flex flex-wrap items-end gap-3">
        <label className="field !mb-0 min-w-0 flex-1 basis-60">
          <span>{c('find')}</span>
          <input className="input" type="search" name="q" defaultValue={q} maxLength={120} autoComplete="off" />
        </label>
        <button className="btn btn-ghost" type="submit"><Search size={16} aria-hidden="true" /> {c('search')}</button>
        {(q || page > 1) && <Link href={base} className="sans inline-flex min-h-11 items-center text-small font-medium">{c('everyone')}</Link>}
      </form>

      {learners.length === 0 && <p className="sans mt-6 text-small text-[var(--ink-soft)]" role="status">{c('noMatch')}</p>}

      {learners.length > 0 && (
        <>
          {/* Phone and tablet: one card per person. */}
          <ul className="mt-6 grid list-none gap-3 p-0 md:hidden" data-learner-cards>
            {learners.map((l) => (
              <li key={l.id} className="paper p-4" data-learner={l.id}>
                <Link href={detail(l.id)} className="flex min-h-11 items-center justify-between gap-3 text-[var(--ink)]">
                  <span className="min-w-0">
                    <span className="block font-medium leading-snug">{l.name}</span>
                    <span className="mono block break-all text-micro text-[var(--ink-soft)]">{l.email}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-[var(--faint)]" />
                </Link>
                <p className="sans mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-micro text-[var(--ink-soft)]">
                  <span>{c('lastActive')}: <strong className="font-medium text-[var(--ink)]">{ago(l.last_active)}</strong></span>
                  <span>{c('joined')}: {day(l.created_at)}</span>
                  {l.role !== 'learner' && <span className={`pill ${l.role === 'admin' ? 'pill-accent' : 'pill-ok'}`}>{roleText(l.role)}</span>}
                </p>
                <ul className="mt-3 grid list-none grid-cols-2 gap-x-4 gap-y-2.5 p-0 sm:grid-cols-4">
                  {counts(l.id).map(({ tr, n }) => (
                    <li key={tr.id} className="min-w-0">
                      <span className="sans block truncate text-micro text-[var(--ink-soft)]">{tr.label}</span>
                      <Meter done={n} total={tr.lessons.length} label={tr.label} />
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>

          {/* Desktop: a table that scrolls inside its own frame when the courses outgrow the screen. */}
          <div className="paper desk-table learner-table relative mt-6 hidden overflow-x-auto p-0 md:block" data-learner-table>
            <table className="sans w-full border-collapse text-small">
              <caption className="sr-only">{c('title')}</caption>
              <thead>
                <tr>
                  <th scope="col">{c('person')}</th>
                  <th scope="col">{c('joined')}</th>
                  <th scope="col">{c('lastActive')}</th>
                  {tracks.map((tr) => (
                    <th key={tr.id} scope="col" className="learner-track">{tr.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {learners.map((l) => (
                  <tr key={l.id} data-learner={l.id}>
                    <th scope="row">
                      <Link href={detail(l.id)} className="flex min-h-11 flex-col justify-center text-[var(--ink)]">
                        <span className="flex items-center gap-2 font-medium leading-snug">
                          {l.name}
                          {l.role !== 'learner' && <span className={`pill ${l.role === 'admin' ? 'pill-accent' : 'pill-ok'}`}>{roleText(l.role)}</span>}
                        </span>
                        <span className="mono text-micro font-normal text-[var(--ink-soft)]">{l.email}</span>
                      </Link>
                    </th>
                    <td className="text-[var(--ink-soft)]">{day(l.created_at)}</td>
                    <td>{l.last_active ? ago(l.last_active) : <span className="text-[var(--faint)]">{c('never')}</span>}</td>
                    {counts(l.id).map(({ tr, n }) => (
                      <td key={tr.id}><Meter done={n} total={tr.lessons.length} label={tr.label} /></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {(more || page > 1) && (
        <p className="sans mt-5 flex flex-wrap gap-x-5 gap-y-2 text-small">
          {page > 1 && <Link href={pageHref(1)} className="inline-flex min-h-11 items-center font-medium">{c('first')}</Link>}
          {more && <Link href={pageHref(page + 1)} className="inline-flex min-h-11 items-center font-medium" data-learners-next>{c('more')} →</Link>}
        </p>
      )}
    </div>
  );
}

