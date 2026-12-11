import Link from 'next/link';
import { ArrowRight, Languages } from 'lucide-react';
import { wordStudyHref } from '@/lib/word-links';
import { notFound } from 'next/navigation';
import { getLibrary, getLibraryArticle, libraryAudience } from '@/lib/content';
import { learnerState } from '@/lib/learner';
import { pick, t, type Lang } from '@/lib/i18n';
import { ArticleHtml } from './article-html';
import { LearnerTools } from './learner-tools';
import { ReadingProgress } from './reading';
import { SuggestEdit } from '@/components/suggest-edit';
import { lhref } from '@/lib/lang-url';

/**
 * One imported Marginalia article with its section's contents alongside, the same
 * two-column reading layout the original site used.
 */
export async function LegacyArticle({
  section,
  base,
  slug,
  label,
  parent,
  lang,
  track = true,
  slugs,
  children,
}: {
  section: string;
  base: string;
  slug: string;
  label: string;
  parent?: { href: string; label: string };
  lang: Lang;
  track?: boolean;
  /** Only these articles of the section in the side list; a single slug drops the list. */
  slugs?: readonly string[];
  /** Anything the page adds under the article (the offer's three answers). */
  children?: React.ReactNode;
}) {
  const article = getLibraryArticle(section, slug);
  if (!article) notFound();
  const list = getLibrary()[section].articles.filter((a) => !slugs || slugs.includes(a.slug));
  const showList = list.length > 1;
  const tools = track ? await learnerState(`library:${section}/${slug}`, lang) : null;
  const lookUp = section === 'roots' || section === 'reflections' ? wordStudyHref(article.ref) : null;

  return (
    <div className={`shell grid grid-cols-[minmax(0,1fr)] gap-8 pt-10 lg:gap-10 ${showList ? 'lg:grid-cols-[250px_minmax(0,1fr)]' : 'max-w-[920px]'}`}>
      <ReadingProgress />
      {showList && (
      <nav aria-label={label} className="no-print lg:sticky lg:top-24 lg:self-start">
        <div className="border-t border-[var(--rule-strong)] pt-4 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto">
          <p className="kicker mb-3 px-2">
            {parent && (
              <>
                <Link href={lhref(lang, parent.href)} className="kicker kicker-accent">{parent.label}</Link> <span className="text-[var(--rule-strong)]">/</span>{' '}
              </>
            )}
            {label}
          </p>
          <ol className="-mx-1 flex list-none gap-1.5 overflow-x-auto p-0 px-1 pb-1 lg:mx-0 lg:block lg:space-y-0.5 lg:overflow-visible lg:px-0 lg:pb-0">
            {list.map((a) => {
              const current = a.slug === slug;
              return (
                <li key={a.slug}>
                  <Link
                    href={lhref(lang, `${base}/${a.slug}`)}
                    aria-current={current ? 'page' : undefined}
                    className={`block rounded-control px-2.5 py-3 text-small leading-snug transition-colors ${
                      current ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--ink-soft)] hover:bg-[var(--glass-inner-hover)] hover:text-[var(--ink)]'
                    } max-lg:whitespace-nowrap max-lg:border max-lg:border-[var(--rule)]`}
                  >
                    <span className="mono hidden text-micro text-[var(--ink-soft)] lg:block">{a.n}</span>
                    {pick(a.title, lang)}
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </nav>
      )}
      <div className="min-w-0 space-y-6 pb-10">
        {!showList && parent && (
          <p className="kicker">
            <Link href={lhref(lang, parent.href)} className="kicker kicker-accent">{parent.label}</Link> <span className="text-[var(--rule-strong)]">/</span> {label}
          </p>
        )}
        {/* On paper, no card: the research summary and section numbers sit in the margin when there's room. */}
        <div className="annotated rise">
          <div className="annot-main">
            {libraryAudience(section, lang) && <p className="audience-note mb-8">{libraryAudience(section, lang)}</p>}
            <ArticleHtml html={article.html} />
            <SuggestEdit page={`${base}/${slug}`} lang={lang} className="mt-10" />
          </div>
        </div>
        {children && (
          <div className="annotated">
            <div className="annot-main">{children}</div>
          </div>
        )}
        {lookUp && (
          <Link href={lhref(lang, lookUp)} className="paper lift no-print flex items-center gap-4 rounded-surface p-5 text-[var(--ink)]">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]"><Languages size={19} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-body font-medium leading-snug">{pick({ en: 'Look up the words yourself', es: 'Busca tú mismo las palabras', pt: 'Pesquise você mesmo as palavras' }, lang)}</span>
              <span className="sans block text-small text-[var(--ink-soft)]">
                {pick({ en: 'Open', es: 'Abre', pt: 'Abra' }, lang)} {article.ref.split(' · ')[0]} {pick({ en: 'in the word study and tap any word for the Hebrew or Greek behind it.', es: 'en el estudio de palabras y toca cualquier palabra para ver el hebreo o el griego detrás.', pt: 'no estudo de palavras e toque em qualquer palavra para ver o hebraico ou o grego por trás dela.' }, lang)}
              </span>
            </span>
            <ArrowRight size={17} className="shrink-0 text-[var(--accent)]" />
          </Link>
        )}
        {tools && <LearnerTools {...tools} notes={section === 'reflections' || section === 'roots' || section === 'provenance'} returnTo={`${base}/${slug}`} />}
        <p className="sr-only">{t('navLibrary', lang)}</p>
      </div>
    </div>
  );
}
