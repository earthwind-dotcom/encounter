import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getLang } from '@/lib/lang';
import { getLibraryArticle } from '@/lib/content';
import { pick, t } from '@/lib/i18n';
import { LegacyArticle } from '@/components/legacy-article';
import { movedTo, PUBLIC_PATHWAY_SLUG } from '@/lib/routes';
import { seo } from '@/lib/seo';
import { OfferAnswers } from '@/components/offer-answers';
import { isGatedView } from '@/lib/seo-server';
import { KNOWN } from '@/lib/known-paths';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

/**
 * "In plain words", the invitation, open to anyone. The rest of the pathway moved to
 * /facilitate/pathway as "How the group version works"; next.config.ts redirects the old
 * addresses, and this page does too in case a request reaches it.
 */
export function generateStaticParams() {
  return KNOWN.pathway.params();
}

// Only the pages that exist. These routes read the language cookie, so they render per request and
// Next applies this only if they become static; the real 404 comes from notFound(), which runs
// before anything streams now that the root loading.tsx is gone (tests/seo.test.ts).
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lang = await getLang();
  const a = getLibraryArticle('encounter', slug);
  if (!a) return {};
  const path = `/course/pathway/${slug}`;
  const title = pick(a.title, lang);
  const description = a.text.slice(0, 160);
  return { title, description, ...seo(path, lang, { title, description, type: 'article', gated: await isGatedView(path) }) };
}

export default async function PathwayPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug !== PUBLIC_PATHWAY_SLUG) {
    const to = movedTo(`/course/pathway/${slug}`);
    if (to) permanentRedirect(to);
    notFound();
  }
  const lang = await getLang();
  return (
    <LegacyArticle
      section="encounter"
      base="/course/pathway"
      slug={slug}
      slugs={[PUBLIC_PATHWAY_SLUG]}
      label={pick({ en: 'In plain words', es: 'En palabras sencillas', pt: 'Em palavras simples' }, lang)}
      parent={{ href: '/', label: t('navHome', lang) }}
      lang={lang}
      track={false}
    >
      <OfferAnswers lang={lang} />
    </LegacyArticle>
  );
}
