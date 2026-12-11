import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireMember } from '@/lib/session';
import { getLang } from '@/lib/lang';
import { getLibraryArticle } from '@/lib/content';
import { LegacyArticle } from '@/components/legacy-article';
import { GROUP_PATHWAY_BASE, GROUP_PATHWAY_SLUGS } from '@/lib/routes';
import { GROUP_VERSION } from '@/lib/access';
import { pick, t } from '@/lib/i18n';

/**
 * How the group version works: the pathway overview, how a session runs, and the four stages.
 * Written for the people who run a group, so it lives with the facilitators and needs an account.
 * The invitation itself ("In plain words") stays public at /course/pathway/offer.
 */
export function generateStaticParams() {
  return GROUP_PATHWAY_SLUGS.map((slug) => ({ slug }));
}

// Only the pages that exist. These routes read the language cookie, so they render per request and
// Next applies this only if they become static; the real 404 comes from notFound(), which runs
// before anything streams now that the root loading.tsx is gone (tests/seo.test.ts).
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const lang = await getLang();
  const a = getLibraryArticle('encounter', (await params).slug);
  return a ? { title: `${pick(a.title, lang)} · ${pick(GROUP_VERSION, lang)}`, robots: { index: false, follow: true } } : {};
}

export default async function GroupPathwayPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // An unknown slug is a 404 for everyone, before the sign-in redirect.
  if (!(GROUP_PATHWAY_SLUGS as readonly string[]).includes(slug)) notFound();
  await requireMember(`${GROUP_PATHWAY_BASE}/${slug}`);
  const lang = await getLang();
  return (
    <LegacyArticle
      section="encounter"
      base={GROUP_PATHWAY_BASE}
      slug={slug}
      slugs={GROUP_PATHWAY_SLUGS}
      label={pick(GROUP_VERSION, lang)}
      parent={{ href: '/facilitate', label: t('desk', lang) }}
      lang={lang}
      track={false}
    />
  );
}
