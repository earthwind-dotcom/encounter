import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getLang } from '@/lib/lang';
import { getLibraryArticle } from '@/lib/content';
import { pick, t } from '@/lib/i18n';
import { LegacyArticle } from '@/components/legacy-article';
import { movedTo, PUBLIC_PATHWAY_SLUG } from '@/lib/routes';

/**
 * "In plain words", the invitation, open to anyone. The rest of the pathway moved to
 * /facilitate/pathway as "How the group version works"; next.config.ts redirects the old
 * addresses, and this page does too in case a request reaches it.
 */
export function generateStaticParams() {
  return [{ slug: PUBLIC_PATHWAY_SLUG }];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = getLibraryArticle('encounter', (await params).slug);
  return a ? { title: a.title.en, description: a.text.slice(0, 160) } : {};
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
      parent={{ href: '/course', label: t('navCourse', lang) }}
      lang={lang}
      track={false}
    />
  );
}
