import type { Metadata } from 'next';
import Link from 'next/link';
import { ASK_ABOUT_GROUP } from '@/lib/join';
import { notFound } from 'next/navigation';
import { getLang } from '@/lib/lang';
import { getSession, getSessions, questionsForSession, renderMarkdown, UNITS } from '@/lib/content';
import { getPractice } from '@/lib/practices';
import { PracticeGuideLink, SessionQuestions } from '@/components/cross-links';
import { pageAccess } from '@/lib/session';
import { gateFor, withLocks } from '@/lib/access';
import { JoinPanel, StepsPreview } from '@/components/member-gate';
import { canFacilitate } from '@/lib/auth';
import { completedKeys, learnerState, noteVisit } from '@/lib/learner';
import { courseModules, sessionKey } from '@/lib/course-outline';
import { numberWord, passageNote, pick, sessionTime, t } from '@/lib/i18n';
import { withCounts } from '@/lib/counts';
import { promoteLeadLabels, withToc } from '@/lib/toc';
import { BookOpen, ChevronDown, Clock, DoorOpen, HelpCircle, Languages, Lock, LogIn, MessageCircle, NotebookPen, PencilLine, Sprout, Users, Waves } from 'lucide-react';
import { marginGlosses, marginLabels, STEP_WORD } from '@/lib/annotate';
import { LessonReader } from '@/components/lms/lesson-reader';
import { MeasureOnce, ReadToEnd } from '@/components/measure-beacon';
import { behindId, depthIds, readerEntries } from '@/lib/reader-entries';
import { READER, readerLabels } from '@/lib/reader-copy';
import { LessonMedia } from '@/components/lms/lesson-media';
import { LessonComplete } from '@/components/lms/lesson-complete';
import { PrintButton } from '@/components/lms/print-button';
import { PracticeCheckin } from '@/components/lms/practice';
import { PassageReader } from '@/components/lms/passage-reader';
import { BehindThis } from '@/components/behind-this';
import { StoryTimeline } from '@/components/story-timeline';
import { splitLessonBlocks } from '@/lib/lesson-blocks';
import { getPassage, parseRefs, refLabel } from '@/lib/bible';
import { practiceDays } from '@/lib/practice';
import { hasStage } from '@/lib/learner';
import { StageAsk } from '@/components/stage-ask';
import { Marked } from 'marked';
import { breadcrumbLd, ldGraph, learningResourceLd, editionsOf, seo } from '@/lib/seo';
import { JsonLd } from '@/components/json-ld';
import { Byline } from '@/components/byline';
import { OFFER_HREF } from '@/lib/routes';
import { FOLLOW, FOLLOW_HREF, RHYTHM_HREF, STAGE_NAMES } from '@/lib/follow-copy';
import { getDb } from '@/lib/db';
import { autosaveLabels } from '@/lib/autosave-copy';
import { BAR, FIRST_IMPRESSION_KEY, firstImpression, IMPRESSION } from '@/lib/finish';
import { ReflectionField } from '@/components/reflection-field';
import { isGatedView } from '@/lib/seo-server';
import { ReviewLedger } from '@/components/review-ledger';
import { partLookback, practisedSessions, reflectKey, type Lookback } from '@/lib/depth';
import { DEPTH } from '@/lib/depth-copy';
import { GoDeeper, LookingBack, SessionCheck, SessionReflect } from '@/components/session-depth';
import { StaleNote } from '@/components/stale-note';
import { SuggestEdit } from '@/components/suggest-edit';
import { KNOWN } from '@/lib/known-paths';
import { lhref, localizeLinks } from '@/lib/lang-url';

// Session passages are our own frontmatter; italics mark book titles (*Annals*).
const inline = new Marked();
const SESSION = { en: 'Session', es: 'Sesión', pt: 'Sessão' };
const UNIT = { en: 'Part', es: 'Parte', pt: 'Parte' };

const L = {
  outline: { en: 'The course', es: 'El curso', pt: 'O curso' },
  done: { en: 'done', es: 'hechas', pt: 'feitas' },
  of: { en: 'of', es: 'de', pt: 'de' },
  min: { en: 'min', es: 'min', pt: 'min' },
  show: { en: 'Show', es: 'Ver', pt: 'Ver' },
  hide: { en: 'Hide', es: 'Ocultar', pt: 'Ocultar' },
  steps: { en: 'In this session', es: 'En esta sesión', pt: 'Nesta sessão' },
  practice: { en: 'This week’s practice', es: 'La práctica de esta semana', pt: 'A prática desta semana' },
  nextStep: { en: 'Carry it into the week', es: 'Llévalo contigo esta semana', pt: 'Leve isso pela semana' },
  did: { en: 'I did it today', es: 'Lo hice hoy', pt: 'Fiz hoje' },
  didToday: { en: 'Done today', es: 'Hecho hoy', pt: 'Feito hoje' },
  streakDays: { en: 'days running', es: 'días seguidos', pt: 'dias seguidos' },
  thisWeek: { en: 'Last seven days', es: 'Últimos siete días', pt: 'Últimos sete dias' },
  print: { en: 'Print this session', es: 'Imprimir esta sesión', pt: 'Imprimir esta sessão' },
  // One set of completion words everywhere: "Mark as done", "Done", "Done, next ...".
  complete: { en: 'Mark as done', es: 'Marcar como hecha', pt: 'Marcar como feita' },
  completeContinue: { en: 'Done, next session', es: 'Hecha, siguiente sesión', pt: 'Feita, próxima sessão' },
  completed: { en: 'Done', es: 'Hecha', pt: 'Feita' },
  undo: { en: 'Done', es: 'Hecha', pt: 'Feita' },
  signIn: { en: 'Save your progress free', es: 'Guarda tu avance gratis', pt: 'Salve seu progresso grátis' },
  endOf: { en: 'End of session', es: 'Fin de la sesión', pt: 'Fim da sessão' },
  finished: { en: 'You’ve finished the course.', es: 'Terminaste el curso.', pt: 'Você terminou o curso.' },
  finishedHint: { en: 'The last session. Mark it as done to finish the course.', es: 'La última sesión. Márcala como hecha para terminar el curso.', pt: 'A última sessão. Marque como feita para terminar o curso.' },
  next: { en: 'Next', es: 'Siguiente', pt: 'Próxima' },
  prev: { en: 'Previous', es: 'Anterior', pt: 'Anterior' },
  saveError: { en: 'That didn’t save. You may need to sign in again.', es: 'No se guardó. Quizá tengas que entrar de nuevo.', pt: 'Não foi salvo. Talvez você precise entrar de novo.' },
  retry: { en: 'Try again', es: 'Intentar de nuevo', pt: 'Tentar de novo' },
  finishLabel: { en: 'Look back on the course', es: 'Ver tu recorrido', pt: 'Ver seu percurso' },
  completeLast: { en: 'Done, finish the course', es: 'Hecha, terminar el curso', pt: 'Feita, terminar o curso' },
  speed: { en: 'Playback speed', es: 'Velocidad', pt: 'Velocidade' },
  resumed: { en: 'Picked up where you stopped', es: 'Sigues donde te quedaste', pt: 'Continuando de onde parou' },
  captions: { en: 'Captions', es: 'Subtítulos', pt: 'Legendas' },
  listen: { en: 'Listen to this session', es: 'Escucha esta sesión', pt: 'Ouça esta sessão' },
  studyPassage: { en: 'Study this passage word by word', es: 'Estudia este pasaje palabra por palabra', pt: 'Estude esta passagem palavra por palavra' },
};

export function generateStaticParams() {
  return KNOWN.course.params();
}

// Only the pages that exist. These routes read the language cookie, so they render per request and
// Next applies this only if they become static; the real 404 comes from notFound(), which runs
// before anything streams now that the root loading.tsx is gone (tests/seo.test.ts).
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ n: string }> }): Promise<Metadata> {
  const lang = await getLang();
  const s = getSession(Number((await params).n), lang);
  if (!s) return {};
  const path = `/course/${s.n}`;
  const title = `${pick(SESSION, lang)} ${s.n}: ${s.title}`;
  return { title, description: s.question, ...seo(path, lang, { title, description: s.question, type: 'article', gated: await isGatedView(path), editions: editionsOf((l) => getSession(s.n, l)?.translated) }) };
}

export default async function SessionPage({ params }: { params: Promise<{ n: string }> }) {
  const n = Number((await params).n);
  const lang = await getLang();
  const s = getSession(n, lang);
  if (!s) notFound();
  const all = getSessions(lang);
  // The language the text is actually in: the reader's, or English when there's no translation yet.
  const textLang = s.translated ? lang : 'en';
  const prev = all.find((x) => x.n === n - 1);
  const next = all.find((x) => x.n === n + 1);
  // Session 1 is open to anyone; the rest show their title, question and outline above the gate.
  const { user, locked } = await pageAccess(`/course/${n}`);
  const facilitator = canFacilitate(user);
  const key = sessionKey(n);
  const [tools, done, pdays, stageSet] = await Promise.all([
    locked ? Promise.resolve(null) : learnerState(key, lang),
    user ? completedKeys(user.id) : Promise.resolve(new Set<string>()),
    user ? practiceDays(user.id) : Promise.resolve([] as string[]),
    // Session 1's end card offers the optional faith-status question until it's been answered.
    user && n === 1 ? hasStage(user.id) : Promise.resolve(true),
  ]);
  // Session 1 keeps a first impression; Session 13 reads it back ("Then and now"). Only ever the
  // signed-in member's own note.
  const impression =
    user && !locked && (n === 1 || !next)
      ? Object.fromEntries(
          (await (await getDb()).query<{ item_key: string; body: string }>('SELECT item_key, body FROM notes WHERE user_id = $1 AND item_key = ANY($2)', [user.id, [FIRST_IMPRESSION_KEY, 'course:1']])).map((r) => [r.item_key, r.body]),
        )
      : null;
  const modules = withLocks(courseModules(lang, done, all), !!user);
  if (user && !locked) await noteVisit(user.id, key);

  // The question leads the page in its own card, so drop the guide's opening copy of it.
  const body = promoteLeadLabels(renderMarkdown(s.participant, textLang)).replace(/^\s*<h2>([^<]*)<\/h2>\s*<p>[\s\S]*?<\/p>/, (whole, h: string) =>
    /^(the question|la pregunta|a pergunta)$/i.test(h.trim()) ? '' : whole,
  );
  const { html, toc } = withToc(body);
  // "Behind this" boxes and the six-act story sit between runs of the guide (see lib/lesson-blocks).
  const blocks = splitLessonBlocks(html);
  // The solo learner's depth (F99-F101, F104): this session's saved reflections, the part's
  // "Looking back", and whether this week's practice has been tried. Only ever the member's own.
  const reflectKeys = blocks.flatMap((b) => (b.kind === 'reflect' ? [reflectKey(n, b.id)] : []));
  const lookbackPart = blocks.some((b) => b.kind === 'lookback') ? s.unit : null;
  const [reflections, practised, lookback] = await Promise.all([
    user && !locked && reflectKeys.length
      ? (await getDb()).query<{ item_key: string; body: string }>('SELECT item_key, body FROM notes WHERE user_id = $1 AND item_key = ANY($2)', [user.id, reflectKeys]).then((r) => new Map(r.map((x) => [x.item_key, x.body])))
      : Promise.resolve(new Map<string, string>()),
    user && !locked ? practisedSessions(user.id) : Promise.resolve(new Set<number>()),
    user && !locked && lookbackPart ? partLookback(user.id, lookbackPart, lang) : Promise.resolve(null as Lookback | null),
  ]);
  const depthLabels = { check: pick(DEPTH.checkKicker, lang), reflect: pick(DEPTH.reflectKicker, lang), deeper: pick(DEPTH.deeperKicker, lang), lookback: pick(DEPTH.lookKicker, lang) };
  // The primary text, read in place. Refs come from the English frontmatter; labels name the book in the reader's language.
  const refs = parseRefs(getSession(n, 'en')?.passage ?? s.passage);
  const passages = refs.map((r) => ({ label: refLabel(r, lang), verses: getPassage(r) })).filter((p) => p.verses.length);
  // On a phone, when the reading card just below lists every one of these passages as tabs, the
  // references line under the title is said twice; dropping it there keeps the text itself in the
  // first screen (e2e:reader, 390x844, EN and ES, also once the session is done).
  const refsInTabs = !locked && passages.length > 1 && passages.length === refs.length;
  const label = (x: typeof s) => `${pick(SESSION, lang)} ${x.n}`;
  // One next step per session: the guide's own section carries it, so the side card only appears
  // for a session whose text has none.
  const nextStep = toc.some((x) => /^(one next step|un siguiente paso|um próximo passo)$/i.test(x.text)) ? '' : s.nextStep;
  // The session's primary text, ready for the word-study tool.
  const firstRef = parseRefs(getSession(n, 'en')?.passage ?? s.passage)[0];
  const studyRef = firstRef && refLabel(firstRef, lang);
  // The Hard Questions this session raises (their `sessions:` frontmatter), and the full guide
  // for its practice when there is one. Both are public pages, so they show on a locked session too.
  const raises = questionsForSession(n, lang);
  const guide = s.practiceSlug ? getPractice(s.practiceSlug, lang) : null;

  const courseName = pick({ en: 'The Course', es: 'El curso', pt: 'O curso' }, lang);
  const ld = ldGraph(
    learningResourceLd({ path: `/course/${n}`, name: `${label(s)}: ${s.title}`, description: s.question, lang: textLang, minutes: s.minutes, position: n, course: { name: courseName, path: '/course' }, free: !gateFor(`/course/${n}`) }),
    breadcrumbLd([{ name: 'Encounter', path: '/' }, { name: courseName, path: '/course' }, { name: `${label(s)}: ${s.title}`, path: `/course/${n}` }], lang),
  );
  const headBlock = (
    <header className="rise">
      <p className="kicker lg:flex lg:flex-wrap lg:items-center lg:gap-x-2">
        <Link href={lhref(lang, '/course')} className="kicker kicker-accent hidden hover:text-[var(--ink)] lg:inline">{t('navCourse', lang)}</Link>
        <span aria-hidden="true" className="hidden text-[var(--rule-strong)] lg:inline">/</span>
        <span className="kicker-accent sm:hidden">{label(s)} · </span>
        <span>{pick(UNIT, lang)} {s.unit}<span className="hidden sm:inline"> · {pick(UNITS[s.unit], lang)}</span></span>
      </p>
      <div className="mt-3 flex items-start gap-5 sm:mt-5">
        <span aria-hidden="true" className="lesson-numeral hidden sm:block">{String(n).padStart(2, '0')}</span>
        <div className="min-w-0">
          <h1 className="page-title max-w-[24ch]" lang={textLang}>{s.title}</h1>
          <p className="sans mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-small text-[var(--ink-soft)] sm:mt-4">
            <span className="inline-flex items-center gap-1.5"><Clock size={14} aria-hidden="true" /> {sessionTime(s.minutes, lang, !!s.practice)}</span>
            <span className={`${refsInTabs ? 'hidden sm:inline-flex' : 'inline-flex'} items-center gap-1.5`}><BookOpen size={14} aria-hidden="true" /> <span dangerouslySetInnerHTML={{ __html: localizeLinks(lang, inline.parseInline(s.passage.replace(/\.$/, '')) as string) }} /></span>
            {done.has(key) && <span className="pill pill-ok">{pick(L.completed, lang)}</span>}
            {s.status === 'outline' && <span className="pill">{pick({ en: 'Outline', es: 'Esquema', pt: 'Esboço' }, lang)}</span>}
          </p>
          <Byline reviews={s.reviews} lang={lang} className="mt-3" />
        </div>
      </div>
      {!s.translated && <p className="article mt-4"><span className="xlate block">{t('notTranslated', lang)}</span></p>}
      {s.stale && <StaleNote lang={lang} className="article mt-4" />}
    </header>
  );
  const askBlock = (
    <div className="ask rise rise-1">
      <p className="kicker kicker-accent flex items-center gap-2"><HelpCircle size={14} aria-hidden="true" /> {pick({ en: 'The question', es: 'La pregunta', pt: 'A pergunta' }, lang)}</p>
      <p className="mt-3 max-w-[32ch] text-heading italic leading-[1.2] tracking-[-.01em]" lang={textLang}>{s.question}</p>
    </div>
  );

  if (locked) {
    return (
      <article className="shell pb-28 pt-6 lg:pb-10 lg:pt-8">
        <JsonLd data={ld} />
        <div className="mx-auto max-w-[52rem] space-y-6">
          {headBlock}
          {askBlock}
          <StepsPreview steps={toc} label={pick(L.steps, lang)} textLang={textLang} />
          <JoinPanel
            lang={lang}
            next={`/course/${n}`}
            title={`${pick(SESSION, lang)} ${n} ${pick({ en: 'is free with an account', es: 'es gratis con una cuenta', pt: 'é grátis com uma conta' }, lang)}`}
            body={pick({ en: 'Session 1 is open to anyone. A free account opens the other twelve, keeps your place, and holds private notes nobody else can read. No mailing list.', es: 'La sesión 1 está abierta para todos. Una cuenta gratis abre las otras doce, guarda dónde vas y tus notas privadas. Sin listas de correo.', pt: 'A sessão 1 é aberta a todos. Uma conta grátis abre as outras doze, guarda onde você está e suas notas privadas. Sem lista de e-mails.' }, lang)}
          />
          <SessionQuestions questions={raises} lang={lang} />
          <p className="sans text-center text-small text-[var(--ink-soft)]">
            <Link href={lhref(lang, '/course/1')} className="hit">{pick({ en: 'Start with Session 1, free and open', es: 'Empieza con la sesión 1, abierta y gratis', pt: 'Comece pela sessão 1, aberta e grátis' }, lang)}</Link>
          </p>
        </div>
      </article>
    );
  }

  // The reader's rail: the text, the guide's steps with their "Behind this" boxes, then what follows the guide.
  const entries = readerEntries({
    read: passages.length ? { id: 'passage', text: pick(READER.read, lang) } : undefined,
    toc,
    blocks,
    after: [
      ...(n === 1 ? [{ id: 'first-impression', text: pick(READER.firstImpression, lang), kind: 'write' as const }] : []),
      ...(s.practice || nextStep ? [{ id: 'practice', text: pick(READER.practice, lang), kind: 'practice' as const }] : []),
      ...(raises.length ? [{ id: 'questions', text: pick(READER.questions, lang), kind: 'questions' as const }] : []),
    ],
    end: { id: 'end', text: pick(done.has(key) ? READER.doneSession : READER.endSession, lang) },
    depth: depthLabels,
  });
  const ids = depthIds();
  const part = modules.find((m) => m.lessons.some((l) => l.id === key));
  let behind = 0;

  return (
    <article className="shell pb-28 pt-6 lg:pb-10 lg:pt-8">
        <JsonLd data={ld} />
      <LessonReader
        entries={entries}
        head={`${label(s)} ${pick(L.of, lang)} ${all.length}`}
        part={part && { title: `${pick(UNIT, lang)} ${part.badge} · ${part.title}`, count: `${part.lessons.filter((l) => l.done).length}/${part.lessons.length}`, lessons: part.lessons, currentId: key }}
        labels={readerLabels(lang, 'session')}
        itemKey={key}
        lang={lang}
        userId={user?.id ?? null}
        initialNote={tools?.initialNote ?? ''}
        lessonDone={done.has(key)}
        prev={prev && { href: `/course/${prev.n}`, label: label(prev) }}
        next={next && { href: `/course/${next.n}`, label: label(next) }}
        allHref="/course"
        returnTo={`/course/${n}`}
        textLang={textLang}
        states={
          user
            ? {
                read: done.has(key),
                practised: s.practice ? practised.has(n) : undefined,
                labels: { read: pick(DEPTH.stateRead, lang), notRead: pick(DEPTH.stateNotRead, lang), practised: pick(DEPTH.statePractised, lang), notPractised: pick(DEPTH.stateNotPractised, lang) },
              }
            : undefined
        }
      >
        <MeasureOnce event="session_started" item={key} />
        <div className="space-y-5 sm:space-y-6">
          {headBlock}
          {askBlock}

          {s.media && (
            <LessonMedia
              kind={s.media.kind}
              src={s.media.src}
              poster={s.media.poster}
              captions={s.media.captions}
              captionsLang={textLang}
              title={`${label(s)}: ${s.title}`}
              labels={{ speed: pick(L.speed, lang), resumed: pick(L.resumed, lang), captions: pick(L.captions, lang), listen: pick(L.listen, lang) }}
            />
          )}

          <div id="passage" className="scroll-mt-36">
            <PassageReader
              passages={passages}
              labels={{
                title: pick(READER.read, lang),
                translation: 'World English Bible',
                readAll: pick({ en: 'Read all', es: 'Leer todo', pt: 'Ler tudo' }, lang),
                fold: pick({ en: 'Fold', es: 'Mostrar menos', pt: 'Recolher' }, lang),
                note: passageNote(lang, s.translated),
              }}
            />
            {studyRef && (
              <p className="sans mt-3 text-small">
                <Link href={lhref(lang, `/study/words?ref=${encodeURIComponent(studyRef)}`)} className="inline-flex min-h-11 items-center gap-1.5 font-medium text-[var(--accent-ink)]">
                  <Languages size={15} aria-hidden="true" /> {pick(L.studyPassage, lang)}
                </Link>
              </p>
            )}
          </div>

          {s.status === 'outline' && (
            <p className="sans flex items-start gap-3 rounded-control border border-dashed border-[var(--rule-strong)] bg-[var(--glass-inner-2)] p-4 text-small leading-relaxed text-[var(--ink-soft)]">
              <PencilLine size={16} className="mt-0.5 shrink-0 text-[var(--gold)]" />
              <span>
                {pick({ en: 'This session is an outline. The full guide is still being researched and written, so what follows is the plan: the question, the text, and what the session will cover.', es: 'Esta sesión es un esquema. La guía completa todavía se está investigando y escribiendo; lo que sigue es el plan: la pregunta, el texto y lo que cubrirá la sesión.', pt: 'Esta sessão é um esboço. O guia completo ainda está sendo pesquisado e escrito; o que segue é o plano: a pergunta, o texto e o que a sessão vai cobrir.' }, lang)}
              </span>
            </p>
          )}

          {/* The guide on paper; step markers, evidence labels and glosses sit in its margin when there's room. */}
          <div className="annotated">
            <div className="annot-main reading-sheet rise rise-2" style={{ ['--sec-word' as string]: STEP_WORD[lang] }}>
              {blocks.map((b, i) =>
                b.kind === 'html' ? (
                  // Later runs carry on the step count of the first (`.prose-cont` in globals.css).
                  <div key={i} className={`prose lesson-prose${i ? ' prose-cont' : ''}`} lang={textLang} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, marginGlosses(marginLabels(b.html))) }} />
                ) : b.kind === 'behind' ? (
                  <BehindThis key={i} id={behindId(behind++)} title={b.title} refs={b.refs} html={b.html} lang={lang} textLang={textLang} translated={s.translated} />
                ) : b.kind === 'check' ? (
                  <SessionCheck key={i} id={ids(b)} claims={b.claims} lang={lang} textLang={textLang} />
                ) : b.kind === 'reflect' ? (
                  <SessionReflect key={i} id={ids(b)} itemKey={reflectKey(n, b.id)} prompt={b.prompt} hint={b.hint} userId={user?.id ?? null} initial={reflections.get(reflectKey(n, b.id)) ?? ''} lang={lang} textLang={textLang} returnTo={`/course/${n}`} />
                ) : b.kind === 'deeper' ? (
                  <GoDeeper key={i} id={ids(b)} cite={b.cite} html={b.html} lang={lang} textLang={textLang} />
                ) : b.kind === 'lookback' ? (
                  <LookingBack key={i} part={b.part} partTitle={pick(UNITS[s.unit], lang)} html={b.html} data={lookback} signedIn={!!user} lang={lang} textLang={textLang} />
                ) : (
                  <StoryTimeline key={i} lang={textLang} />
                ),
              )}
              <ReviewLedger reviews={s.reviews} lang={lang} textLang={textLang} className="mt-12" />
              <ReadToEnd item={key} />
              <SuggestEdit page={`/course/${n}`} lang={lang} />
            </div>
          </div>

          {n === 1 && (
            <section id="first-impression" className="paper notebook-sheet no-print relative scroll-mt-36 !rounded-surface p-5 pl-8 sm:p-8 sm:pl-14" aria-label={pick(IMPRESSION.label, lang)}>
              <p className="kicker kicker-accent mb-3 flex items-center gap-2"><NotebookPen size={14} aria-hidden="true" /> {pick(IMPRESSION.kicker, lang)}</p>
              {user && impression ? (
                <ReflectionField
                  itemKey={FIRST_IMPRESSION_KEY}
                  userId={user.id}
                  initial={impression[FIRST_IMPRESSION_KEY] ?? ''}
                  label={pick(IMPRESSION.label, lang)}
                  hint={pick(IMPRESSION.hint, lang)}
                  placeholder={pick(IMPRESSION.placeholder, lang)}
                  privacy={pick({ en: 'Private to you. Saved as you type.', es: 'Privado. Se guarda mientras escribes.', pt: 'Privado. Salva enquanto você escreve.' }, lang)}
                  autosave={autosaveLabels(lang)}
                  rows={4}
                />
              ) : (
                <>
                  <p className="text-title font-medium italic leading-snug">{pick(IMPRESSION.label, lang)}</p>
                  <p className="sans mt-2 max-w-[60ch] text-small leading-relaxed text-[var(--ink-soft)]">{pick(IMPRESSION.signIn, lang)}</p>
                  <Link href={lhref(lang, `/signup?next=${encodeURIComponent('/course/1#first-impression')}`)} className="btn btn-ghost btn-sm mt-4"><LogIn size={14} aria-hidden="true" /> {pick(L.signIn, lang)}</Link>
                </>
              )}
            </section>
          )}

          {!next && impression && (
            <section className="paper no-print relative overflow-hidden !rounded-surface p-6 sm:p-9" aria-labelledby="then-now" data-then-now>
              <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-60 w-60 rounded-full bg-[radial-gradient(closest-side,var(--accent-glow),transparent)] blur-2xl" />
              <p className="kicker kicker-accent relative">{pick(IMPRESSION.thenKicker, lang)}</p>
              <h2 id="then-now" className="relative mt-2 text-heading font-medium leading-tight tracking-[-.012em]">{pick(IMPRESSION.thenTitle, lang)}</h2>
              {firstImpression(impression) ? (
                <blockquote className="finish-then relative mt-6 whitespace-pre-line text-body italic leading-relaxed text-[var(--ink)]">{firstImpression(impression)}</blockquote>
              ) : (
                <p className="sans relative mt-4 max-w-[62ch] text-small leading-relaxed text-[var(--ink-soft)]">{pick(IMPRESSION.thenEmpty, lang)}</p>
              )}
              <p className="relative mt-6 max-w-[40ch] text-title italic leading-snug">{pick(IMPRESSION.thenPrompt, lang)}</p>
              <p className="sans relative mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-micro text-[var(--faint)]">
                <span className="inline-flex items-center gap-1.5"><Lock size={12} aria-hidden="true" /> {pick(IMPRESSION.thenPrivate, lang)}</span>
                <Link href={lhref(lang, '/course/1#first-impression')} className="font-medium">{pick(IMPRESSION.openSession1, lang)}</Link>
              </p>
            </section>
          )}

          {(s.practice || nextStep) && (
            <section id="practice" className={`grid scroll-mt-36 gap-4 ${s.practice && nextStep ? 'sm:grid-cols-2' : ''}`} aria-label={pick(L.practice, lang)}>
              {s.practice && (
                <div className="paper practice-card relative overflow-hidden !rounded-surface p-6">
                  <p className="kicker kicker-accent flex items-center gap-2"><Sprout size={14} /> {pick(L.practice, lang)}</p>
                  <p className="mt-3 text-body leading-relaxed" lang={textLang}>{s.practice}</p>
                  {user && (
                    <PracticeCheckin
                      itemKey={key}
                      days={pdays}
                      labels={{ did: pick(L.did, lang), didToday: pick(L.didToday, lang), streak: pick(L.streakDays, lang), week: pick(L.thisWeek, lang) }}
                    />
                  )}
                  {guide && <PracticeGuideLink practice={guide} lang={lang} />}
                </div>
              )}
              {nextStep && (
                <div className="paper !rounded-surface p-6">
                  <p className="kicker flex items-center gap-2"><DoorOpen size={14} /> {pick(L.nextStep, lang)}</p>
                  <p className="mt-3 text-ui leading-relaxed text-[var(--ink-soft)]" lang={textLang}>{nextStep}</p>
                </div>
              )}
            </section>
          )}

          <div id="questions" className="scroll-mt-36">
            <SessionQuestions questions={raises} lang={lang} />
          </div>

          {s.invitation && (
            <section className="paper relative overflow-hidden rounded-surface p-6 sm:p-9" aria-labelledby="invite">
              <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,var(--accent-glow),transparent)] blur-xl" />
              <h2 id="invite" className="kicker kicker-accent relative flex items-center gap-2"><DoorOpen size={14} /> {pick({ en: 'The invitation', es: 'La invitación', pt: 'O convite' }, lang)}</h2>
              <p className="relative mt-3 max-w-[60ch] text-body leading-relaxed">
                {pick(
                  {
                    en: 'This session makes the invitation plainly. If this is true, it isn’t neutral information: the claim is that Jesus is alive and asking you to trust him and follow him. You can respond today, in your own words. You can also say “not yet” and keep coming. Both are honest answers.',
                    es: 'Esta sesión hace la invitación con claridad. Si esto es verdad, no es información neutral: la afirmación es que Jesús está vivo y te pide que confíes en él y lo sigas. Puedes responder hoy, con tus propias palabras. También puedes decir «todavía no» y seguir viniendo. Las dos son respuestas honestas.',
                    pt: 'Esta sessão faz o convite com clareza. Se isso é verdade, não é informação neutra: a afirmação é que Jesus está vivo e pede que você confie nele e o siga. Você pode responder hoje, com suas palavras. Também pode dizer “ainda não” e continuar vindo. As duas são respostas honestas.',
                  },
                  lang,
                )}
              </p>
              <div className="relative mt-6 flex flex-wrap gap-3">
                <Link href={lhref(lang, OFFER_HREF)} className="btn">{pick({ en: 'What it means, in plain words', es: 'Qué significa, en palabras sencillas', pt: 'O que significa, em palavras simples' }, lang)}</Link>
                <Link href={lhref(lang, '/talk')} className="btn btn-ghost"><MessageCircle size={16} /> {t('navTalk', lang)}</Link>
              </div>
            </section>
          )}

          {!next && (
            <section className="paper rise relative overflow-hidden rounded-surface p-6 sm:p-9" aria-labelledby="whats-next">
              <p className="kicker kicker-accent">{pick({ en: 'What’s next', es: 'Lo que sigue', pt: 'O que vem agora' }, lang)}</p>
              <h2 id="whats-next" className="mt-2 max-w-[30ch] text-heading font-medium leading-tight">
                {pick({ en: 'That’s the last session. Here are a few ways to keep going.', es: 'Esa es la última sesión. Aquí hay algunas maneras de seguir.', pt: 'Essa é a última sessão. Aqui estão alguns jeitos de continuar.' }, lang)}
              </h2>
              <ul className="mt-6 grid list-none gap-3 p-0 md:grid-cols-2">
                {[
                  { href: RHYTHM_HREF, icon: <Waves size={18} />, title: pick(STAGE_NAMES.rhythm, lang), body: pick(FOLLOW.rhythmBody, lang) },
                  { href: '/study', icon: <NotebookPen size={18} />, title: pick({ en: 'Reading the Bible Well', es: 'Leer bien la Biblia', pt: 'Ler bem a Bíblia' }, lang), body: withCounts(pick({ en: '{Lessons} lessons on reading any passage for yourself, with a notebook that keeps your work.', es: '{Lessons} lecciones para leer cualquier pasaje por tu cuenta, con un cuaderno que guarda tu trabajo.', pt: '{Lessons} lições para ler qualquer passagem por conta própria, com um caderno que guarda seu trabalho.' }, lang), lang) },
                  { href: ASK_ABOUT_GROUP, icon: <Users size={18} />, title: pick({ en: 'Do it with a group', es: 'Hazlo con un grupo', pt: 'Faça com um grupo' }, lang), body: pick({ en: 'Some churches run this course as a weekly group, often over a meal. Ask us whether there is one near you.', es: 'Algunas iglesias hacen este curso como un grupo semanal, muchas veces alrededor de una comida. Pregúntanos si hay uno cerca de ti.', pt: 'Algumas igrejas fazem este curso como um grupo semanal, muitas vezes ao redor de uma refeição. Pergunte-nos se há um perto de você.' }, lang) },
                  { href: '/talk', icon: <MessageCircle size={18} />, title: t('navTalk', lang), body: pick({ en: 'Questions, doubts, or a decision you want to say out loud. A real person reads every message.', es: 'Preguntas, dudas o una decisión que quieres decir en voz alta. Una persona real lee cada mensaje.', pt: 'Perguntas, dúvidas ou uma decisão que você quer dizer em voz alta. Uma pessoa real lê cada mensagem.' }, lang) },
                ].map((x) => (
                  <li key={x.title}>
                    <Link href={lhref(lang, x.href)} className="paper lift flex h-full flex-col gap-3 rounded-surface p-5 text-[var(--ink)]">
                      <span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]">{x.icon}</span>
                      <span className="text-body font-medium leading-snug">{x.title}</span>
                      <span className="sans text-small leading-relaxed text-[var(--ink-soft)]">{x.body}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="sans mt-5 text-ui text-[var(--ink-soft)]">
                {pick({ en: 'Wondering what following Jesus would actually mean?', es: '¿Te preguntas qué significaría de verdad seguir a Jesús?', pt: 'Quer saber o que seguir Jesus significaria de verdade?' }, lang)}{' '}
                <Link href={lhref(lang, OFFER_HREF)}>{pick({ en: 'Read it in plain words', es: 'Léelo en palabras sencillas', pt: 'Leia em palavras simples' }, lang)}</Link>.{' '}
                {pick({ en: 'Already said yes?', es: '¿Ya dijiste que sí?', pt: 'Já disse sim?' }, lang)}{' '}
                <Link href={lhref(lang, FOLLOW_HREF)} data-follow-link>{pick(FOLLOW.name, lang)}</Link>.
              </p>
            </section>
          )}

          {!user && (
            <JoinPanel
              lang={lang}
              next={`/course/${n}`}
              title={pick({ en: 'The course is free. You just need an account.', es: 'El curso es gratis. Solo necesitas una cuenta.', pt: 'O curso é grátis. Você só precisa de uma conta.' }, lang)}
              body={pick({ en: 'It opens the other {others} sessions and the full Library, and keeps your place and private notes. No mailing list.', es: 'Abre las otras {others} sesiones y la biblioteca completa, y guarda dónde vas y tus notas privadas. Sin listas de correo.', pt: 'Abre as outras {others} sessões e a biblioteca completa, e guarda onde você está e suas notas privadas. Sem lista de e-mails.' }, lang).replace('{others}', numberWord(getSessions(lang).length - 1, lang, { feminine: true }))}
            />
          )}

          {facilitator && s.facilitator && (
            <details className="paper group p-5 sm:p-7">
              <summary className="sans flex cursor-pointer list-none items-center gap-3 font-medium text-[var(--accent)]">
                <Users size={17} /> {pick({ en: 'Facilitator guide', es: 'Guía para facilitadores', pt: 'Guia do facilitador' }, lang)}
                <ChevronDown size={16} className="ml-auto transition-transform group-open:rotate-180" />
              </summary>
              <div className="prose mt-6" lang={textLang} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, promoteLeadLabels(renderMarkdown(s.facilitator, textLang))) }} />
            </details>
          )}

          <LessonComplete
            itemKey={key}
            signedIn={!!user}
            initialDone={done.has(key)}
            prev={prev && { href: `/course/${prev.n}`, title: prev.title, label: label(prev) }}
            next={next && { href: `/course/${next.n}`, title: next.title, label: label(next), question: next.question }}
            lessonLabel={label(s)}
            finishHref="/course/complete"
            returnTo={`/course/${n}`}
            extra={user && !stageSet ? <StageAsk lang={lang} context="session" /> : undefined}
            labels={{
              complete: pick(next ? L.complete : L.completeLast, lang),
              completeContinue: pick(L.completeContinue, lang),
              completed: pick(L.completed, lang),
              undo: pick(L.undo, lang),
              signInToTrack: pick(L.signIn, lang),
              endOf: pick(L.endOf, lang),
              finished: pick(L.finished, lang),
              finishedHint: pick(L.finishedHint, lang),
              next: pick(L.next, lang),
              prev: pick(L.prev, lang),
              saveError: pick(L.saveError, lang),
              retry: pick(L.retry, lang),
              finishLabel: pick(L.finishLabel, lang),
              nextStep: pick(BAR.nextStep, lang),
              finish: pick(BAR.finish, lang),
            }}
          />

          <p className="no-print text-center">
            <PrintButton label={pick(L.print, lang)} />
          </p>
        </div>
      </LessonReader>
    </article>
  );
}

