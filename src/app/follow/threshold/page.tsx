import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Waves } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { pick } from '@/lib/i18n';
import { PHOTOS } from '@/lib/photos';
import { seo } from '@/lib/seo';
import { getFollowPiece } from '@/lib/follow';
import { FOLLOW, FOLLOW_HREF, PIECE, RHYTHM, RHYTHM_HREF, STAGE_NAMES, THRESHOLD_HREF, THRESHOLD_KEY } from '@/lib/follow-copy';
import { FollowPieceView } from '@/components/follow/follow-piece';
import { lhref } from '@/lib/lang-url';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const piece = getFollowPiece('threshold', lang);
  if (!piece) return {};
  return { title: piece.title, description: piece.short, ...seo(THRESHOLD_HREF, lang, { title: piece.title, description: piece.short, type: 'article' }) };
}

/**
 * Stage 3: Threshold, for the learner (F39). What following asks and what it doesn't, baptism at
 * the consensus level with the two real debates labelled, what joining a church involves, and
 * "no date gets set in the room". Practice points to the host church (P12). Public.
 */
export default async function ThresholdPage() {
  const lang = await getLang();
  const piece = getFollowPiece('threshold', lang);
  if (!piece) notFound();

  return (
    <FollowPieceView
      piece={piece}
      lang={lang}
      crumb={{ href: lhref(lang, FOLLOW_HREF), label: pick(FOLLOW.name, lang) }}
      kicker={pick(STAGE_NAMES.threshold, lang)}
      photo={PHOTOS.about}
      position="50% 40%"
      itemKey={THRESHOLD_KEY}
      href={lhref(lang, THRESHOLD_HREF)}
      talkHref="/talk?topic=church"
    >
      <nav aria-label={pick(FOLLOW.roadKicker, lang)} className="no-print mt-14 grid gap-6 border-t border-[var(--rule-strong)] pt-7 sm:grid-cols-2">
        <Link href={lhref(lang, RHYTHM_HREF)} className="group block text-[var(--ink)]">
          <span className="margin-kicker flex items-center gap-2"><Waves size={13} aria-hidden="true" /> {pick(STAGE_NAMES.rhythm, lang)}</span>
          <span className="block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)]">{pick(RHYTHM.title, lang)}</span>
          <ArrowRight size={16} aria-hidden="true" className="mt-2 text-[var(--accent)] transition-transform group-hover:translate-x-1" />
        </Link>
        <Link href={lhref(lang, FOLLOW_HREF)} className="group block text-[var(--ink)]">
          <span className="margin-kicker block">{pick(FOLLOW.name, lang)}</span>
          <span className="block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)]">{pick(PIECE.back, lang)}</span>
          <ArrowRight size={16} aria-hidden="true" className="mt-2 text-[var(--accent)] transition-transform group-hover:translate-x-1" />
        </Link>
      </nav>
    </FollowPieceView>
  );
}
