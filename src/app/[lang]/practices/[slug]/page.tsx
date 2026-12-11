import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, BookMarked, BookOpen, Clock, MessageCircle, Sprout } from 'lucide-react';
import { Marked } from 'marked';
import { getLang } from '@/lib/lang';
import { renderMarkdown } from '@/lib/content';
import { pick, t } from '@/lib/i18n';
import { logPractice } from '@/app/actions';
import { withCounts } from '@/lib/counts';
import { withToc } from '@/lib/toc';
import { learnerState } from '@/lib/learner';
import { getCurrentUser } from '@/lib/session';
import { practiceDays } from '@/lib/practice';
import { getPractice, getPractices, practiceKey, PRACTICE_KINDS } from '@/lib/practices';
import { marginLabels } from '@/lib/annotate';
import { canOpen } from '@/lib/access';
import { IconTile, PageHeader } from '@/components/ui';
import { ReadingProgress } from '@/components/reading';
import { LearnerTools } from '@/components/learner-tools';
import { FreeAccountTag, JoinPanel } from '@/components/member-gate';
import { PracticeCheckin } from '@/components/lms/practice';
import { P } from '../copy';
import { articleLd, breadcrumbLd, editionsOf, ldGraph, seo } from '@/lib/seo';
import { getRegister } from '@/lib/reviews';
import { JsonLd } from '@/components/json-ld';
import { ReviewLedger } from '@/components/review-ledger';
import { StaleNote } from '@/components/stale-note';
import { SuggestEdit } from '@/components/suggest-edit';
import { KNOWN } from '@/lib/known-paths';
import { lhref, localizeLinks } from '@/lib/lang-url';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

const inline = new Marked();

export function generateStaticParams() {
  return KNOWN.practices.params();
}

// Only the pages that exist. These routes read the language cookie, so they render per request and
// Next applies this only if they become static; the real 404 comes from notFound(), which runs
// before anything streams now that the root loading.tsx is gone (tests/seo.test.ts).
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lang = await getLang();
  const p = getPractice(slug, lang);
  return p ? { title: p.title, description: p.short, ...seo(`/practices/${slug}`, lang, { title: p.title, description: p.short, type: 'article', editions: editionsOf((l) => getPractice(slug, l)?.translated) }) } : {};
}

export default async function PracticePage({ params }: { params: Promise<{ slug: string }> }) {
  // Open to anyone: a practice is something to try before deciding anything.
  const { slug } = await params;
  const lang = await getLang();
  const p = getPractice(slug, lang);
  if (!p) notFound();
  const all = getPractices(lang);
  const next = all[(all.findIndex((x) => x.slug === slug) + 1) % all.length];
  const key = practiceKey(slug);
  const [tools, user] = await Promise.all([learnerState(key, lang), getCurrentUser()]);
  const days = user ? await practiceDays(user.id) : [];
  const { html } = withToc(renderMarkdown(p.body, lang));
  const hub = pick(P.name, lang);
  const people = getRegister().people;
  const ld = ldGraph(
    articleLd({
      path: `/practices/${slug}`,
      headline: p.title,
      description: p.short,
      lang: p.lang,
      citations: p.works,
      hub: { name: hub, path: '/practices' },
      reviews: p.reviews.map((r) => ({ name: people.find((x) => x.id === r.who)?.name ?? r.who, date: r.date })),
      published: p.published,
      updated: p.updated,
    }),
    breadcrumbLd([{ name: 'Encounter', path: '/' }, { name: hub, path: '/practices' }, { name: p.title, path: `/practices/${slug}` }], lang),
  );

  return (
    <article className="shell pt-8">
      <JsonLd data={ld} />
      <ReadingProgress />
      <PageHeader
        crumb={{ href: lhref(lang, '/practices'), label: pick(P.name, lang) }}
        kicker={`${pick(P.practice, lang)} · ${pick(PRACTICE_KINDS[p.kind], lang)}`}
        title={<span lang={p.lang}>{p.title}</span>}
        className="!pt-6 [&_h1]:max-w-[26ch]"
      >
        {!p.translated && lang !== 'en' && <p className="article"><span className="xlate block">{t('notTranslated', lang)}</span></p>}
        {p.stale && <StaleNote lang={lang} />}
      </PageHeader>

      <div className="annotated mt-10">
        <div className="annot-main">
          <section className="annot-row rise rise-1" aria-label={pick(P.practice, lang)}>
            <p className="lede-answer" lang={p.lang}>{p.short}</p>
            <dl className="annot-m sans m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-small">
              <dt className="flex items-center gap-1.5 text-[var(--faint)]"><Clock size={13} aria-hidden="true" /> {pick(P.time, lang)}</dt>
              <dd className="m-0">{p.time}</dd>
              {p.passage && (
                <>
                  <dt className="flex items-center gap-1.5 text-[var(--faint)]"><BookOpen size={13} aria-hidden="true" /> {pick(P.passage, lang)}</dt>
                  <dd className="m-0">{p.passage}</dd>
                </>
              )}
            </dl>
          </section>

          <div className="reading-sheet rise rise-2 mt-10">
            <div className="prose" lang={p.lang} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, marginLabels(html)) }} />
          </div>

          <section className="paper !rounded-surface no-print mt-12 p-6" aria-labelledby="checkin">
            <h2 id="checkin" className="kicker kicker-accent flex items-center gap-2"><Sprout size={14} aria-hidden="true" /> {pick(P.checkin, lang)}</h2>
            {user ? (
              <>
                <PracticeCheckin itemKey={key} days={days} log={logPractice} labels={{ did: pick(P.did, lang), didToday: pick(P.didToday, lang), streak: pick(P.streak, lang), week: pick(P.week, lang) }} />
                <p className="sans mt-3 text-small text-[var(--faint)]">{pick(P.checkinNote, lang)}</p>
              </>
            ) : (
              <p className="sans mt-3 text-small text-[var(--ink-soft)]">{withCounts(pick(P.joinBody, lang), lang)}</p>
            )}
          </section>

          {p.sources.length > 0 && (
            <section className="mt-14" aria-labelledby="sources">
              <h2 id="sources" className="margin-kicker flex items-center gap-2"><BookMarked size={13} aria-hidden="true" /> {pick(P.sources, lang)}</h2>
              <ul className="sources-list">
                {p.sources.map((r, k) => <li key={k} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, inline.parseInline(r) as string) }} />)}
              </ul>
            </section>
          )}

          <ReviewLedger reviews={p.reviews} published={p.published} updated={p.updated} lang={lang} textLang={p.lang} className="mt-10" />
          <SuggestEdit page={`/practices/${slug}`} lang={lang} />

          <nav aria-label={t('related', lang)} className="no-print mt-16 grid gap-8 border-t border-[var(--rule-strong)] pt-7 sm:grid-cols-2">
            {p.related.length > 0 && (
              <div>
                <h2 className="margin-kicker">{t('related', lang)}</h2>
                <ul className="m-0 list-none p-0">
                  {p.related.map((r) => (
                    <li key={r.href} className="border-b border-[var(--rule)] last:border-b-0">
                      <Link href={lhref(lang, r.href)} className="sans group flex min-h-11 items-start gap-2 py-2.5 text-small leading-snug text-[var(--ink)] hover:text-[var(--accent-ink)]">
                        <ArrowRight size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--faint)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent)]" />
                        <span>
                          {r.label}
                          {!canOpen(r.href, tools.signedIn) && <> <FreeAccountTag lang={lang} /></>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="space-y-6">
              {next && next.slug !== slug && (
                <Link href={lhref(lang, `/practices/${next.slug}`)} className="group block text-[var(--ink)]">
                  <span className="margin-kicker block">{pick(P.next, lang)}</span>
                  <span className="block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)]">{next.title}</span>
                  <ArrowRight size={16} aria-hidden="true" className="mt-2 text-[var(--accent)] transition-transform group-hover:translate-x-1" />
                </Link>
              )}
              <Link href={lhref(lang, '/talk')} className="sans group flex min-h-11 items-center gap-3 border-t border-[var(--rule)] pt-5 text-small font-medium text-[var(--ink)] hover:text-[var(--accent-ink)]">
                <IconTile className="!h-9 !w-9"><MessageCircle size={16} /></IconTile>
                {t('navTalk', lang)}
              </Link>
            </div>
          </nav>

          <div className="mt-12">
            {tools.signedIn ? (
              <LearnerTools {...tools} returnTo={`/practices/${slug}`} />
            ) : (
              <JoinPanel lang={lang} next={`/practices/${slug}`} title={pick(P.joinTitle, lang)} body={withCounts(pick(P.joinBody, lang), lang)} />
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
