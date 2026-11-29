import type { Metadata } from 'next';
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

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = getLibraryArticle('encounter', (await params).slug);
  return a ? { title: `${a.title.en} · How the group version works`, robots: { index: false } } : {};
}

export default async function GroupPathwayPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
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
