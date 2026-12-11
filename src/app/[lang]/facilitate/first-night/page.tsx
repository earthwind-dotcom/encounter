import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Printer, UsersRound } from 'lucide-react';
import { requireFacilitator, requireMember } from '@/lib/session';
import { completedKeys } from '@/lib/learner';
import { getLang } from '@/lib/lang';
import { pick, t } from '@/lib/i18n';
import { PHOTOS } from '@/lib/photos';
import { getFirstNight } from '@/lib/first-night';
import { FIRST_NIGHT_HREF, FIRST_NIGHT_PARTS, FIRST_NIGHT_SUMMARY_HREF, FN, firstNightHref, trackStates, type FirstNightPart } from '@/lib/first-night-copy';
import { CoursePath, PathHero, PathSummary, type PathPart } from '@/components/path/course-path';
import { IconTile } from '@/components/ui';
import { lhref } from '@/lib/lang-url';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return { title: `${pick(FN.name, lang)} (${t('desk', lang)})`, robots: { index: false } };
}

/**
 * Before your first night (F125): the leaders' short track, as one path. Six pieces in two parts,
 * a finish card that leads to the one-page summary, and each leader's own "I've done this" marks.
 */
export default async function FirstNight() {
  await requireMember(FIRST_NIGHT_HREF);
  const me = await requireFacilitator();
  const lang = await getLang();
  const pieces = getFirstNight(lang);
  const done = await completedKeys(me.id);
  const states = trackStates(pieces.map((p) => p.slug), done);
  const doneN = pieces.filter((p) => states[p.slug] === 'done').length;

  const parts: PathPart[] = (Object.keys(FIRST_NIGHT_PARTS) as FirstNightPart[])
    .map((part) => ({
      id: part,
      badge: FIRST_NIGHT_PARTS[part].badge,
      title: pick(FIRST_NIGHT_PARTS[part].title, lang),
      question: pick(FIRST_NIGHT_PARTS[part].q, lang),
      stops: pieces
        .map((p, i) => ({ p, n: i + 1 }))
        .filter(({ p }) => p.part === part)
        .map(({ p, n }) => ({
          n,
          href: firstNightHref(p.slug),
          title: p.title,
          question: p.question,
          state: states[p.slug],
          locked: false,
          inEnglish: lang !== 'en' && !p.translated ? t('inEnglish', lang) : undefined,
          time: `${p.minutes} ${pick(FN.minutes, lang)}`,
          practice: { label: pick(FN.tryIt, lang), text: p.tryIt.title, icon: 'sprout' as const },
        })),
    }))
    .filter((p) => p.stops.length);

  return (
    <div className="shell pb-16">
      <PathHero
        kicker={
          <>
            <Link href={lhref(lang, '/facilitate')} className="kicker kicker-accent hover:text-[var(--ink)]">{t('desk', lang)}</Link>
            <span aria-hidden="true" className="mx-2 text-[var(--rule-strong)]">/</span>
            <span className="text-[var(--ink-soft)]">{pick(FN.kicker, lang)}</span>
          </>
        }
        title={pick(FN.title, lang)}
        dek={pick(FN.dek, lang)}
        dekShort={pick(FN.dekShort, lang)}
        photo={PHOTOS.study}
        position="50% 60%"
        lang={lang}
        summary={
          <PathSummary
            member
            done={doneN}
            total={pieces.length}
            progressLabel={`${doneN} ${pick(FN.of, lang)} ${pieces.length} ${pick(FN.stepsDone, lang)}`}
            facts={[pick(FN.about25, lang), pick(FN.privateMark, lang)]}
          />
        }
      />

      <div className="mt-10 grid gap-10 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-12">
        <div className="min-w-0">
          <CoursePath
            kind="track"
            parts={parts}
            member
            lang={lang}
            label={pick(FN.label, lang)}
            finish={{ href: FIRST_NIGHT_SUMMARY_HREF, title: pick(FN.summaryTitle, lang), body: pick(FN.summaryBody, lang) }}
          />
        </div>
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <section className="paper p-5" aria-labelledby="fn-team">
            <IconTile><UsersRound size={19} /></IconTile>
            <h2 id="fn-team" className="mt-4 text-title font-medium leading-snug">{pick(FN.team, lang)}</h2>
            <p className="sans mt-2 text-small leading-relaxed text-[var(--ink-soft)]">{pick(FN.teamBody, lang)}</p>
          </section>
          <Link href={lhref(lang, FIRST_NIGHT_SUMMARY_HREF)} className="paper lift group flex items-center gap-4 p-5 text-[var(--ink)]">
            <IconTile><Printer size={19} /></IconTile>
            <span className="min-w-0 flex-1">
              <span className="kicker block">{pick(FN.finishKicker, lang)}</span>
              <span className="block font-medium group-hover:text-[var(--accent-ink)]">{pick(FN.summaryLink, lang)}</span>
            </span>
            <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-[var(--accent)] transition-transform group-hover:translate-x-1" />
          </Link>
        </aside>
      </div>
    </div>
  );
}
