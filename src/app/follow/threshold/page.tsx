import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, NotebookPen, Waves } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { pick, t } from '@/lib/i18n';
import { PHOTOS } from '@/lib/photos';
import { seo } from '@/lib/seo';
import { renderMarkdown } from '@/lib/content';
import { withToc } from '@/lib/toc';
import { marginLabels } from '@/lib/annotate';
import { followNote, getFollowPiece } from '@/lib/follow';
import { FOLLOW, FOLLOW_HREF, PIECE, RHYTHM, RHYTHM_HREF, STAGE_NAMES, THRESHOLD_HREF, THRESHOLD_KEY } from '@/lib/follow-copy';
import { ReadingProgress } from '@/components/reading';
import { FollowNotebook, FollowSpread, FollowTalk } from '@/components/follow/follow-parts';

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
  const { userId, note } = await followNote(THRESHOLD_KEY);
  const { html } = withToc(renderMarkdown(piece.body, lang));

  return (
    <article className="shell pb-16">
      <ReadingProgress />
      <FollowSpread
        lang={lang}
        crumb={{ href: FOLLOW_HREF, label: pick(FOLLOW.name, lang) }}
        kicker={pick(STAGE_NAMES.threshold, lang)}
        title={<span lang={piece.lang}>{piece.title}</span>}
        dek={<p className="m-0" lang={piece.lang}>{piece.short}</p>}
        photo={PHOTOS.about}
        position="50% 40%"
      >
        {!piece.translated && lang !== 'en' && <p className="article mt-4"><span className="xlate block">{t('notTranslated', lang)}</span></p>}
      </FollowSpread>

      <div className="annotated mt-12 sm:mt-16">
        <div className="annot-main">
          <div className="reading-sheet rise rise-2">
            <div className="prose" lang={piece.lang} dangerouslySetInnerHTML={{ __html: marginLabels(html) }} />
          </div>

          {piece.prompt && (
            <section id="notebook" className="no-print mt-14 scroll-mt-28" aria-labelledby="notebook-h">
              <h2 id="notebook-h" className="margin-kicker flex items-center gap-2"><NotebookPen size={13} aria-hidden="true" /> {pick(PIECE.notebook, lang)}</h2>
              <FollowNotebook
                lang={lang}
                userId={userId}
                itemKey={THRESHOLD_KEY}
                initial={note}
                label={piece.prompt.label}
                hint={piece.prompt.hint}
                placeholder={piece.prompt.placeholder}
                next={THRESHOLD_HREF}
                joinBody={pick(PIECE.joinBody, lang)}
              />
            </section>
          )}

          <div className="no-print mt-10">
            <FollowTalk lang={lang} href="/talk?topic=church" />
          </div>

          <nav aria-label={pick(FOLLOW.roadKicker, lang)} className="no-print mt-14 grid gap-6 border-t border-[var(--rule-strong)] pt-7 sm:grid-cols-2">
            <Link href={RHYTHM_HREF} className="group block text-[var(--ink)]">
              <span className="margin-kicker flex items-center gap-2"><Waves size={13} aria-hidden="true" /> {pick(STAGE_NAMES.rhythm, lang)}</span>
              <span className="block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)]">{pick(RHYTHM.title, lang)}</span>
              <ArrowRight size={16} aria-hidden="true" className="mt-2 text-[var(--accent)] transition-transform group-hover:translate-x-1" />
            </Link>
            <Link href={FOLLOW_HREF} className="group block text-[var(--ink)]">
              <span className="margin-kicker block">{pick(FOLLOW.name, lang)}</span>
              <span className="block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)]">{pick(PIECE.back, lang)}</span>
              <ArrowRight size={16} aria-hidden="true" className="mt-2 text-[var(--accent)] transition-transform group-hover:translate-x-1" />
            </Link>
          </nav>
        </div>
      </div>
    </article>
  );
}
