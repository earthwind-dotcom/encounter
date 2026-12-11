import Link from 'next/link';
import { ArrowRight, Compass, DoorOpen, Sunrise } from 'lucide-react';
import { Plate } from './photo';
import { ReflectionField } from './reflection-field';
import type { Photo } from '@/lib/photos';
import { pick, type Lang } from '@/lib/i18n';
import { autosaveLabels } from '@/lib/autosave-copy';
import { DOOR_IDS, DOORS, doorHref, FINISH, type DoorId } from '@/lib/finish';
import { FOLLOW, FOLLOW_HREF } from '@/lib/follow-copy';
import { lhref } from '@/lib/lang-url';

type T = Record<Lang, string>;

export interface FinishStat {
  label: string;
  value: number;
  /** "of 13", when the count has a whole. */
  total?: number;
}

const DOOR_ICON: Record<DoorId, React.ReactNode> = {
  yes: <Sunrise size={18} aria-hidden="true" />,
  'not-yet': <Compass size={18} aria-hidden="true" />,
  no: <DoorOpen size={18} aria-hidden="true" />,
};
const NUMERAL = ['i', 'ii', 'iii'];

/**
 * The end of a course: a quiet milestone, not a badge. A museum plate, what you walked (finished
 * steps and your own notes only, never answers about faith), one private reflection saved to your
 * notebook, then three doors, Yes / Not yet / No, each opening its own section of the offer page.
 * Choosing a door saves nothing.
 */
export function FinishPage({
  lang,
  kicker,
  title,
  dek,
  photo,
  stats,
  of,
  userId,
  reflection,
  then,
  open,
  more,
}: {
  lang: Lang;
  kicker: string;
  title: string;
  dek: string;
  photo?: Photo;
  stats: FinishStat[];
  of: string;
  userId: number;
  reflection: { itemKey: string; initial: string; hint: string; placeholder: string };
  /** Something they wrote at the start, read back beside the reflection (Session 1's first impression). */
  then?: { kicker: string; text: string };
  /** Steps still open, when they reached the end without finishing every one. */
  open?: { href: string; label: string }[];
  more: { href: string; title: string; body: string }[];
}) {
  const c = (k: keyof typeof FINISH) => pick(FINISH[k] as T, lang);
  // A zero is left out rather than shown as a gap to fill: this is a keepsake, not a scorecard.
  const shown = stats.filter((s, i) => i === 0 || s.value > 0);
  return (
    <div className="finish shell pb-20 pt-10 sm:pt-14">
      {/* The plate and the words, like the opening spread of a printed edition. */}
      <section className="grid items-end gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)] lg:gap-14" aria-labelledby="finish-h">
        <div className="rise min-w-0 lg:pb-6">
          <p className="kicker kicker-accent flex items-center gap-3">
            <span aria-hidden="true" className="finish-seal grid h-9 w-9 place-items-center rounded-full">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"><path className="finish-tick" d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            </span>
            {kicker}
          </p>
          <h1 id="finish-h" className="page-title mt-6 max-w-[16ch]">{title}</h1>
          <p className="dek mt-6">{dek}</p>
        </div>
        {photo && (
          <Plate
            photo={photo}
            lang={lang}
            priority
            ratio="5 / 4"
            position="50% 45%"
            sizes="(min-width: 1024px) 460px, 100vw"
            className="rise rise-1 finish-plate"
          />
        )}
      </section>

      {/* What you walked: a ruled row of figures, set like a colophon. */}
      <dl className="finish-stats rise rise-2 mt-12 grid sm:mt-16" style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))` }}>
        {shown.map((s) => (
          <div key={s.label} className="finish-stat">
            <dt className="kicker">{s.label}</dt>
            <dd className="m-0 mt-3 flex flex-wrap items-baseline gap-x-2">
              <span className="finish-figure">{s.value}</span>
              {s.total !== undefined && <span className="sans text-small text-[var(--ink-soft)]">{of} {s.total}</span>}
            </dd>
          </div>
        ))}
      </dl>
      {open && open.length > 0 && (
        <p className="sans mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-[var(--ink-soft)]">
          <span>{c('notFinished')}</span>
          {open.slice(0, 4).map((o) => (
            <Link key={o.href} href={lhref(lang, o.href)} className="font-medium">{o.label}</Link>
          ))}
        </p>
      )}

      {/* One private question, written in the margin of the edition. */}
      <section className={`mt-14 grid gap-6 ${then ? 'lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)] lg:gap-12' : 'max-w-[760px]'}`} aria-label={c('changedLabel')}>
        {then && (
          <figure className="finish-then m-0 self-start">
            <figcaption className="kicker">{then.kicker}</figcaption>
            <blockquote className="mt-3 whitespace-pre-line text-body italic leading-relaxed text-[var(--ink-soft)]">{then.text}</blockquote>
          </figure>
        )}
        <div className="paper notebook-sheet relative !rounded-surface p-5 pl-8 sm:p-8 sm:pl-14">
          <ReflectionField
            itemKey={reflection.itemKey}
            userId={userId}
            initial={reflection.initial}
            label={c('changedLabel')}
            hint={reflection.hint}
            placeholder={reflection.placeholder}
            privacy={c('privacy')}
            autosave={autosaveLabels(lang)}
          />
        </div>
      </section>

      {/* Three doors. Equal weight, no default, nothing recorded. */}
      <section className="mt-16 sm:mt-20" aria-labelledby="doors-h">
        <p className="kicker kicker-accent">{c('doorsKicker')}</p>
        <h2 id="doors-h" className="mt-2 text-heading font-medium leading-tight tracking-[-.012em]">{c('doorsTitle')}</h2>
        <p className="dek mt-3 !text-ui">{c('doorsBody')}</p>
        <ul className="mt-8 grid list-none gap-4 p-0 md:grid-cols-3">
          {DOOR_IDS.map((id, i) => (
            <li key={id}>
              <Link href={lhref(lang, doorHref(id))} className="finish-door paper lift group flex h-full flex-col gap-4 rounded-surface p-6 text-[var(--ink)]" data-door={id}>
                <span className="flex items-center justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)]">{DOOR_ICON[id]}</span>
                  <span aria-hidden="true" className="mono text-micro tracking-[.18em] text-[var(--faint)]">{NUMERAL[i]}</span>
                </span>
                <span className="text-title font-medium leading-snug">{pick(DOORS[id].label, lang)}</span>
                <span className="sans text-small leading-relaxed text-[var(--ink-soft)]">{pick(DOORS[id].body, lang)}</span>
                <ArrowRight size={17} aria-hidden="true" className="mt-auto text-[var(--accent)] transition-transform group-hover:translate-x-1" />
              </Link>
            </li>
          ))}
        </ul>
        {/* Already said yes, here or before: After the yes is one quiet link away, never a default. */}
        <p className="sans mt-6 text-small text-[var(--ink-soft)]">
          {pick(FINISH.alreadyYes as T, lang)}{' '}
          <Link href={lhref(lang, FOLLOW_HREF)} className="font-medium" data-follow-link>{pick(FOLLOW.name, lang)}</Link>
        </p>
      </section>

      <section className="mt-14 border-t border-[var(--rule-strong)] pt-8" aria-labelledby="more-h">
        <h2 id="more-h" className="kicker">{c('keepGoing')}</h2>
        <ul className="mt-4 grid list-none gap-x-10 gap-y-5 p-0 sm:grid-cols-3">
          {more.map((m) => (
            <li key={m.href + m.title}>
              <Link href={lhref(lang, m.href)} className="group block text-[var(--ink)]">
                <span className="flex items-center gap-1.5 text-body font-medium leading-snug">
                  {m.title} <ArrowRight size={15} aria-hidden="true" className="text-[var(--accent)] transition-transform group-hover:translate-x-0.5" />
                </span>
                <span className="sans mt-1 block text-small leading-relaxed text-[var(--ink-soft)]">{m.body}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="sans mt-10 text-small">
          <Link href={lhref(lang, '/')}>{c('home')}</Link>
        </p>
      </section>
    </div>
  );
}
