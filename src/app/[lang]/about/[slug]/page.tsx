import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLang } from '@/lib/lang';
import { getAboutMd, getAboutPages, renderMarkdown } from '@/lib/content';
import { pick, t } from '@/lib/i18n';
import { ArticleHtml } from '@/components/article-html';
import { Plate } from '@/components/photo';
import { AuthorIntro } from '@/components/author-note';
import { ReviewerRegister } from '@/components/reviewer-register';
import { marginLabels } from '@/lib/annotate';
import { PHOTOS } from '@/lib/photos';
import { seo } from '@/lib/seo';
import { StaleNote } from '@/components/stale-note';
import { KNOWN } from '@/lib/known-paths';
import { lhref, localizeLinks } from '@/lib/lang-url';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

export function generateStaticParams() {
  return KNOWN.about.params();
}

// Only the pages that exist. These routes read the language cookie, so they render per request and
// Next applies this only if they become static; the real 404 comes from notFound(), which runs
// before anything streams now that the root loading.tsx is gone (tests/seo.test.ts).
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lang = await getLang();
  const a = getAboutPages().find((x) => x.slug === slug);
  if (!a) return {};
  const title = pick(a.title, lang);
  const description = a.md?.lede || undefined;
  return { title, description, ...seo(`/about/${slug}`, lang, { title, description }) };
}

export default async function AboutArticle({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lang = await getLang();
  const pages = getAboutPages();
  const page = pages.find((p) => p.slug === slug);
  if (!page) notFound();
  const doc = page.md ? getAboutMd(slug, lang) : null;

  return (
    <div className="shell grid gap-8 pt-10 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-10">
      <nav aria-label={t('navAbout', lang)} className="no-print min-w-0 lg:sticky lg:top-24 lg:self-start">
        <div className="border-t border-[var(--rule-strong)] pt-4">
        <p className="kicker mb-3 px-2">{t('navAbout', lang)}</p>
        <ol className="-mx-1 flex list-none gap-1.5 overflow-x-auto p-0 px-1 pb-1 lg:mx-0 lg:block lg:space-y-0.5 lg:overflow-visible lg:px-0 lg:pb-0">
          {pages.map((p) => {
            const current = p.slug === slug;
            return (
              <li key={p.slug}>
                <Link
                  href={lhref(lang, `/about/${p.slug}`)}
                  aria-current={current ? 'page' : undefined}
                  className={`block rounded-control px-2.5 py-3 text-small leading-snug transition-colors ${
                    current ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--ink-soft)] hover:bg-[var(--glass-inner-hover)] hover:text-[var(--ink)]'
                  } max-lg:whitespace-nowrap max-lg:border max-lg:border-[var(--rule)]`}
                >
                  <span className="mono hidden text-micro text-[var(--faint)] lg:block">{p.n}</span>
                  {pick(p.title, lang)}
                </Link>
              </li>
            );
          })}
        </ol>
        </div>
      </nav>
      <div className="min-w-0">
      {/* On paper, no card. */}
      <div className="annotated">
        <div className="annot-main">
        {page.html ? (
          <ArticleHtml html={page.html} />
        ) : (
          doc && (
            <article className="article rise" lang={doc.lang}>
              {doc.lang !== lang && <p className="xlate">{t('notTranslated', lang)}</p>}
              {doc.stale && <StaleNote lang={lang} className="" />}
              <p className="eyebrow">{doc.md.eyebrow}</p>
              <h1>{doc.title}</h1>
              {doc.md.lede && <p className="lede">{doc.md.lede}</p>}
              {/* "Who makes this" comes first, before the premise. */}
              {slug === 'what' && <div lang={lang} className="mb-10"><AuthorIntro lang={lang} /></div>}
              {slug === 'what' && PHOTOS.about && <Plate photo={PHOTOS.about} lang={lang} className="mb-10" ratio="16 / 9" sizes="(min-width: 1024px) 640px, 100vw" />}
              {doc.md.revised && (
                <p className="entrydate">
                  {pick({ en: 'Revised', es: 'Revisado', pt: 'Revisado' }, lang)} {doc.md.revised}
                </p>
              )}
              <div className="prose" dangerouslySetInnerHTML={{ __html: localizeLinks(lang, marginLabels(renderMarkdown(doc.md.body, doc.lang))) }} />
              {slug === 'reviewers' && <ReviewerRegister lang={lang} />}
            </article>
          )
        )}
        </div>
      </div>
      </div>
    </div>
  );
}
