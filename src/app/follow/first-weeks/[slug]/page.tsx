import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { pick } from '@/lib/i18n';
import { PHOTOS, type Photo } from '@/lib/photos';
import { seo } from '@/lib/seo';
import { getFirstWeeks, pieceKey } from '@/lib/follow';
import { FIRST, FOLLOW, FOLLOW_HREF, PIECE, firstWeeksHref } from '@/lib/follow-copy';
import { FollowPieceView } from '@/components/follow/follow-piece';
import { KNOWN } from '@/lib/known-paths';
import { lhref } from '@/lib/lang-url';

/** A plate for each piece: the oldest complete Bible for the Creed, the houses of Capernaum for the
 *  meal, the synagogue where people gathered for church, the wilderness for doubt. */
const PLATE: Record<string, { photo?: Photo; position: string }> = {
  creed: { photo: PHOTOS.hero, position: '50% 50%' },
  table: { photo: PHOTOS.study, position: '50% 55%' },
  church: { photo: PHOTOS.course, position: '50% 55%' },
  'doubt-after-yes': { photo: PHOTOS.questionsPage, position: '50% 50%' },
};

export function generateStaticParams() {
  return KNOWN.firstWeeks.params();
}
// Only the pieces that exist; the real 404 comes from notFound() (see tests/seo.test.ts).
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lang = await getLang();
  const p = getFirstWeeks(lang).find((x) => x.slug === slug);
  return p ? { title: p.title, description: p.short, ...seo(firstWeeksHref(slug), lang, { title: p.title, description: p.short, type: 'article' }) } : {};
}

/**
 * One piece of the first weeks (F41 F35): short, at the consensus level, with a practice and a
 * private notebook field. Public. Sacramental practice is left to the host church (P12).
 */
export default async function FirstWeeksPiece({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lang = await getLang();
  const all = getFirstWeeks(lang);
  const i = all.findIndex((x) => x.slug === slug);
  if (i < 0) notFound();
  const piece = all[i];
  const next = all[i + 1];
  const plate = PLATE[slug] ?? { position: '50% 50%' };

  return (
    <FollowPieceView
      piece={piece}
      lang={lang}
      crumb={{ href: lhref(lang, `${FOLLOW_HREF}#first-weeks`), label: pick(FOLLOW.name, lang) }}
      kicker={pick(FIRST.name, lang)}
      photo={plate.photo}
      position={plate.position}
      itemKey={pieceKey(slug)}
      href={lhref(lang, firstWeeksHref(slug))}
      talkHref={slug === 'church' || slug === 'table' ? '/talk?topic=church' : '/talk'}
    >
      <nav aria-label={pick(FIRST.name, lang)} className="no-print mt-14 grid gap-6 border-t border-[var(--rule-strong)] pt-7 sm:grid-cols-2">
        <Link href={lhref(lang, firstWeeksHref((next ?? all[0]).slug))} className="group block text-[var(--ink)]" data-next-piece>
          <span className="margin-kicker block">{pick(next ? FIRST.next : FIRST.first, lang)}</span>
          <span className="block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)]" lang={(next ?? all[0]).lang}>{(next ?? all[0]).title}</span>
          <ArrowRight size={16} aria-hidden="true" className="mt-2 text-[var(--accent)] transition-transform group-hover:translate-x-1" />
        </Link>
        <Link href={lhref(lang, FOLLOW_HREF)} className="group block text-[var(--ink)]">
          <span className="margin-kicker block">{pick(FIRST.name, lang)}</span>
          <span className="block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)]">{pick(PIECE.back, lang)}</span>
          <ArrowRight size={16} aria-hidden="true" className="mt-2 text-[var(--accent)] transition-transform group-hover:translate-x-1" />
        </Link>
      </nav>
    </FollowPieceView>
  );
}
