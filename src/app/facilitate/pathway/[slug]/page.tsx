import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireMember } from '@/lib/session';
import { getLang } from '@/lib/lang';
import { getLibraryArticle } from '@/lib/content';
import { LegacyArticle } from '@/components/legacy-article';
import { GROUP_PATHWAY_BASE, GROUP_PATHWAY_SLUGS } from '@/lib/routes';
import { GROUP_VERSION } from '@/lib/access';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { pick, t } from '@/lib/i18n';
import { RHYTHM_HREF, STAGE_NAMES, THRESHOLD_HREF } from '@/lib/follow-copy';
import { lhref } from '@/lib/lang-url';

/** Stages 2 and 3 have a learner's version anyone can read (F39 F40); the group pages point to it. */
const LEARNER_VERSION: Record<string, { href: string; name: Record<'en' | 'es' | 'pt', string> }> = {
  stage2: { href: RHYTHM_HREF, name: STAGE_NAMES.rhythm },
  stage3: { href: THRESHOLD_HREF, name: STAGE_NAMES.threshold },
};
const LEARNER_NOTE = {
  en: 'The version for someone on their own, open to anyone:',
  es: 'La versión para quien va por su cuenta, abierta a cualquiera:',
  pt: 'A versão para quem vai por conta própria, aberta a qualquer pessoa:',
};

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
  const learner = LEARNER_VERSION[slug];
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
    >
      {learner && (
        <p className="sans text-small text-[var(--ink-soft)]" data-learner-version>
          {pick(LEARNER_NOTE, lang)}{' '}
          <Link href={lhref(lang, learner.href)} className="inline-flex min-h-11 items-center gap-1.5 font-medium">{pick(learner.name, lang)} <ArrowRight size={14} aria-hidden="true" /></Link>
        </p>
      )}
    </LegacyArticle>
  );
}
