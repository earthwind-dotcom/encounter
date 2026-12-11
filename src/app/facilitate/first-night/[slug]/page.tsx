import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, BookMarked, Clock, Sprout, Square } from 'lucide-react';
import { requireFacilitator, requireMember } from '@/lib/session';
import { completedKeys, learnerState } from '@/lib/learner';
import { getLang } from '@/lib/lang';
import { pick, t } from '@/lib/i18n';
import { PHOTOS, type Photo } from '@/lib/photos';
import { renderMarkdown } from '@/lib/content';
import { getFirstNight } from '@/lib/first-night';
import { FIRST_NIGHT_HREF, FIRST_NIGHT_SUMMARY_HREF, FN, firstNightHref, firstNightKey } from '@/lib/first-night-copy';
import { FollowSpread } from '@/components/follow/follow-parts';
import { JourneyTrack } from '@/components/lms/journey-track';
import { LearnerTools } from '@/components/learner-tools';
import { ReadingProgress } from '@/components/reading';
import { StaleNote } from '@/components/stale-note';
import { lhref, localizeLinks } from '@/lib/lang-url';

/** A plate for each piece, from the photographs the site already credits. */
const PLATE: Record<string, { photo?: Photo; position: string }> = {
  'the-night': { photo: PHOTOS.study, position: '50% 55%' },
  'not-the-expert': { photo: PHOTOS.course, position: '50% 55%' },
  'hard-questions': { photo: PHOTOS.questionsPage, position: '50% 50%' },
  'when-it-hurts': { photo: PHOTOS.invite, position: '50% 60%' },
  inviting: { photo: PHOTOS.about, position: '50% 50%' },
  'after-the-night': { photo: PHOTOS.hero, position: '50% 50%' },
};

export function generateStaticParams() {
  return getFirstNight('en').map((p) => ({ slug: p.slug }));
}
// Only the pieces that exist; the real 404 comes from notFound() (see tests/seo.test.ts).
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lang = await getLang();
  const p = getFirstNight(lang).find((x) => x.slug === slug);
  return p ? { title: `${p.title} (${pick(FN.name, lang)})`, robots: { index: false } } : { robots: { index: false } };
}

/**
 * One piece of Before your first night (F125): short, with a checklist, one thing to try with the
 * team, an "I've done this" mark, and the material it was built from.
 */
export default async function FirstNightPiece({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lang = await getLang();
  const all = getFirstNight(lang);
  const i = all.findIndex((x) => x.slug === slug);
  if (i < 0) notFound();
  const href = firstNightHref(slug);
  await requireMember(href);
  const me = await requireFacilitator();
  const piece = all[i];
  const next = all[i + 1];
  const plate = PLATE[slug] ?? { position: '50% 50%' };
  const [done, tools] = await Promise.all([completedKeys(me.id), learnerState(firstNightKey(slug), lang)]);
  const html = renderMarkdown(piece.body, piece.lang);

  return (
    <article className="shell pb-16">
      <ReadingProgress />
      <FollowSpread
        lang={lang}
        crumb={{ href: lhref(lang, FIRST_NIGHT_HREF), label: pick(FN.name, lang) }}
        kicker={`${pick(FN.step, lang)} ${i + 1} ${pick(FN.of, lang)} ${all.length}`}
        title={<span lang={piece.lang}>{piece.title}</span>}
        dek={<p className="m-0" lang={piece.lang}>{piece.short}</p>}
        photo={plate.photo}
        position={plate.position}
      >
        <p className="sans mt-5 inline-flex items-center gap-1.5 text-small text-[var(--ink-soft)]">
          <Clock size={14} aria-hidden="true" className="text-[var(--faint)]" /> {piece.minutes} {pick(FN.minutes, lang)}
        </p>
        {!piece.translated && lang !== 'en' && <p className="article mt-4"><span className="xlate block">{t('notTranslated', lang)}</span></p>}
        {piece.stale && <StaleNote lang={lang} className="article mt-4" />}
      </FollowSpread>

      <div className="glass no-print mt-10 rounded-surface p-4 sm:p-5">
        <JourneyTrack
          lang={lang}
          status={{ done: t('statusDone', lang), next: t('statusNext', lang) }}
          label={pick(FN.label, lang)}
          nextId={slug}
          modules={[
            {
              id: 'first-night',
              badge: '',
              title: pick(FN.name, lang),
              lessons: all.map((p, k) => ({ id: p.slug, n: k + 1, href: firstNightHref(p.slug), title: p.title, done: done.has(firstNightKey(p.slug)) })),
            },
          ]}
        />
      </div>

      <div className="annotated mt-12 sm:mt-14">
        <div className="annot-main">
          <div className="reading-sheet rise rise-2">
            <div className="prose" lang={piece.lang} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, html) }} />
          </div>

          <section className="leader-checklist paper mt-12 !rounded-surface p-6 sm:p-8" aria-labelledby="checklist-h" data-checklist>
            <h2 id="checklist-h" className="kicker kicker-accent">{pick(FN.checklist, lang)}</h2>
            <ul className="mt-4 grid list-none gap-3 p-0" lang={piece.lang}>
              {piece.checklist.map((c) => (
                <li key={c} className="flex gap-3 text-body leading-snug">
                  <Square size={18} aria-hidden="true" className="mt-[.2em] shrink-0 text-[var(--accent)]" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="follow-practice paper mt-6 !rounded-surface p-6 sm:p-8" aria-labelledby="try-h" data-try>
            <p className="kicker kicker-accent flex items-center gap-2 !text-[var(--ok)]"><Sprout size={14} aria-hidden="true" /> {pick(FN.tryIt, lang)}</p>
            <h2 id="try-h" className="mt-3 text-title font-medium leading-snug" lang={piece.lang}>{piece.tryIt.title}</h2>
            <p className="mt-3 max-w-[60ch] text-body leading-relaxed text-[var(--ink-soft)]" lang={piece.lang}>{piece.tryIt.body}</p>
            {piece.tryIt.href && (
              <Link href={lhref(lang, piece.tryIt.href)} className="btn btn-ghost btn-sm no-print mt-4 min-h-11">
                {piece.tryIt.link} <ArrowRight size={14} aria-hidden="true" />
              </Link>
            )}
          </section>

          <div className="mt-6" data-mark-done>
            <LearnerTools {...tools} notes={false} returnTo={href} labels={{ ...tools.labels, markDone: pick(FN.markDone, lang), done: pick(FN.done, lang) }} />
          </div>

          {piece.from.length > 0 && (
            <section className="mt-12" aria-labelledby="from-h">
              <h2 id="from-h" className="margin-kicker flex items-center gap-2"><BookMarked size={13} aria-hidden="true" /> {pick(FN.builtFrom, lang)}</h2>
              <ul className="sources-list" lang={piece.lang}>
                {piece.from.map((f) => (
                  <li key={f.href + f.label}><Link href={lhref(lang, f.href)}>{f.label}</Link></li>
                ))}
              </ul>
            </section>
          )}

          <nav aria-label={pick(FN.name, lang)} className="no-print mt-14 grid gap-6 border-t border-[var(--rule-strong)] pt-7 sm:grid-cols-2">
            {next ? (
              <Link href={lhref(lang, firstNightHref(next.slug))} className="group block text-[var(--ink)]" data-next-piece>
                <span className="margin-kicker block">{pick(FN.next, lang)}</span>
                <span className="block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)]" lang={next.lang}>{next.title}</span>
                <ArrowRight size={16} aria-hidden="true" className="mt-2 text-[var(--accent)] transition-transform group-hover:translate-x-1" />
              </Link>
            ) : (
              <Link href={lhref(lang, FIRST_NIGHT_SUMMARY_HREF)} className="group block text-[var(--ink)]" data-next-piece>
                <span className="margin-kicker block">{pick(FN.finishKicker, lang)}</span>
                <span className="block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)]">{pick(FN.summaryTitle, lang)}</span>
                <ArrowRight size={16} aria-hidden="true" className="mt-2 text-[var(--accent)] transition-transform group-hover:translate-x-1" />
              </Link>
            )}
            <Link href={lhref(lang, FIRST_NIGHT_HREF)} className="group block text-[var(--ink)]">
              <span className="margin-kicker block">{pick(FN.name, lang)}</span>
              <span className="block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)]">{pick(FN.back, lang)}</span>
              <ArrowRight size={16} aria-hidden="true" className="mt-2 text-[var(--accent)] transition-transform group-hover:translate-x-1" />
            </Link>
          </nav>
        </div>
      </div>
    </article>
  );
}
