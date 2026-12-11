import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, BarChart3, BookMarked, GraduationCap, Languages, MessageCircle } from 'lucide-react';
import { Marked } from 'marked';
import { getLang } from '@/lib/lang';
import { renderMarkdown } from '@/lib/content';
import { pick, t } from '@/lib/i18n';
import { withToc } from '@/lib/toc';
import { marginLabels } from '@/lib/annotate';
import { canOpen } from '@/lib/access';
import { getCurrentUser } from '@/lib/session';
import { familyWords, getFamilies, getFamily, markedVerse } from '@/lib/word-families';
import { IconTile, PageHeader } from '@/components/ui';
import { ReadingProgress } from '@/components/reading';
import { ReviewLedger } from '@/components/review-ledger';
import { FreeAccountTag } from '@/components/member-gate';
import { F } from '../copy';
import { origAttrs } from '@/lib/word-segments';
import { getBookCounts } from '@/lib/word-study';
import { BookChart } from '@/components/word-study/book-chart';
import '@/app/orig-fonts.css';
import { editionsOf, seo } from '@/lib/seo';
import { StaleNote } from '@/components/stale-note';
import { SuggestEdit } from '@/components/suggest-edit';
import { JsonLd } from '@/components/json-ld';
import { Byline } from '@/components/byline';
import { getRegister } from '@/lib/reviews';
import { articleLd, breadcrumbLd, ldGraph } from '@/lib/seo';
import { KNOWN } from '@/lib/known-paths';
import { lhref, localizeLinks } from '@/lib/lang-url';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

const inline = new Marked();

export function generateStaticParams() {
  return KNOWN.families.params();
}

// Only the pages that exist. These routes read the language cookie, so they render per request and
// Next applies this only if they become static; the real 404 comes from notFound(), which runs
// before anything streams now that the root loading.tsx is gone (tests/seo.test.ts).
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lang = await getLang();
  const f = getFamily(slug, lang);
  return f ? { title: f.title, description: f.short, ...seo(`/study/families/${slug}`, lang, { title: f.title, description: f.short, type: 'article', editions: editionsOf((l) => getFamily(slug, l)?.translated) }) } : {};
}

/** Split a verse into plain and marked runs. */
function runs(text: string, marks: [number, number][]) {
  const out: { s: string; on: boolean }[] = [];
  let at = 0;
  for (const [a, b] of marks) {
    if (a < at) continue;
    if (a > at) out.push({ s: text.slice(at, a), on: false });
    out.push({ s: text.slice(a, b), on: true });
    at = b;
  }
  if (at < text.length) out.push({ s: text.slice(at), on: false });
  return out;
}

export default async function FamilyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lang = await getLang();
  const f = getFamily(slug, lang);
  if (!f) notFound();
  const all = getFamilies(lang);
  const next = all[(all.findIndex((x) => x.slug === slug) + 1) % all.length];
  const user = await getCurrentUser();
  const words = familyWords(f);
  const verses = f.verses.map(markedVerse).filter((v) => v !== null);
  const { html } = withToc(renderMarkdown(f.body, lang));
  const count = (n: number) => pick(F.usedIn, lang).replace('{n}', String(n));
  // The lead word's spread across the Bible (F26): one chart, the family's first word.
  const lead = words[0];
  const books = lead ? getBookCounts(lead.strong) : [];

  const hub = pick(F.name, lang);
  const people = getRegister().people;
  const ld = ldGraph(
    articleLd({
      path: `/study/families/${slug}`,
      headline: f.title,
      description: f.short,
      lang: f.lang,
      citations: f.works,
      hub: { name: hub, path: '/study/families' },
      published: f.published,
      updated: f.updated,
      reviews: f.reviews.map((r) => ({ name: people.find((p) => p.id === r.who)?.name ?? r.who, date: r.date })),
    }),
    breadcrumbLd([{ name: 'Encounter', path: '/' }, { name: hub, path: '/study/families' }, { name: f.title, path: `/study/families/${slug}` }], lang),
  );

  return (
    <article className="shell pt-8" lang={f.lang}>
      <JsonLd data={ld} />
      <ReadingProgress />
      <PageHeader crumb={{ href: lhref(lang, '/study/families'), label: pick(F.name, lang) }} kicker={words.slice(0, 3).map((w) => w.entry.translit).join(' · ')} title={f.title} className="!pt-6 [&_h1]:max-w-[24ch]">
        <Byline reviews={f.reviews} updated={f.updated} lang={lang} className="mt-5" />
        {!f.translated && lang !== 'en' && <p className="article"><span className="xlate block">{t('notTranslated', lang)}</span></p>}
        {f.stale && <StaleNote lang={lang} />}
      </PageHeader>

      <div className="annotated mt-10">
        <div className="annot-main">
          <p className="lede-answer rise rise-1">{f.short}</p>

          <section className="rise rise-2 mt-10" aria-labelledby="words">
            <h2 id="words" className="margin-kicker flex items-center gap-2"><Languages size={13} aria-hidden="true" /> {pick(F.words, lang)}</h2>
            <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
              {words.map((w) => (
                <li key={w.strong} className="paper !rounded-control p-4">
                  <p className="m-0 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="orig text-heading leading-tight text-[var(--accent-ink)]" {...origAttrs(w.entry.lang)}>{w.entry.lemma}</span>
                    <span className="italic text-[var(--ink-soft)]">{w.entry.translit}</span>
                  </p>
                  <p className="sans m-0 mt-2 text-small leading-snug text-[var(--ink)]">{w.note}</p>
                  <p className="mono m-0 mt-2 text-micro text-[var(--faint)]">{w.strong} · {count(w.entry.verses)}</p>
                </li>
              ))}
            </ul>
          </section>

          {lead && books.length > 1 && (
            <section className="mt-12" aria-labelledby="where">
              <h2 id="where" className="margin-kicker flex items-center gap-2"><BarChart3 size={13} aria-hidden="true" /> {pick(F.chartTitle, lang)}</h2>
              <div className="paper !rounded-control max-w-xl p-4 sm:p-5">
                <BookChart
                  rows={books}
                  lang={lang}
                  labels={{
                    title: pick(F.chartTitle, lang),
                    summary: pick(F.chartSummary, lang).replace('{word}', lead.entry.translit.replace(/\./g, '')),
                    book: pick(F.chartBook, lang),
                    verses: pick(F.chartVerses, lang),
                    all: pick(F.chartAll, lang),
                    here: pick(F.chartHere, lang),
                  }}
                />
              </div>
            </section>
          )}

          {verses.length > 0 && (
            <section className="mt-12" aria-labelledby="verses">
              <h2 id="verses" className="margin-kicker flex items-center gap-2"><BookMarked size={13} aria-hidden="true" /> {pick(F.verses, lang)}</h2>
              <p className="sans -mt-1 mb-3 text-micro text-[var(--faint)]">{pick(F.bsb, lang)}</p>
              <ul className="ruled m-0 list-none p-0" lang="en">
                {verses.map((v) => (
                  <li key={v.ref} className="ruled-row grid gap-x-5 gap-y-1 py-4 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
                    <span className="sans pt-1 text-small font-medium text-[var(--ink)]">{v.ref}</span>
                    <span className="min-w-0">
                      <span className="block text-ui leading-relaxed">
                        {runs(v.text, v.marks).map((r, k) => (r.on ? <mark key={k} className="family-mark">{r.s}</mark> : <span key={k}>{r.s}</span>))}
                      </span>
                      <Link href={lhref(lang, v.studyHref)} className="sans mt-1 inline-flex min-h-11 items-center gap-1.5 text-small text-[var(--accent-ink)]">
                        {pick(F.open, lang)} <ArrowRight size={13} aria-hidden="true" />
                        {!canOpen(v.studyHref, !!user) && <> <FreeAccountTag lang={lang} /></>}
                      </Link>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="reading-sheet mt-12">
            <div className="prose" dangerouslySetInnerHTML={{ __html: localizeLinks(lang, marginLabels(html)) }} />
          </div>

          {f.sources.length > 0 && (
            <section className="mt-14" aria-labelledby="sources">
              <h2 id="sources" className="margin-kicker flex items-center gap-2"><BookMarked size={13} aria-hidden="true" /> {pick(F.sources, lang)}</h2>
              <ul className="sources-list">
                {f.sources.map((r, k) => <li key={k} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, inline.parseInline(r) as string) }} />)}
              </ul>
              <p className="sans mt-4 text-micro text-[var(--faint)]">
                {pick(F.credit, lang)} <a href="https://www.STEPBible.org" rel="noopener">STEP Bible</a>.
              </p>
            </section>
          )}

          <ReviewLedger reviews={f.reviews} published={f.published} updated={f.updated} lang={lang} textLang={f.lang} className="mt-10" />
          <SuggestEdit page={`/study/families/${slug}`} lang={lang} />

          <nav aria-label={t('related', lang)} className="no-print mt-16 grid gap-8 border-t border-[var(--rule-strong)] pt-7 sm:grid-cols-2">
            <div className="space-y-5">
              {next && next.slug !== slug && (
                <Link href={lhref(lang, `/study/families/${next.slug}`)} className="group block text-[var(--ink)]">
                  <span className="margin-kicker block">{pick(F.next, lang)}</span>
                  <span className="block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)]">{next.title}</span>
                  <ArrowRight size={16} aria-hidden="true" className="mt-2 text-[var(--accent)] transition-transform group-hover:translate-x-1" />
                </Link>
              )}
            </div>
            <div className="space-y-4">
              <Link href={lhref(lang, '/study/8')} className="sans group flex min-h-11 items-center gap-3 text-small font-medium text-[var(--ink)] hover:text-[var(--accent-ink)]">
                <IconTile className="!h-9 !w-9"><GraduationCap size={16} /></IconTile>
                <span>{pick(F.lesson, lang)}{!canOpen('/study/8', !!user) && <> <FreeAccountTag lang={lang} /></>}</span>
              </Link>
              <Link href={lhref(lang, '/talk')} className="sans group flex min-h-11 items-center gap-3 border-t border-[var(--rule)] pt-4 text-small font-medium text-[var(--ink)] hover:text-[var(--accent-ink)]">
                <IconTile className="!h-9 !w-9"><MessageCircle size={16} /></IconTile>
                {t('navTalk', lang)}
              </Link>
            </div>
          </nav>
        </div>
      </div>
    </article>
  );
}
