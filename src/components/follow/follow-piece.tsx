import { BookMarked, NotebookPen, Sprout } from 'lucide-react';
import { Marked } from 'marked';
import { pick, t, type Lang } from '@/lib/i18n';
import type { Photo } from '@/lib/photos';
import { renderMarkdown } from '@/lib/content';
import { withToc } from '@/lib/toc';
import { marginLabels } from '@/lib/annotate';
import { followNote, type FollowPiece } from '@/lib/follow';
import { PIECE } from '@/lib/follow-copy';
import { ReadingProgress } from '@/components/reading';
import { FollowNotebook, FollowSpread, FollowTalk } from './follow-parts';
import { StaleNote } from '@/components/stale-note';
import { lhref, localizeLinks } from '@/lib/lang-url';

const inline = new Marked();

/**
 * One written piece of After the yes (the Threshold page, or a piece of the first weeks), set like
 * the rest of the annotated edition: a plate spread, the text with its labels in the margin, a
 * small practice, a private notebook field, a person to talk to, then the page's own way on.
 */
export async function FollowPieceView({
  piece,
  lang,
  crumb,
  kicker,
  photo,
  position,
  itemKey,
  href,
  talkHref,
  children,
}: {
  piece: FollowPiece;
  lang: Lang;
  crumb: { href: string; label: string };
  kicker: string;
  photo?: Photo;
  position?: string;
  itemKey: string;
  href: string;
  talkHref: string;
  /** The way on, under everything else. */
  children?: React.ReactNode;
}) {
  const { userId, note } = await followNote(itemKey);
  const { html } = withToc(renderMarkdown(piece.body, lang));
  return (
    <article className="shell pb-16">
      <ReadingProgress />
      <FollowSpread
        lang={lang}
        crumb={crumb}
        kicker={kicker}
        title={<span lang={piece.lang}>{piece.title}</span>}
        dek={<p className="m-0" lang={piece.lang}>{piece.short}</p>}
        photo={photo}
        position={position}
      >
        {!piece.translated && lang !== 'en' && <p className="article mt-4"><span className="xlate block">{t('notTranslated', lang)}</span></p>}
        {piece.stale && <StaleNote lang={lang} className="article mt-4" />}
      </FollowSpread>

      <div className="annotated mt-12 sm:mt-16">
        <div className="annot-main">
          <div className="reading-sheet rise rise-2">
            <div className="prose" lang={piece.lang} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, marginLabels(html)) }} />
          </div>

          {piece.practice && (
            <section className="follow-practice paper no-print mt-14 !rounded-surface p-6 sm:p-8" aria-labelledby="practice-h" data-follow-practice>
              <p className="kicker kicker-accent flex items-center gap-2"><Sprout size={14} aria-hidden="true" /> {pick(PIECE.tryThis, lang)}</p>
              <h2 id="practice-h" className="mt-3 text-title font-medium leading-snug" lang={piece.lang}>{piece.practice.title}</h2>
              <p className="mt-3 max-w-[60ch] text-body leading-relaxed text-[var(--ink-soft)]" lang={piece.lang}>{piece.practice.body}</p>
            </section>
          )}

          {piece.prompt && (
            <section id="notebook" className="no-print mt-12 scroll-mt-28" aria-labelledby="notebook-h">
              <h2 id="notebook-h" className="margin-kicker flex items-center gap-2"><NotebookPen size={13} aria-hidden="true" /> {pick(PIECE.notebook, lang)}</h2>
              <FollowNotebook
                lang={lang}
                userId={userId}
                itemKey={itemKey}
                initial={note}
                label={piece.prompt.label}
                hint={piece.prompt.hint}
                placeholder={piece.prompt.placeholder}
                next={href}
                joinBody={pick(PIECE.joinBody, lang)}
              />
            </section>
          )}

          <div className="no-print mt-10">
            <FollowTalk lang={lang} href={lhref(lang, talkHref)} />
          </div>

          {piece.sources.length > 0 && (
            <section className="mt-14" aria-labelledby="sources-h">
              <h2 id="sources-h" className="margin-kicker flex items-center gap-2"><BookMarked size={13} aria-hidden="true" /> {pick(PIECE.sources, lang)}</h2>
              <ul className="sources-list" lang={piece.lang}>
                {piece.sources.map((r, k) => <li key={k} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, inline.parseInline(r) as string) }} />)}
              </ul>
            </section>
          )}

          {children}
        </div>
      </div>
    </article>
  );
}
