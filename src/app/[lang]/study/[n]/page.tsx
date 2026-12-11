import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookOpen, Clock, NotebookPen, Timer } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { renderMarkdown } from '@/lib/content';
import { pageAccess } from '@/lib/session';
import { gateFor, withLocks } from '@/lib/access';
import { JoinPanel } from '@/components/member-gate';
import { completedKeys, noteVisit } from '@/lib/learner';
import { getDb } from '@/lib/db';
import { getLesson, getLessons, isWholeStepPart, lessonKey, MOVES, STUDY_PARTS, studyModules } from '@/lib/study';
import { currentStudy, getEntries, SUGGESTED_PASSAGES } from '@/lib/notebook';
import { pick } from '@/lib/i18n';
import { withToc } from '@/lib/toc';
import { marginLabels } from '@/lib/annotate';
import { LessonPage } from '@/components/lms/lesson-page';
import { readerEntries } from '@/lib/reader-entries';
import { READER, readerLabels as readerCopy } from '@/lib/reader-copy';
import { WordReader } from '@/components/word-study/word-reader';
import { NotebookFields } from '@/components/notebook/notebook-fields';
import { autosaveLabels } from '@/lib/autosave-copy';
import { PassagePicker } from '@/components/notebook/passage-picker';
import { STUDY_COPY as C, studyLessonLabels } from '../copy';
import { localizeRef } from '@/lib/bible';
import { readerLabels, readerPassage } from '../word-reader-data';
import { breadcrumbLd, ldGraph, learningResourceLd, editionsOf, seo } from '@/lib/seo';
import { JsonLd } from '@/components/json-ld';
import { Byline } from '@/components/byline';
import { isGatedView } from '@/lib/seo-server';
import { ReviewLedger } from '@/components/review-ledger';
import { MeasureOnce, ReadToEnd } from '@/components/measure-beacon';
import { StaleNote } from '@/components/stale-note';
import { UntranslatedNote } from '@/components/untranslated-note';
import { SuggestEdit } from '@/components/suggest-edit';
import { KNOWN } from '@/lib/known-paths';
import { lhref, localizeLinks } from '@/lib/lang-url';
import { COURSES } from '@/lib/courses';
import { saveNote, saveStep, toggleProgress } from '@/app/actions';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

export function generateStaticParams() {
  return KNOWN.lessons.params();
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
  const title = `${pick(C.lesson, lang)} ${l.pos}: ${l.title} · ${pick(C.course, lang)}`;
  return { title, description: l.question, ...seo(path, lang, { title, description: l.question, type: 'article', gated: await isGatedView(path), editions: editionsOf((x) => getLesson(l.n, x)?.translated) }) };
}

/** The lessons about words open the passage in word-study mode. */
const WORD_LESSONS = new Set([7, 8]);

export default async function StudyLessonRoute({ params }: { params: Promise<{ n: string }> }) {
  const n = Number((await params).n);
  const lang = await getLang();
  const l = getLesson(n, lang);
  if (!l) notFound();
  const all = getLessons(lang);
  const textLang = l.translated ? lang : 'en';
  // Neighbours in course order, not by number: Law's second step (20) follows lesson 15.
  const at = all.findIndex((x) => x.n === n);
  const prev = at > 0 ? all[at - 1] : undefined;
  const next = at >= 0 ? all[at + 1] : undefined;
  // Lesson 1 is open to anyone; the rest show their title, question and outline above the gate.
  const { user, locked } = await pageAccess(`/study/${n}`);
  // Only a member's page opens the database: a visitor's copy is prerendered at build time, when
  // there is no database to reach (src/lib/db.ts assertNotBuilding).
  const db = user ? await getDb() : null;
  const [done, study] = await Promise.all([
    user ? completedKeys(user.id) : Promise.resolve(new Set<string>()),
    user && db ? currentStudy(db, user.id) : Promise.resolve(null),
  ]);
  const entries = user && db && study ? await getEntries(db, user.id, study.id) : {};
  const note = user && db && !locked ? ((await db.query<{ body: string }>('SELECT body FROM notes WHERE user_id = $1 AND item_key = $2', [user.id, lessonKey(n)]))[0]?.body ?? '') : '';
  const key = lessonKey(n);
  if (user && !locked) await noteVisit(user.id, key);
  // Readers see a lesson's place in the course; its number (n) is only its id.
  const label = (x: { pos: number }) => `${pick(C.lesson, lang)} ${x.pos}`;

  // Code blocks (worked outlines) scroll sideways on phones, so they take keyboard focus too.
  const { html, toc } = withToc(renderMarkdown(l.body, textLang).replace(/<pre>/g, '<pre tabindex="0">'));
  if (l.notebook.length) toc.push({ id: 'notebook', text: pick(C.yourNotebook, lang) });

  const passages = [
    readerPassage(l.example, `${l.example} · ${pick(C.example, lang)}`, lang),
    // Same passage in another language ("Marcos 2:1–12" and "Mark 2:1–12") is still the same passage.
    study && localizeRef(study.passage, 'en') !== localizeRef(l.example, 'en') ? readerPassage(study.passage, `${study.passage} · ${pick(C.yours, lang)}`, lang) : null,
  ].filter((p) => p !== null);

  const courseName = pick(C.course, lang);
  const ld = ldGraph(
    learningResourceLd({ path: `/study/${n}`, name: `${label(l)}: ${l.title}`, description: l.question, lang: textLang, minutes: l.minutes, position: l.pos, course: { name: courseName, path: '/study' }, free: !gateFor(`/study/${n}`), published: l.published, updated: l.updated }),
    breadcrumbLd([{ name: 'Encounter', path: '/' }, { name: courseName, path: '/study' }, { name: `${label(l)}: ${l.title}`, path: `/study/${n}` }], lang),
  );
  const lessonLabel = label(l);
  const labels = studyLessonLabels(lang, !next);
  const readerEntriesList = readerEntries({
    read: passages.length ? { id: 'passage', text: pick(C.readText, lang) } : undefined,
    toc,
    end: { id: 'end', text: pick(done.has(key) ? READER.doneLesson : READER.endLesson, lang) },
  });
  const part = withLocks(studyModules(lang, done, all), !!user).find((m) => m.lessons.some((x) => x.id === key));
  const rl = readerCopy(lang, 'lesson');

  return (
    <LessonPage
      lang={lang}
      itemKey={key}
      textLang={textLang}
      returnTo={`/study/${n}`}
      locked={locked}
      ld={<JsonLd data={ld} />}
      labels={labels}
      header={{
        home: { href: '/study', label: pick(C.course, lang) },
        label: lessonLabel,
        kicker: (
          <>
            <span>{pick(STUDY_PARTS[l.part], lang)}</span>
            {l.move && (
              <>
                <span aria-hidden="true" className="text-[var(--rule-strong)]"> · </span>
                <span>{`${pick(C.step, lang)} ${MOVES.indexOf(l.move) + 1} ${pick(C.of, lang)} ${MOVES.length}: ${pick(STUDY_PARTS[l.move], lang)}`}</span>
              </>
            )}
            {!l.move && isWholeStepPart(l.part) && (
              <>
                <span aria-hidden="true" className="text-[var(--rule-strong)]"> · </span>
                <span>{pick(C.allSteps, lang)}</span>
              </>
            )}
          </>
        ),
        numeral: l.pos,
        title: l.title,
        // The title is in the reader's language even before the lesson is (LESSON_META in src/lib/study.ts).
        titleLang: lang,
        meta: (
          <>
            <span className="inline-flex items-center gap-1.5"><Clock size={14} aria-hidden="true" /> {l.minutes} {pick(C.minRead, lang)}</span>
            {l.doTime && <span className="inline-flex items-center gap-1.5"><Timer size={14} aria-hidden="true" /> {l.doTime}</span>}
            <span className="inline-flex items-center gap-1.5"><BookOpen size={14} aria-hidden="true" /> {l.step}</span>
            {done.has(key) && <span className="pill pill-ok">{pick(C.completed, lang)}</span>}
            {!l.translated && <UntranslatedNote lang={lang} variant="chip" />}
          </>
        ),
        byline: <Byline reviews={l.reviews} updated={l.updated} lang={lang} className="mt-3" />,
        notes: (
          <>
            {!l.translated && <UntranslatedNote lang={lang} variant="full" />}
            {l.stale && <StaleNote lang={lang} className="article mt-4" />}
          </>
        ),
      }}
      question={{ text: l.question }}
      steps={toc}
      gate={{
        startHref: '/study/1',
        join: (
          <JoinPanel
            lang={lang}
            next={`/study/${n}`}
            title={`${pick(C.lesson, lang)} ${l.pos} ${pick({ en: 'is free with an account', es: 'es gratis con una cuenta', pt: 'é grátis com uma conta' }, lang)}`}
            body={pick({ en: 'Lesson 1 is open to anyone. A free account opens every other lesson and your study notebook, which saves as you go and only you can see. No mailing list.', es: 'La lección 1 está abierta para todos. Una cuenta gratis abre todas las demás y tu cuaderno de estudio, que se guarda solo y solo tú puedes ver. Sin listas de correo.', pt: 'A lição 1 é aberta a todos. Uma conta grátis abre todas as outras e seu caderno de estudo, que salva sozinho e só você vê. Sem lista de e-mails.' }, lang)}
          />
        ),
      }}
      reader={{
        entries: readerEntriesList,
        head: `${lessonLabel} ${pick(C.of, lang)} ${all.length}`,
        part: part && { title: `${part.badge} · ${part.title}`, count: `${part.lessons.filter((x) => x.done).length}/${part.lessons.length}`, lessons: part.lessons, currentId: key },
        labels: { ...rl, notebook: l.notebook.length && study ? rl.notebook : undefined },
        userId: user?.id ?? null,
        initialNote: note,
        lessonDone: done.has(key),
        prev: prev && { href: `/study/${prev.n}`, label: label(prev) },
        next: next && { href: `/study/${next.n}`, label: label(next) },
        allHref: '/study',
        actions: { saveNote, saveStep },
      }}
      complete={{
        signedIn: !!user,
        initialDone: done.has(key),
        prev: prev && { href: `/study/${prev.n}`, title: prev.title, label: label(prev) },
        next: next && { href: `/study/${next.n}`, title: next.title, label: label(next), question: next.question },
        lessonLabel,
        finishHref: COURSES.study.finishHref,
        toggle: toggleProgress,
      }}
      beacon={<MeasureOnce event="lesson_started" item={key} />}
      passage={
        <WordReader
          passages={passages}
          labels={readerLabels(lang, { title: pick(C.readText, lang), readAll: pick(C.readAll, lang), fold: pick(C.fold, lang) })}
          defaultMode={WORD_LESSONS.has(n) ? 'study' : 'read'}
          studyId={study?.id ?? null}
          startHref="/study/notebook"
          textLang={textLang}
        />
      }
      sheet={
        <>
          <div className="prose lesson-prose" lang={textLang} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, marginLabels(html)) }} />
          <ReviewLedger reviews={l.reviews} published={l.published} updated={l.updated} lang={lang} textLang={textLang} className="mt-12" />
          <ReadToEnd item={key} />
          <SuggestEdit page={`/study/${n}`} lang={lang} />
        </>
      }
      after={
        <>
          {l.notebook.length > 0 && !user && (
            <JoinPanel
              id="notebook"
              lang={lang}
              next={`/study/${n}`}
              className="scroll-mt-36"
              title={pick({ en: 'Your notebook is free. You just need an account.', es: 'Tu cuaderno es gratis. Solo necesitas una cuenta.', pt: 'Seu caderno é grátis. Você só precisa de uma conta.' }, lang)}
              body={pick({ en: 'Each lesson ends with a step to try on a passage you choose, in a notebook that saves as you go. Only you can see it. No mailing list.', es: 'Cada lección termina con un paso para probar en un pasaje que eliges, en un cuaderno que se guarda solo. Solo tú puedes verlo. Sin listas de correo.', pt: 'Cada lição termina com um passo para testar numa passagem que você escolhe, num caderno que salva sozinho. Só você vê. Sem lista de e-mails.' }, lang)}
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
                {study && <Link href={lhref(lang, '/study/notebook')} className="btn btn-ghost btn-sm no-print">{pick(C.openNotebook, lang)}</Link>}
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

        </>
      }
    />
  );
}
