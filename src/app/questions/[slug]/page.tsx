import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLang } from '@/lib/lang';
import { getAllQuestions, getQuestion, getQuestions, getSession, questionForViewer, renderMarkdown, withBadges } from '@/lib/content';
import { getCurrentUser } from '@/lib/session';
import { QuestionSessions } from '@/components/cross-links';
import { learnerState } from '@/lib/learner';
import { pick, t } from '@/lib/i18n';
import { withToc } from '@/lib/toc';
import { ArrowRight, BookMarked, MessageCircle, Scale, Zap } from 'lucide-react';
import { EvidenceBar, IconTile, PageHeader } from '@/components/ui';
import { ReadingProgress } from '@/components/reading';
import { marginLabels } from '@/lib/annotate';
import { LearnerTools } from '@/components/learner-tools';
import { FreeAccountTag, JoinPanel } from '@/components/member-gate';
import { canOpen } from '@/lib/access';
import { Marked } from 'marked';
import { seo } from '@/lib/seo';

const inline = new Marked();

// Drafts are listed so an admin can preview them; everyone else gets the 404 (questionForViewer).
export function generateStaticParams() {
  return getAllQuestions('en').map((q) => ({ slug: q.slug }));
}

/** A draft is shown only to an admin. Published answers skip the account lookup entirely. */
async function viewerQuestion(slug: string, lang: Awaited<ReturnType<typeof getLang>>) {
  const published = getQuestion(slug, lang);
  if (published) return published;
  return questionForViewer(slug, lang, (await getCurrentUser())?.role === 'admin');
}

// Only the pages that exist. These routes read the language cookie, so they render per request and
// Next applies this only if they become static; the real 404 comes from notFound(), which runs
// before anything streams now that the root loading.tsx is gone (tests/seo.test.ts).
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lang = await getLang();
  const q = await viewerQuestion(slug, lang);
  if (q?.draft) return { title: `Draft: ${q.title}`, robots: { index: false, follow: false } };
  return q ? { title: q.title, description: q.short, ...seo(`/questions/${slug}`, lang, { title: q.title, description: q.short, type: 'article' }) } : {};
}

export default async function QuestionPage({ params }: { params: Promise<{ slug: string }> }) {
  // Every answer is open to anyone: this is the page an Instagram link lands on.
  const { slug } = await params;
  const lang = await getLang();
  const q = await viewerQuestion(slug, lang);
  if (!q) notFound();
  const all = getQuestions(lang);
  const i = all.findIndex((x) => x.slug === slug);
  const next = all[(i + 1) % all.length];
  const tools = await learnerState(`question:${slug}`, lang);

  const { html } = withToc(renderMarkdown(q.body, lang));

  return (
    <article className="shell pt-8">
      <ReadingProgress />
      <PageHeader
        crumb={{ href: '/questions', label: t('navQuestions', lang) }}
        kicker={`${pick({ en: 'Question', es: 'Pregunta', pt: 'Pergunta' }, lang)} ${String(q.order).padStart(2, '0')}`}
        title={<span lang={q.lang}>{q.title}</span>}
        className="!pt-6 [&_h1]:max-w-[26ch]"
      >
        {!q.translated && lang !== 'en' && <p className="article"><span className="xlate block">{t('notTranslated', lang)}</span></p>}
        {q.draft && (
          <p className="article" role="note">
            <span className="xlate block">
              {pick({ en: 'Draft, visible to admins only. Not public until a scholar and a pastor have reviewed it.', es: 'Borrador, solo visible para administradores. No es público hasta que lo revisen un especialista y un pastor.', pt: 'Rascunho, visível só para administradores. Não é público até ser revisado por um especialista e um pastor.' }, lang)}
            </span>
          </p>
        )}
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
            <div className="prose" lang={q.lang} dangerouslySetInnerHTML={{ __html: marginLabels(html) }} />
          </div>

          {q.standing.length > 0 && (
            <section className="mt-16" aria-labelledby="standing">
              <h2 id="standing" className="flex scroll-mt-28 items-center gap-2 text-title font-medium leading-tight">
                <Scale size={18} aria-hidden="true" className="text-[var(--accent)]" /> {t('standing', lang)}
              </h2>
              <ul className="claims mt-5">
                {q.standing.map((s, k) => (
                  <li key={k}>
                    <span dangerouslySetInnerHTML={{ __html: withBadges(`[${s.label}]`, lang) }} />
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
                  <li key={k} dangerouslySetInnerHTML={{ __html: inline.parseInline(r) as string }} />
                ))}
              </ul>
            </section>
          )}

          <QuestionSessions sessions={q.sessions.map((n) => getSession(n, lang)).filter((x) => x !== null)} lang={lang} signedIn={tools.signedIn} />

          {/* Where to go from here: hairline columns, not a stack of cards. */}
          <nav aria-label={t('related', lang)} className="no-print mt-16 grid gap-8 border-t border-[var(--rule-strong)] pt-7 sm:grid-cols-2">
            {q.related.length > 0 && (
              <div>
                <h2 id="related" className="margin-kicker">{t('related', lang)}</h2>
                <ul className="m-0 list-none p-0">
                  {q.related.map((r) => (
                    <li key={r.href} className="border-b border-[var(--rule)] last:border-b-0">
                      <Link href={r.href} className="sans group flex items-start gap-2 py-2.5 text-small leading-snug text-[var(--ink)] hover:text-[var(--accent-ink)]">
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
                <Link href={`/questions/${next.slug}`} className="group block text-[var(--ink)]">
                  <span className="margin-kicker block">{pick({ en: 'Next question', es: 'Siguiente pregunta', pt: 'Próxima pergunta' }, lang)}</span>
                  <span className="block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)]">{next.title}</span>
                  <ArrowRight size={16} aria-hidden="true" className="mt-2 text-[var(--accent)] transition-transform group-hover:translate-x-1" />
                </Link>
              )}
              <Link href="/talk" className="sans group flex items-center gap-3 border-t border-[var(--rule)] pt-5 text-small font-medium text-[var(--ink)] hover:text-[var(--accent-ink)]">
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
                body={pick({ en: 'A free account saves your place and private notes nobody else can read, and opens all thirteen sessions and the full Library. No mailing list.', es: 'Una cuenta gratis guarda dónde vas y notas privadas que nadie más puede leer, y abre las trece sesiones y la biblioteca completa. Sin listas de correo.', pt: 'Uma conta grátis guarda onde você está e notas privadas que ninguém mais pode ler, e abre as treze sessões e a biblioteca completa. Sem lista de e-mails.' }, lang)}
              />
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
