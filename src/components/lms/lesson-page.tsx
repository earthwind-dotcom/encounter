import type { ComponentProps, ReactNode } from 'react';
import Link from 'next/link';
import { HelpCircle } from 'lucide-react';
import { lhref } from '@/lib/lang-url';
import { Land } from '@/components/land/land';
import { SceneCredit, Slab, Strand } from '@/components/land/parts';
import type { SceneName } from '@/components/land/scenes';
import { LessonReader } from './lesson-reader';
import { LessonComplete, type LessonCompleteLabels } from './lesson-complete';
import { PrintButton } from './print-button';
import type { Lang, LessonStep } from './types';

/** Every word the lesson shell shows, built once in each course's copy. */
export interface LessonPageLabels {
  /** The kicker over the lesson's question: "The question". */
  question: string;
  /** Over the outline a locked lesson shows: "In this session". */
  steps: string;
  /** Under a locked lesson's join card: "Start with Session 1, free and open". */
  start: string;
  /** "Print this session". */
  print: string;
  /** The word the guide's step markers count with in the margin ("Step"). */
  stepWord: string;
  complete: LessonCompleteLabels;
}

type ReaderProps = Omit<ComponentProps<typeof LessonReader>, 'children' | 'itemKey' | 'lang' | 'textLang' | 'returnTo'>;
type CompleteProps = Omit<ComponentProps<typeof LessonComplete>, 'labels' | 'itemKey' | 'returnTo'>;

/**
 * One lesson page for any course (F187): the header, the question, then either the locked preview
 * (outline, join card, a way to the free first lesson) or the reader with the passage, the guide on
 * its reading sheet, what follows it, the end card and print. A course's route is an adapter: it
 * reads its content, builds the labels in its copy, and fills the slots:
 *
 * - `before`  above the passage (a video or audio talk);
 * - `passage` the text, read in place (inside #passage, the rail's first stop);
 * - `aside`   between the passage and the guide (a note that the session is still an outline);
 * - `sheet`   the guide itself, on paper;
 * - `after`   between the guide and the end card (a practice check-in, a notebook, invitations).
 *
 * A server component: the actions the reader and the end card save with come in through `reader`
 * and `complete`, so nothing here imports the host app.
 */
export function LessonPage({
  lang,
  itemKey,
  textLang,
  returnTo,
  locked,
  ld,
  header,
  question,
  steps,
  gate,
  labels,
  reader,
  complete,
  beacon,
  before,
  passage,
  aside,
  sheet,
  after,
  scene,
}: {
  lang: Lang;
  itemKey: string;
  /** The language the lesson's text is in (English when it isn't translated yet). */
  textLang: Lang;
  /** Where signing in from this lesson comes back to. */
  returnTo: string;
  /** The viewer needs an account to read it: show the preview and the gate. */
  locked: boolean;
  /** Structured data for the page, rendered first. */
  ld?: ReactNode;
  header: {
    /** The course home, linked from the kicker on desktop. */
    home: { href: string; label: string };
    /** "Session 5": the kicker's lead on phones, where the numeral is hidden. */
    label: string;
    /** The rest of the kicker: the part or unit the lesson sits in. */
    kicker: ReactNode;
    /** The big number beside the title (its place in the course). */
    numeral: number;
    title: string;
    titleLang: string;
    /** The line under the title: time, passage, done. */
    meta: ReactNode;
    byline?: ReactNode;
    /** Notes under the header ("not translated yet", "the English changed"). */
    notes?: ReactNode;
  };
  question: { text: string; lang?: string };
  /** The lesson's sections, shown as a plain outline when it's locked. */
  steps: LessonStep[];
  /** The locked view: the join card, anything after it, and the free lesson to start with. */
  gate: { join: ReactNode; extra?: ReactNode; startHref: string };
  labels: LessonPageLabels;
  reader: ReaderProps;
  complete: CompleteProps;
  /** Invisible things the reader carries first (a "started" beacon). */
  beacon?: ReactNode;
  before?: ReactNode;
  passage?: ReactNode;
  aside?: ReactNode;
  sheet: ReactNode;
  after?: ReactNode;
  /** The place this lesson opens on. With one, the title and the question stand in the landscape and the text lies on paper over it. */
  scene?: SceneName;
}) {
  // On phones the byline moves out of the header: under the passage when reading, straight under the
  // header on a locked preview (where there's no passage to keep in the first screen).
  const phoneByline = header.byline && <div className="sm:hidden [&>.byline]:mt-0" data-byline-phone="">{header.byline}</div>;
  const head = (
    <header className="rise">
      <p className="kicker lg:flex lg:flex-wrap lg:items-center lg:gap-x-2">
        <Link href={lhref(lang, header.home.href)} className="kicker kicker-accent hidden hover:text-[var(--ink)] lg:inline">{header.home.label}</Link>
        <span aria-hidden="true" className="hidden text-[var(--rule-strong)] lg:inline">/</span>
        <span className="kicker-accent sm:hidden">{header.label} · </span>
        {header.kicker}
      </p>
      <div className="mt-3 flex items-start gap-5 sm:mt-5">
        <span aria-hidden="true" className="lesson-numeral hidden sm:block">{String(header.numeral).padStart(2, '0')}</span>
        <div className="min-w-0">
          <h1 className="page-title max-w-[24ch]" lang={header.titleLang}>{header.title}</h1>
          <div className="sans mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-small text-[var(--ink-soft)] sm:mt-4">{header.meta}</div>
          {/* Phones show the byline under the passage instead (below), so the scripture starts in the first screen. */}
          {header.byline && <div className="hidden sm:block">{header.byline}</div>}
        </div>
      </div>
      {header.notes}
    </header>
  );
  const ask = (
    <div className="ask rise rise-1">
      <p className="kicker kicker-accent flex items-center gap-2"><HelpCircle size={14} aria-hidden="true" /> {labels.question}</p>
      <p className="mt-3 max-w-[32ch] text-heading italic leading-[1.2] tracking-[-.01em]" lang={question.lang}>{question.text}</p>
    </div>
  );

  const start = (
    <p className="sans text-center text-small text-[var(--ink-soft)]">
      <Link href={lhref(lang, gate.startHref)} className="hit">{labels.start}</Link>
    </p>
  );
  if (locked && scene)
    return (
      <article>
        {ld}
        <Land scenes={[scene]} className="ld-lesson ld-locked">
          <div data-scene={scene} className="ld-on ld-open shell">
            {head}
            {phoneByline}
            <Slab className="ld-question" r={30}>{ask}</Slab>
            <SceneCredit scene={scene} lang={lang} />
          </div>
          <div className="ld-book shell">
            <div className="ld-paper" data-paper="">
              <StepsPreview steps={steps} label={labels.steps} textLang={textLang} />
              {gate.join}
              {gate.extra}
              {start}
            </div>
          </div>
        </Land>
      </article>
    );
  if (locked) {
    return (
      <article className="shell pb-28 pt-6 lg:pb-10 lg:pt-8">
        {ld}
        <div className="mx-auto max-w-[52rem] space-y-6">
          {head}
          {phoneByline}
          {ask}
          <StepsPreview steps={steps} label={labels.steps} textLang={textLang} />
          {gate.join}
          {gate.extra}
          {start}
        </div>
      </article>
    );
  }

  if (scene)
    return (
      <article>
        {ld}
        <Land scenes={[scene]} className="ld-lesson">
          <div data-scene={scene} className="ld-on ld-open shell">
            {head}
            <Slab className="ld-question" r={30}>{ask}</Slab>
            <nav className="ld-steps max-lg:hidden" aria-label={labels.steps}>
              <p className="ld-label" aria-hidden="true">{labels.steps}</p>
              <Strand className="ld-walk">
                {steps.slice(0, 6).map((s) => (
                  <a key={s.id} href={`#${s.id}`} data-drop="" data-r="26" className="drop"><span lang={textLang}>{s.text}</span></a>
                ))}
              </Strand>
            </nav>
            <SceneCredit scene={scene} lang={lang} />
          </div>
          <div className="ld-book shell">
            <LessonReader {...reader} itemKey={itemKey} lang={lang} textLang={textLang} returnTo={returnTo}>
              {beacon}
              <div className="ld-paper" data-paper="">
                {before}
                <div id="passage" className="scroll-mt-36">{passage}</div>
                {phoneByline}
                {aside}
                <div className="annotated">
                  <div className="annot-main reading-sheet" style={{ ['--sec-word' as string]: labels.stepWord }}>
                    {sheet}
                  </div>
                </div>
              </div>
              <div className="ld-after">
                {after}
                <LessonComplete {...complete} itemKey={itemKey} returnTo={returnTo} labels={labels.complete} />
                <p className="no-print text-center">
                  <PrintButton label={labels.print} />
                </p>
              </div>
            </LessonReader>
          </div>
        </Land>
      </article>
    );

  return (
    <article className="shell pb-28 pt-6 lg:pb-10 lg:pt-8">
      {ld}
      <LessonReader {...reader} itemKey={itemKey} lang={lang} textLang={textLang} returnTo={returnTo}>
        {beacon}
        <div className="space-y-4 sm:space-y-6">
          {head}
          {ask}
          {before}
          <div id="passage" className="scroll-mt-36">{passage}</div>
          {/* The byline on phones: who wrote the guide and who has checked it, just above that guide. */}
          {phoneByline}
          {aside}
          {/* The guide on paper; step markers, evidence labels and glosses sit in its margin when there's room. */}
          <div className="annotated">
            <div className="annot-main reading-sheet rise rise-2" style={{ ['--sec-word' as string]: labels.stepWord }}>
              {sheet}
            </div>
          </div>
          {after}
          <LessonComplete {...complete} itemKey={itemKey} returnTo={returnTo} labels={labels.complete} />
          <p className="no-print text-center">
            <PrintButton label={labels.print} />
          </p>
        </div>
      </LessonReader>
    </article>
  );
}

/** On a locked lesson: the outline of what's inside, as plain text (no links into a page you can't read). */
export function StepsPreview({ label, steps, textLang }: { label: string; steps: LessonStep[]; textLang?: string }) {
  if (!steps.length) return null;
  return (
    <section className="rise rise-2 border-t border-[var(--rule-strong)] pt-6" aria-label={label}>
      <p className="kicker">{label}</p>
      <ol lang={textLang} className="mt-4 grid list-none gap-x-8 gap-y-0 p-0 sm:grid-cols-2">
        {steps.map((s, i) => (
          <li key={s.id} className="flex items-baseline gap-3 border-t border-[var(--rule)] py-3 text-ui leading-snug text-[var(--ink-soft)]">
            <span className="mono text-micro text-[var(--accent)]">{String(i + 1).padStart(2, '0')}</span>
            {s.text}
          </li>
        ))}
      </ol>
    </section>
  );
}
