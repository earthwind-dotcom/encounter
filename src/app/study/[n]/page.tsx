import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookOpen, Clock, HelpCircle, NotebookPen, Timer } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { renderMarkdown } from '@/lib/content';
import { pageAccess } from '@/lib/session';
import { withLocks } from '@/lib/access';
import { JoinPanel, StepsPreview } from '@/components/member-gate';
import { completedKeys, noteVisit } from '@/lib/learner';
import { getDb } from '@/lib/db';
import { getLesson, getLessons, lessonKey, STUDY_PARTS, studyModules } from '@/lib/study';
import { currentStudy, getEntries, SUGGESTED_PASSAGES } from '@/lib/notebook';
import { pick, t } from '@/lib/i18n';
import { withToc } from '@/lib/toc';
import { ReadingProgress } from '@/components/reading';
import { marginLabels, STEP_WORD } from '@/lib/annotate';
import { CourseOutline } from '@/components/lms/course-outline';
import { LessonSteps } from '@/components/lms/lesson-steps';
import { LessonComplete } from '@/components/lms/lesson-complete';
import { WordReader } from '@/components/word-study/word-reader';
import { PrintButton } from '@/components/lms/print-button';
import { NotebookFields } from '@/components/notebook/notebook-fields';
import { autosaveLabels } from '@/lib/autosave-copy';
import { PassagePicker } from '@/components/notebook/passage-picker';
import { STUDY_COPY as C } from '../copy';
import { localizeRef } from '@/lib/bible';
import { readerLabels, readerPassage } from '../word-reader-data';
import { seo } from '@/lib/seo';
import { isGatedView } from '@/lib/seo-server';

export function generateStaticParams() {
  return getLessons().map((l) => ({ n: String(l.n) }));
}

// Only the pages that exist. These routes read the language cookie, so they render per request and
// Next applies this only if they become static; the real 404 comes from notFound(), which runs
// before anything streams now that the root loading.tsx is gone (tests/seo.test.ts).
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ n: string }> }): Promise<Metadata> {
  const lang = await getLang();
  const l = getLesson(Number((await params).n), lang);
  if (!l) return {};
  const path = `/study/${l.n}`;
  const title = `${pick(C.lesson, lang)} ${l.n}: ${l.title} · ${pick(C.course, lang)}`;
  return { title, description: l.question, ...seo(path, lang, { title, description: l.question, type: 'article', gated: await isGatedView(path) }) };
}

/** The lessons about words open the passage in word-study mode. */
const WORD_LESSONS = new Set([7, 8]);

export default async function LessonPage({ params }: { params: Promise<{ n: string }> }) {
  const n = Number((await params).n);
  const lang = await getLang();
  const l = getLesson(n, lang);
  if (!l) notFound();
  const all = getLessons(lang);
  const textLang = l.translated ? lang : 'en';
  const prev = all.find((x) => x.n === n - 1);
  const next = all.find((x) => x.n === n + 1);
  // Lesson 1 is open to anyone; the rest show their title, question and outline above the gate.
  const { user, locked } = await pageAccess(`/study/${n}`);
  const db = await getDb();
  const [done, study] = await Promise.all([
    user ? completedKeys(user.id) : Promise.resolve(new Set<string>()),
    user ? currentStudy(db, user.id) : Promise.resolve(null),
  ]);
  const entries = user && study ? await getEntries(db, user.id, study.id) : {};
  const key = lessonKey(n);
  if (user && !locked) await noteVisit(user.id, key);
  const label = (x: { n: number }) => `${pick(C.lesson, lang)} ${x.n}`;

  // Code blocks (worked outlines) scroll sideways on phones, so they take keyboard focus too.
  const { html, toc } = withToc(renderMarkdown(l.body, textLang).replace(/<pre>/g, '<pre tabindex="0">'));
  if (l.notebook.length) toc.push({ id: 'notebook', text: pick(C.yourNotebook, lang) });

  const passages = [
    readerPassage(l.example, `${l.example} · ${pick(C.example, lang)}`, lang),
    study && study.passage !== l.example ? readerPassage(study.passage, `${study.passage} · ${pick(C.yours, lang)}`, lang) : null,
  ].filter((p) => p !== null);

  return (
    <article className="shell pb-28 pt-8 lg:pb-10">
      <ReadingProgress />
      <div className="grid gap-8 lg:grid-cols-[290px_minmax(0,1fr)] lg:gap-10">
        <aside className="no-print space-y-4 lg:sticky lg:top-24 lg:self-start">
          <CourseOutline
            key={key}
            modules={withLocks(studyModules(lang, done, all), !!user)}
            currentId={key}
            labels={{ outline: pick(C.course, lang), done: pick(C.done, lang), of: pick(C.of, lang), minutes: 'min', show: pick(C.show, lang), hide: pick(C.hide, lang), locked: t('freeAccountNeeded', lang) }}
          />
          {study && (
            <Link href="/study/notebook" className="paper lift hidden items-center gap-3 rounded-surface p-4 text-[var(--ink)] lg:flex">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]"><NotebookPen size={18} /></span>
              <span className="min-w-0">
                <span className="kicker">{pick(C.yourNotebook, lang)}</span>
                <span className="block truncate text-ui font-medium">{study.passage}</span>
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
                <h1 lang={lang} className="page-title max-w-[24ch]">{l.title}</h1>
                <p className="sans mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-small text-[var(--ink-soft)]">
                  <span className="inline-flex items-center gap-1.5"><Clock size={14} /> {l.minutes} {pick(C.minRead, lang)}</span>
                  {l.doTime && <span className="inline-flex items-center gap-1.5"><Timer size={14} /> {l.doTime} {pick(C.onYours, lang)}</span>}
                  <span className="inline-flex items-center gap-1.5"><BookOpen size={14} /> {l.step}</span>
                  {done.has(key) && <span className="pill pill-ok">{pick(C.completed, lang)}</span>}
                </p>
              </div>
            </div>
            {!l.translated && <p className="article mt-4"><span className="xlate block">{t('notTranslated', lang)}</span></p>}
          </div>

          <div className="ask rise rise-1">
            <p className="kicker kicker-accent flex items-center gap-2"><HelpCircle size={14} aria-hidden="true" /> {pick(C.question, lang)}</p>
            <p className="mt-3 max-w-[32ch] text-heading italic leading-[1.2] tracking-[-.01em]">{l.question}</p>
          </div>

          {locked ? (
            <>
              <StepsPreview steps={toc} label={pick(C.inThisLesson, lang)} />
              <JoinPanel
                lang={lang}
                next={`/study/${n}`}
                title={`${pick(C.lesson, lang)} ${n} ${pick({ en: 'is free with an account', es: 'es gratis con una cuenta', pt: 'é grátis com uma conta' }, lang)}`}
                body={pick({ en: 'Lesson 1 is open to anyone. A free account opens every other lesson and your study notebook, which saves as you go and stays private to you: stored on our server, never shared. No mailing list.', es: 'La lección 1 está abierta para todos. Una cuenta gratis abre todas las demás y tu cuaderno de estudio, que se guarda solo y es privado: se guarda en nuestro servidor y nunca se comparte. Sin listas de correo.', pt: 'A lição 1 é aberta a todos. Uma conta grátis abre todas as outras e seu caderno de estudo, que salva sozinho e é privado: fica no nosso servidor e nunca é compartilhado. Sem lista de e-mails.' }, lang)}
              />
              <p className="sans text-center text-small text-[var(--ink-soft)]">
                <Link href="/study/1">{pick({ en: 'Start with Lesson 1, free and open', es: 'Empieza con la lección 1, abierta y gratis', pt: 'Comece pela lição 1, aberta e grátis' }, lang)}</Link>
              </p>
            </>
          ) : (
          <>
          <WordReader
            passages={passages}
            labels={readerLabels(lang, { title: pick(C.readText, lang), readAll: pick(C.readAll, lang), fold: pick(C.fold, lang) })}
            defaultMode={WORD_LESSONS.has(n) ? 'study' : 'read'}
            studyId={study?.id ?? null}
            startHref="/study/notebook"
            textLang={textLang}
          />

          <LessonSteps steps={toc} label={pick(C.inThisLesson, lang)} track={user ? { itemKey: key, lang } : undefined} />

          {/* The guide on paper; step markers and evidence labels sit in its margin when there's room. */}
          <div className="annotated">
            <div className="annot-main reading-sheet rise rise-2" style={{ ['--sec-word' as string]: STEP_WORD[lang] }}>
              <div className="prose lesson-prose" lang={textLang} dangerouslySetInnerHTML={{ __html: marginLabels(html) }} />
            </div>
          </div>

          {l.notebook.length > 0 && !user && (
            <JoinPanel
              id="notebook"
              lang={lang}
              next={`/study/${n}`}
              className="scroll-mt-36"
              title={pick({ en: 'Your notebook is free. You just need an account.', es: 'Tu cuaderno es gratis. Solo necesitas una cuenta.', pt: 'Seu caderno é grátis. Você só precisa de uma conta.' }, lang)}
              body={pick({ en: 'Each lesson ends with a step to try on a passage you choose, in a notebook that saves as you go. Private to you: stored on our server, never shared. No mailing list.', es: 'Cada lección termina con un paso para probar en un pasaje que eliges, en un cuaderno que se guarda solo. Privado: se guarda en nuestro servidor y nunca se comparte. Sin listas de correo.', pt: 'Cada lição termina com um passo para testar numa passagem que você escolhe, num caderno que salva sozinho. Privado: fica no nosso servidor e nunca é compartilhado. Sem lista de e-mails.' }, lang)}
            />
          )}

          {l.notebook.length > 0 && user && (
            <section id="notebook" className="paper notebook-sheet scroll-mt-36 relative overflow-hidden !rounded-surface p-5 pl-8 sm:p-9 sm:pl-14" aria-labelledby="notebook-h">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="kicker kicker-accent flex items-center gap-2"><NotebookPen size={14} /> {pick(C.yourNotebook, lang)}</p>
                  <h2 id="notebook-h" className="mt-1.5 text-title font-medium leading-tight">
                    {study ? `${l.step}: ${study.passage}` : pick(C.pickFirst, lang)}
                  </h2>
                  {study && <p className="sans mt-1 text-small text-[var(--ink-soft)]">{pick(C.autosave, lang)}</p>}
                </div>
                {study && <Link href="/study/notebook" className="btn btn-ghost btn-sm no-print">{pick(C.openNotebook, lang)}</Link>}
              </div>
              {study ? (
                <NotebookFields
                  userId={user.id}
                  studyId={study.id}
                  fields={l.notebook}
                  initial={entries}
                  autosave={autosaveLabels(lang)}
                  labels={{ indent: pick(C.indent, lang), outdent: pick(C.outdent, lang), tabHint: pick(C.tabHint, lang) }}
                />
              ) : (
                <>
                  <p className="mb-5 max-w-[60ch] text-ui leading-relaxed text-[var(--ink-soft)]">{pick(C.pickWhy, lang)}</p>
                  <PassagePicker
                    suggestions={SUGGESTED_PASSAGES.map((p) => ({ ref: localizeRef(p.ref, lang), title: pick(p.title, lang) }))}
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
              saveError: pick(C.progressError, lang),
              retry: pick(C.retry, lang),
              finishLabel: pick(C.finishLabel, lang),
            }}
          />

          <p className="no-print text-center">
            <PrintButton label={pick(C.print, lang)} />
          </p>
          </>
          )}
        </div>
      </div>
    </article>
  );
}
