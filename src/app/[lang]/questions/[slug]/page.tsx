import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLang } from '@/lib/lang';
import { getQuestion, getQuestions, getSession, renderMarkdown, withBadges } from '@/lib/content';
import { QuestionSessions } from '@/components/cross-links';
import { learnerState } from '@/lib/learner';
import { pick, t } from '@/lib/i18n';
import { withCounts } from '@/lib/counts';
import { withToc } from '@/lib/toc';
import { ArrowRight, BookMarked, MessageCircle, Scale, Zap } from 'lucide-react';
import { EvidenceBar, IconTile, PageHeader } from '@/components/ui';
import { ReadingProgress } from '@/components/reading';
import { ReviewLedger } from '@/components/review-ledger';
import { ReadToEnd } from '@/components/measure-beacon';
import { marginLabels } from '@/lib/annotate';
import { LearnerTools } from '@/components/learner-tools';
import { FreeAccountTag, JoinPanel } from '@/components/member-gate';
import { canOpen } from '@/lib/access';
import { Marked } from 'marked';
import { articleLd, breadcrumbLd, editionsOf, ldGraph, seo, shareCardPath } from '@/lib/seo';
import { StaleNote } from '@/components/stale-note';
import { SuggestEdit } from '@/components/suggest-edit';
import { KNOWN } from '@/lib/known-paths';
import { JsonLd } from '@/components/json-ld';
import { Byline } from '@/components/byline';
import { getRegister } from '@/lib/reviews';
import { lhref, localizeLinks } from '@/lib/lang-url';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

const inline = new Marked();

export function generateStaticParams() {
  return KNOWN.questions.params();
}

// Only the pages that exist. These routes read the language cookie, so they render per request and
// Next applies this only if they become static; the real 404 comes from notFound(), which runs
// before anything streams now that the root loading.tsx is gone (tests/seo.test.ts).
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lang = await getLang();
  const q = getQuestion(slug, lang);
  return q ? { title: q.title, description: q.short, ...seo(`/questions/${slug}`, lang, { title: q.title, description: q.short, type: 'article', editions: editionsOf((l) => getQuestion(slug, l)?.translated) }) } : {};
}

export default async function QuestionPage({ params }: { params: Promise<{ slug: string }> }) {
  // Every answer is open to anyone: this is the page an Instagram link lands on.
  const { slug } = await params;
  const lang = await getLang();
  const q = getQuestion(slug, lang);
  if (!q) notFound();
  const all = getQuestions(lang);
  const i = all.findIndex((x) => x.slug === slug);
  const next = all[(i + 1) % all.length];
  const tools = await learnerState(`question:${slug}`, lang);

  const { html } = withToc(renderMarkdown(q.body, lang));
  const hub = pick({ en: 'Hard Questions', es: 'Preguntas difíciles', pt: 'Perguntas difíceis' }, lang);
  const people = getRegister().people;
  const ld = ldGraph(
    articleLd({
      path: `/questions/${slug}`,
      headline: q.title,
      description: q.short,
      lang: q.lang,
      citations: q.works,
      hub: { name: hub, path: '/questions' },
      reviews: q.reviews.map((r) => ({ name: people.find((p) => p.id === r.who)?.name ?? r.who, date: r.date })),
      image: shareCardPath(lang, `/questions/${slug}`),
      published: q.published,
      updated: q.updated,
    }),
    breadcrumbLd([{ name: 'Encounter', path: '/' }, { name: hub, path: '/questions' }, { name: q.title, path: `/questions/${slug}` }], lang),
  );

  return (
    <article className="shell pt-8">
      <JsonLd data={ld} />
      <ReadingProgress />
      <PageHeader
        crumb={{ href: lhref(lang, '/questions'), label: t('navQuestions', lang) }}
        kicker={`${pick({ en: 'Question', es: 'Pregunta', pt: 'Pergunta' }, lang)} ${String(q.order).padStart(2, '0')}`}
        title={<span lang={q.lang}>{q.title}</span>}
        className="!pt-6 [&_h1]:max-w-[26ch]"
      >
        <Byline reviews={q.reviews} updated={q.updated} lang={lang} className="mt-5" />
        {!q.translated && lang !== 'en' && <p className="article"><span className="xlate block">{t('notTranslated', lang)}</span></p>}
        {q.stale && <StaleNote lang={lang} />}
      </PageHeader>

      {/* The annotated edition: the answer on paper, its evidence and sources in the margin. */}
      <div className="annotated mt-10">
        <div className="annot-main">
          <section className="annot-row rise rise-1" aria-labelledby="short">
            <div>
              <h2 id="short" className="kicker kicker-accent flex items-center gap-2"><Zap size={13} aria-hidden="true" /> {t('shortAnswer', lang)}</h2>
              <p className="lede-answer mt-3" lang={q.lang}>{q.short}</p>
            </div>
            {q.standing.length > 0 && (
              <a href="#standing" className="annot-m block text-inherit no-underline hover:opacity-90">
                <EvidenceBar labels={q.standing.map((s) => s.label)} lang={lang} caption={t('standing', lang)} />
              </a>
            )}
          </section>

          <div className="reading-sheet rise rise-2 mt-10">
            <div className="prose" lang={q.lang} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, marginLabels(html)) }} />
          </div>

          {q.standing.length > 0 && (
            <section className="mt-16" aria-labelledby="standing">
              <h2 id="standing" className="flex scroll-mt-28 items-center gap-2 text-title font-medium leading-tight">
                <Scale size={18} aria-hidden="true" className="text-[var(--accent)]" /> {t('standing', lang)}
              </h2>
              <ul className="claims mt-5">
                {q.standing.map((s, k) => (
                  <li key={k}>
                    <span dangerouslySetInnerHTML={{ __html: localizeLinks(lang, withBadges(`[${s.label}]`, lang)) }} />
                    <span className="claim block" lang={q.lang}>{s.claim}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {q.reading.length > 0 && (
            <section className="mt-14" aria-labelledby="reading">
              <h2 id="reading" className="margin-kicker flex items-center gap-2"><BookMarked size={13} aria-hidden="true" /> {t('furtherReading', lang)}</h2>
              <ul className="sources-list">
                {q.reading.map((r, k) => (
                  <li key={k} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, inline.parseInline(r) as string) }} />
                ))}
              </ul>
            </section>
          )}

          <ReviewLedger reviews={q.reviews} published={q.published} updated={q.updated} lang={lang} textLang={q.lang} className="mt-10" />
          <ReadToEnd item={`question:${slug}`} />
          <SuggestEdit page={`/questions/${slug}`} lang={lang} />

          <QuestionSessions sessions={q.sessions.map((n) => getSession(n, lang)).filter((x) => x !== null)} lang={lang} signedIn={tools.signedIn} />

          {/* Where to go from here: hairline columns, not a stack of cards. */}
          <nav aria-label={t('related', lang)} className="no-print mt-16 grid gap-8 border-t border-[var(--rule-strong)] pt-7 sm:grid-cols-2">
            {q.related.length > 0 && (
              <div>
                <h2 id="related" className="margin-kicker">{t('related', lang)}</h2>
                <ul className="m-0 list-none p-0">
                  {q.related.map((r) => (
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
                <Link href={lhref(lang, `/questions/${next.slug}`)} className="group block text-[var(--ink)]">
                  <span className="margin-kicker block">{pick({ en: 'Next question', es: 'Siguiente pregunta', pt: 'Próxima pergunta' }, lang)}</span>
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
              <LearnerTools {...tools} returnTo={`/questions/${slug}`} />
            ) : (
              <JoinPanel
                lang={lang}
                next={`/questions/${slug}`}
                title={pick({ en: 'Want to keep notes as you read? It’s free.', es: '¿Quieres tomar notas mientras lees? Es gratis.', pt: 'Quer fazer anotações enquanto lê? É grátis.' }, lang)}
                body={withCounts(pick({ en: 'A free account saves your place and private notes nobody else can read, and opens all {sessions} sessions and the full Library. No mailing list.', es: 'Una cuenta gratis guarda dónde vas y notas privadas que nadie más puede leer, y abre las {sessions} sesiones y la biblioteca completa. Sin listas de correo.', pt: 'Uma conta grátis guarda onde você está e notas privadas que ninguém mais pode ler, e abre as {sessions} sessões e a biblioteca completa. Sem lista de e-mails.' }, lang), lang)}
              />
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
