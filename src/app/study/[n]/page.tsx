import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookOpen, Clock, HelpCircle, NotebookPen, Timer } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { renderMarkdown } from '@/lib/content';
import { getCurrentUser, requireMember } from '@/lib/session';
import { completedKeys } from '@/lib/learner';
import { getDb } from '@/lib/db';
import { EXAMPLE_PASSAGE, getLesson, getLessons, lessonKey, STUDY_PARTS, studyModules } from '@/lib/study';
import { currentStudy, getEntries, SUGGESTED_PASSAGES } from '@/lib/notebook';
import { getPassage, parseRefs } from '@/lib/bible';
import { pick, t } from '@/lib/i18n';
import { withToc } from '@/lib/toc';
import { ReadingProgress } from '@/components/reading';
import { CourseOutline } from '@/components/lms/course-outline';
import { LessonSteps } from '@/components/lms/lesson-steps';
import { LessonComplete } from '@/components/lms/lesson-complete';
import { PassageReader } from '@/components/lms/passage-reader';
import { PrintButton } from '@/components/lms/print-button';
import { NotebookFields } from '@/components/notebook/notebook-fields';
import { PassagePicker } from '@/components/notebook/passage-picker';
import { STUDY_COPY as C } from '../copy';

export function generateStaticParams() {
  return getLessons().map((l) => ({ n: String(l.n) }));
}

export async function generateMetadata({ params }: { params: Promise<{ n: string }> }): Promise<Metadata> {
  const lang = await getLang();
  const l = getLesson(Number((await params).n), lang);
  return l ? { title: `${pick(C.lesson, lang)} ${l.n}: ${l.title} · ${pick(C.course, lang)}`, description: l.question } : {};
}

const verses = (ref: string) => {
  const r = parseRefs(ref)[0];
  return r ? getPassage(r, 80) : [];
};

export default async function LessonPage({ params }: { params: Promise<{ n: string }> }) {
  const n = Number((await params).n);
  await requireMember(`/study/${n}`);
  const lang = await getLang();
  const l = getLesson(n, lang);
  if (!l) notFound();
  const all = getLessons(lang);
  const textLang = l.translated ? lang : 'en';
  const prev = all.find((x) => x.n === n - 1);
  const next = all.find((x) => x.n === n + 1);
  const user = await getCurrentUser();
  const db = await getDb();
  const [done, study] = await Promise.all([
    user ? completedKeys(user.id) : Promise.resolve(new Set<string>()),
    user ? currentStudy(db, user.id) : Promise.resolve(null),
  ]);
  const entries = user && study ? await getEntries(db, user.id, study.id) : {};
  const key = lessonKey(n);
  const label = (x: { n: number }) => `${pick(C.lesson, lang)} ${x.n}`;

  // Code blocks (worked outlines) scroll sideways on phones, so they take keyboard focus too.
  const { html, toc } = withToc(renderMarkdown(l.body, textLang).replace(/<pre>/g, '<pre tabindex="0">'));
  if (l.notebook.length) toc.push({ id: 'notebook', text: pick(C.yourNotebook, lang) });

  const passages = [
    { label: `${EXAMPLE_PASSAGE} · ${pick(C.example, lang)}`, verses: verses(EXAMPLE_PASSAGE) },
    ...(study && study.passage !== EXAMPLE_PASSAGE ? [{ label: `${study.passage} · ${pick(C.yours, lang)}`, verses: verses(study.passage) }] : []),
  ].filter((p) => p.verses.length);

  return (
    <article className="shell pb-28 pt-8 lg:pb-10" lang={textLang}>
      <ReadingProgress />
      <div className="grid gap-8 lg:grid-cols-[290px_minmax(0,1fr)] lg:gap-10">
        <aside className="no-print space-y-4 lg:sticky lg:top-24 lg:self-start">
          <CourseOutline
            key={key}
            modules={studyModules(lang, done, all)}
            currentId={key}
            labels={{ outline: pick(C.course, lang), done: pick(C.done, lang), of: pick(C.of, lang), minutes: 'min', show: pick(C.show, lang), hide: pick(C.hide, lang) }}
          />
          {study && (
            <Link href="/study/notebook" className="glass lift hidden items-center gap-3 rounded-[20px] p-4 text-[var(--ink)] lg:flex">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"><NotebookPen size={18} /></span>
              <span className="min-w-0">
                <span className="kicker">{pick(C.yourNotebook, lang)}</span>
                <span className="block truncate text-[.98rem] font-medium">{study.passage}</span>
              </span>
            </Link>
          )}
        </aside>

        <div className="min-w-0 space-y-6">
          <div className="rise pt-2">
            <p className="kicker flex flex-wrap items-center gap-2">
              <Link href="/study" className="kicker kicker-accent hover:text-[var(--ink)]">{pick(C.course, lang)}</Link>
              <span aria-hidden="true" className="text-[var(--rule-strong)]">/</span>
              <span>{pick(STUDY_PARTS[l.part], lang)}</span>
            </p>
            <div className="mt-5 flex items-start gap-5">
              <span aria-hidden="true" className="lesson-numeral hidden sm:block">{String(n).padStart(2, '0')}</span>
              <div className="min-w-0">
                <h1 className="page-title max-w-[24ch]">{l.title}</h1>
                <p className="sans mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[.84rem] text-[var(--ink-soft)]">
                  <span className="inline-flex items-center gap-1.5"><Clock size={14} /> {l.minutes} {pick(C.minRead, lang)}</span>
                  {l.doTime && <span className="inline-flex items-center gap-1.5"><Timer size={14} /> {l.doTime} {pick(C.onYours, lang)}</span>}
                  <span className="inline-flex items-center gap-1.5"><BookOpen size={14} /> {l.step}</span>
                  {done.has(key) && <span className="pill pill-ok">{pick(C.completed, lang)}</span>}
                </p>
              </div>
            </div>
            {!l.translated && <p className="article mt-4"><span className="xlate block">{t('notTranslated', lang)}</span></p>}
          </div>

          <div className="glass-strong rise rise-1 relative overflow-hidden !rounded-[24px] p-6 sm:p-8">
            <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-[radial-gradient(closest-side,var(--dawn-2),transparent)] blur-xl" />
            <p className="kicker kicker-accent relative flex items-center gap-2"><HelpCircle size={14} /> {pick(C.question, lang)}</p>
            <p className="relative mt-3 max-w-[30ch] text-[clamp(1.4rem,1.1rem+1.2vw,2rem)] italic leading-[1.2] tracking-[-.01em]">{l.question}</p>
          </div>

          <PassageReader
            passages={passages}
            labels={{ title: pick(C.readText, lang), translation: 'World English Bible', readAll: pick(C.readAll, lang), fold: pick(C.fold, lang) }}
          />

          <LessonSteps steps={toc} label={pick(C.inThisLesson, lang)} />

          <div className="glass rise rise-2 rounded-[24px] p-6 sm:p-10">
            <div className="prose lesson-prose" dangerouslySetInnerHTML={{ __html: html }} />
          </div>

          {l.notebook.length > 0 && (
            <section id="notebook" className="glass-strong notebook-sheet scroll-mt-36 relative overflow-hidden !rounded-[24px] p-6 pl-12 sm:p-9 sm:pl-14" aria-labelledby="notebook-h">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="kicker kicker-accent flex items-center gap-2"><NotebookPen size={14} /> {pick(C.yourNotebook, lang)}</p>
                  <h2 id="notebook-h" className="mt-1.5 text-[1.45rem] font-medium leading-tight">
                    {study ? `${l.step}: ${study.passage}` : pick(C.pickFirst, lang)}
                  </h2>
                  {study && <p className="sans mt-1 text-[.84rem] text-[var(--ink-soft)]">{pick(C.autosave, lang)}</p>}
                </div>
                {study && <Link href="/study/notebook" className="btn btn-ghost btn-sm no-print">{pick(C.openNotebook, lang)}</Link>}
              </div>
              {study ? (
                <NotebookFields
                  studyId={study.id}
                  fields={l.notebook}
                  initial={entries}
                  labels={{ saving: pick(C.saving, lang), saved: pick(C.saved, lang), error: pick(C.saveError, lang) }}
                />
              ) : (
                <>
                  <p className="mb-5 max-w-[60ch] text-[1rem] leading-relaxed text-[var(--ink-soft)]">{pick(C.pickWhy, lang)}</p>
                  <PassagePicker
                    suggestions={SUGGESTED_PASSAGES.map((p) => ({ ref: p.ref, title: pick(p.title, lang) }))}
                    labels={{ suggested: pick(C.suggested, lang), other: pick(C.other, lang), placeholder: pick(C.placeholder, lang), start: pick(C.start, lang), invalid: pick(C.invalid, lang), recommended: pick(C.recommended, lang) }}
                    compact
                  />
                </>
              )}
            </section>
          )}

          <LessonComplete
            itemKey={key}
            signedIn={!!user}
            initialDone={done.has(key)}
            prev={prev && { href: `/study/${prev.n}`, title: prev.title, label: label(prev) }}
            next={next && { href: `/study/${next.n}`, title: next.title, label: label(next) }}
            lessonLabel={label(l)}
            finishHref="/study/notebook"
            returnTo={`/study/${n}`}
            labels={{
              complete: pick(C.markComplete, lang),
              completeContinue: pick(C.completeContinue, lang),
              completed: pick(C.completed, lang),
              undo: pick(C.completed, lang),
              signInToTrack: pick(C.signIn, lang),
              endOf: pick(C.endOf, lang),
              finished: pick(C.finished, lang),
              finishedHint: pick(C.finishedHint, lang),
              next: pick(C.next, lang),
              prev: pick(C.prev, lang),
            }}
          />

          <p className="no-print text-center">
            <PrintButton label={pick(C.print, lang)} />
          </p>
        </div>
      </div>
    </article>
  );
}
