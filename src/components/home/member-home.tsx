import Link from 'next/link';
import { ArrowRight, BookOpenText, Compass, HelpCircle, Languages, Library, Lock, NotebookPen, Play, Sprout, Users } from 'lucide-react';
import { getDb } from '@/lib/db';
import { localizeRef } from '@/lib/bible';
import type { User } from '@/lib/auth';
import { getSessions, UNITS } from '@/lib/content';
import { allFields, EXAMPLE_PASSAGE, getLessons, STUDY_PARTS } from '@/lib/study';
import { completedKeys } from '@/lib/learner';
import { lastVisits, pickUp, type PickUp } from '@/lib/last-visited';
import { describeItem } from '@/lib/describe-item';
import { cohortsForMember } from '@/lib/cohorts';
import { practiceDays } from '@/lib/practice';
import { currentStudy } from '@/lib/notebook';
import { pick, t, type Lang } from '@/lib/i18n';
import { PHOTOS } from '@/lib/photos';
import { PhotoFrame } from '@/components/photo';
import { PracticeCheckin } from '@/components/lms/practice';
import { PracticeGuideLink } from '@/components/cross-links';
import { getPractice, getPractices } from '@/lib/practices';
import { P as PRACTICE_COPY } from '@/app/practices/copy';
import { StageAsk } from '@/components/stage-ask';

const H = {
  welcomeBack: { en: 'Welcome back, {name}.', es: 'Qué bueno verte, {name}.', pt: 'Que bom ver você, {name}.' },
  welcome: { en: 'Welcome, {name}.', es: 'Te damos la bienvenida, {name}.', pt: 'Boas-vindas, {name}.' },
  home: { en: 'Your home', es: 'Tu inicio', pt: 'Seu início' },
  pickUp: { en: 'Pick up where you left off', es: 'Sigue donde te quedaste', pt: 'Continue de onde parou' },
  upNext: { en: 'Up next for you', es: 'Lo que sigue para ti', pt: 'O próximo para você' },
  startHere: { en: 'Start here', es: 'Empieza aquí', pt: 'Comece aqui' },
  startBody: {
    en: 'The course begins with the documents themselves: where they came from, and whether they can be trusted. About half an hour.',
    es: 'El curso empieza con los documentos mismos: de dónde vienen y si se puede confiar en ellos. Como media hora.',
    pt: 'O curso começa pelos próprios documentos: de onde vieram e se dá para confiar neles. Cerca de meia hora.',
  },
  startSession: { en: 'Start Session 1', es: 'Empieza la sesión 1', pt: 'Comece a sessão 1' },
  orRead: { en: 'Or learn to read it for yourself', es: 'O aprende a leerla por tu cuenta', pt: 'Ou aprenda a ler por conta própria' },
  continue: { en: 'Continue', es: 'Continuar', pt: 'Continuar' },
  open: { en: 'Open', es: 'Abrir', pt: 'Abrir' },
  step: { en: 'Step', es: 'Paso', pt: 'Passo' },
  youWereAt: { en: 'You were at', es: 'Ibas en', pt: 'Você estava em' },
  finishedTitle: { en: 'You’ve finished both courses.', es: 'Terminaste los dos cursos.', pt: 'Você terminou os dois cursos.' },
  finishedBody: {
    en: 'That’s a lot of honest reading. The Library goes deeper on the texts and words, and a real person is glad to talk it through.',
    es: 'Es mucha lectura honesta. La biblioteca profundiza en los textos y las palabras, y una persona real con gusto lo conversa contigo.',
    pt: 'É muita leitura honesta. A biblioteca vai mais fundo nos textos e nas palavras, e uma pessoa real conversa com prazer sobre isso.',
  },
  allSessions: { en: 'All sessions', es: 'Todas las sesiones', pt: 'Todas as sessões' },
  allLessons: { en: 'All lessons', es: 'Todas las lecciones', pt: 'Todas as lições' },
  of: { en: 'of', es: 'de', pt: 'de' },
  sessionsDone: { en: 'sessions done', es: 'sesiones hechas', pt: 'sessões feitas' },
  lessonsDone: { en: 'lessons done', es: 'lecciones hechas', pt: 'lições feitas' },
  wordsTitle: { en: 'Look up the words', es: 'Busca las palabras', pt: 'Procure as palavras' },
  wordsBody: {
    en: 'Type a passage to read it word by word, with the Greek or Hebrew underneath.',
    es: 'Escribe un pasaje para leerlo palabra por palabra, con el griego o el hebreo debajo.',
    pt: 'Digite uma passagem para lê-la palavra por palavra, com o grego ou o hebraico embaixo.',
  },
  wordsLabel: { en: 'Passage', es: 'Pasaje', pt: 'Passagem' },
  specimen: { en: '“word, message, reason”', es: '«palabra, mensaje, razón»', pt: '“palavra, mensagem, razão”' },
  specimenLabel: { en: 'An example: the Greek word logos', es: 'Un ejemplo: la palabra griega logos', pt: 'Um exemplo: a palavra grega logos' },
  wordsGo: { en: 'Open', es: 'Abrir', pt: 'Abrir' },
  notebookTitle: { en: 'What you’ve written lately', es: 'Lo que escribiste hace poco', pt: 'O que você escreveu ultimamente' },
  notebookOpen: { en: 'Open your notebook', es: 'Abre tu cuaderno', pt: 'Abra seu caderno' },
  notebookEmpty: {
    en: 'Nothing here yet. Notes you write on any page, and your study of a passage, will collect here.',
    es: 'Nada todavía. Las notas que escribas en cualquier página y tu estudio de un pasaje se juntarán aquí.',
    pt: 'Nada ainda. As notas que você escrever em qualquer página e seu estudo de uma passagem vão se juntar aqui.',
  },
  notebookStart: { en: 'Pick a passage to study', es: 'Elige un pasaje para estudiar', pt: 'Escolha uma passagem para estudar' },
  private: { en: 'Only you can see this.', es: 'Solo tú puedes ver esto.', pt: 'Só você pode ver isto.' },
  practice: { en: 'This week’s practice', es: 'La práctica de esta semana', pt: 'A prática desta semana' },
  fromSession: { en: 'From', es: 'De la', pt: 'Da' },
  did: { en: 'I did it today', es: 'Lo hice hoy', pt: 'Fiz hoje' },
  didToday: { en: 'Done today', es: 'Hecho hoy', pt: 'Feito hoje' },
  streak: { en: 'days running', es: 'días seguidos', pt: 'dias seguidos' },
  week: { en: 'Last seven days', es: 'Últimos siete días', pt: 'Últimos sete dias' },
  group: { en: 'Your group', es: 'Tu grupo', pt: 'Seu grupo' },
  with: { en: 'with', es: 'con', pt: 'com' },
  groupSees: {
    en: 'Your facilitator sees which sessions you’ve marked done. Never your notes.',
    es: 'Tu facilitador ve qué sesiones marcaste como hechas. Nunca tus notas.',
    pt: 'Seu facilitador vê quais sessões você marcou como feitas. Nunca suas notas.',
  },
  manage: { en: 'Manage', es: 'Administrar', pt: 'Gerenciar' },
  progress: { en: 'How far you’ve come', es: 'Cuánto has avanzado', pt: 'Quanto você avançou' },
  explore: { en: 'Explore', es: 'Explora', pt: 'Explore' },
  hqBody: { en: 'Straight answers on suffering, hell, science and the church.', es: 'Respuestas directas sobre el sufrimiento, el infierno, la ciencia y la iglesia.', pt: 'Respostas diretas sobre sofrimento, inferno, ciência e a igreja.' },
  practicesBody: {
    en: 'Small private experiments, ten minutes to an evening. No belief required.',
    es: 'Pequeños experimentos privados, de diez minutos a una tarde. No hace falta creer nada.',
    pt: 'Pequenos experimentos particulares, de dez minutos a uma noite. Não é preciso acreditar em nada.',
  },
  libBody: { en: 'Where the texts came from, and what the original words carried.', es: 'De dónde vienen los textos y lo que cargaban las palabras originales.', pt: 'De onde vieram os textos e o que as palavras originais carregavam.' },
  keepReading: { en: 'Keep reading', es: 'Sigue leyendo', pt: 'Continue lendo' },
  courseName: { en: 'The Course', es: 'El curso', pt: 'O curso' },
  studyName: { en: 'Reading the Bible Well', es: 'Leer bien la Biblia', pt: 'Ler bem a Bíblia' },
  part: { en: 'Part', es: 'Parte', pt: 'Parte' },
  lesson: { en: 'Lesson', es: 'Lección', pt: 'Lição' },
} satisfies Record<string, Record<Lang, string>>;

const fmtDate = (d: string | Date, lang: Lang) =>
  new Date(d).toLocaleDateString({ en: 'en-US', es: 'es-MX', pt: 'pt-BR' }[lang], { month: 'short', day: 'numeric' });

/** One line of the notebook preview: a study answer or a note on a page. */
interface Jotting {
  key: string;
  href: string;
  context: string;
  body: string;
  at: string;
}

export async function MemberHome({ user, lang }: { user: User; lang: Lang }) {
  const c = (k: keyof typeof H) => pick(H[k], lang);
  const db = await getDb();
  const [done, visits, notes, answers, study, groups, pdays, stageRows] = await Promise.all([
    completedKeys(user.id),
    lastVisits(db, user.id),
    db.query<{ item_key: string; body: string; updated_at: string }>(
      'SELECT item_key, body, updated_at::text FROM notes WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 3',
      [user.id],
    ),
    db.query<{ field: string; body: string; updated_at: string; passage: string; study_id: number }>(
      `SELECT e.field, e.body, e.updated_at::text, s.passage, s.id AS study_id FROM notebook_entries e
         JOIN notebook_studies s ON s.id = e.study_id WHERE s.user_id = $1 ORDER BY e.updated_at DESC LIMIT 3`,
      [user.id],
    ),
    currentStudy(db, user.id),
    cohortsForMember(db, user.id),
    practiceDays(user.id),
    db.query<{ stage: string }>('SELECT stage FROM journey_stage WHERE user_id = $1', [user.id]),
  ]);

  const sessions = getSessions(lang);
  const lessons = getLessons(lang);
  const target = pickUp(visits.lesson, done, { course: sessions.length, study: lessons.length });
  const courseDone = sessions.filter((s) => done.has(`course:${s.n}`)).length;
  const lessonsDone = lessons.filter((l) => done.has(`study:${l.n}`)).length;

  // The notebook preview: the latest study answers and page notes, newest first.
  const fields = new Map(allFields(lang).map((f) => [f.id, f]));
  const jottings: Jotting[] = [
    ...answers.map((a) => {
      const f = fields.get(a.field);
      return {
        key: `a-${a.study_id}-${a.field}`,
        href: f ? `/study/${f.lesson.n}#notebook` : '/study/notebook',
        context: f ? `${a.passage} · ${f.label}` : a.passage,
        body: a.body,
        at: a.updated_at,
      };
    }),
    ...notes.map((n) => {
      const d = describeItem(n.item_key, lang);
      return { key: `n-${n.item_key}`, href: d.href, context: d.title, body: n.body, at: n.updated_at };
    }),
  ]
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .slice(0, 3);

  // This week's practice: from the latest session they've finished that has one.
  const practiced = [...sessions].reverse().find((s) => done.has(`course:${s.n}`) && s.practice);
  const practicedGuide = practiced?.practiceSlug ? getPractice(practiced.practiceSlug, lang) : null;
  const practiceCount = getPractices(lang).length;
  const askStage = done.has('course:1') && !stageRows[0];
  const isNew = target.mode === 'start' && jottings.length === 0;
  const library = visits.library ? describeItem(visits.library.itemKey, lang) : null;
  const first = user.name.trim().split(/\s+/)[0] || user.name;

  return (
    <div className="shell pb-8 pt-10 sm:pt-14">
      <header className="rise max-w-3xl">
        <p className="kicker kicker-accent">{c('home')}</p>
        <h1 className="mt-3 text-display font-medium leading-[1.05] tracking-[-.024em] text-balance">
          {c(isNew ? 'welcome' : 'welcomeBack').replace('{name}', first)}
        </h1>
      </header>

      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6">
        <ContinueCard target={target} lang={lang} sessions={sessions} lessons={lessons} courseDone={courseDone} lessonsDone={lessonsDone} />

        <aside className="paper rise rise-2 flex flex-col p-6 sm:p-7" aria-labelledby="words-h">
          <span className="grid h-11 w-11 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]" aria-hidden="true">
            <Languages size={20} />
          </span>
          <h2 id="words-h" className="mt-5 text-title font-medium leading-tight">{c('wordsTitle')}</h2>
          <p className="sans mt-2 text-ui leading-relaxed text-[var(--ink-soft)]">{c('wordsBody')}</p>
          <form action="/study/words" method="get" className="mt-5 flex gap-2" role="search" aria-label={t('wordStudy', lang)}>
            <label htmlFor="home-ref" className="sr-only">{c('wordsLabel')}</label>
            <input
              id="home-ref"
              name="ref"
              className="input !mt-0 min-w-0 flex-1"
              placeholder={study?.passage ?? localizeRef(EXAMPLE_PASSAGE, lang)}
              defaultValue=""
              autoComplete="off"
              enterKeyHint="go"
              required
            />
            <button className="btn shrink-0" type="submit">{c('wordsGo')} <ArrowRight size={15} aria-hidden="true" /></button>
          </form>
          <p className="sans mt-3 flex flex-wrap gap-x-3 gap-y-1 text-small">
            {[study?.passage, localizeRef(EXAMPLE_PASSAGE, lang), localizeRef('John 1:1–5', lang)].filter((r, i, a): r is string => !!r && a.indexOf(r) === i).slice(0, 3).map((r) => (
              <Link key={r} href={`/study/words?ref=${encodeURIComponent(r)}`} className="font-medium">{r}</Link>
            ))}
          </p>
          {/* A specimen of what the tool shows: the word under the English, with its meaning. */}
          <figure className="m-0 mt-auto border-t border-[var(--rule)] pt-5 max-lg:mt-6" aria-label={c('specimenLabel')}>
            <p lang="grc" className="orig m-0 text-heading leading-none text-[var(--ink)]">λόγος</p>
            <figcaption className="sans mt-2 text-small leading-snug text-[var(--ink-soft)]">
              <span className="italic">logos</span> · {c('specimen')} <span className="text-[var(--faint)]">({localizeRef('John 1:1', lang)})</span>
            </figcaption>
          </figure>
        </aside>
      </div>

      {askStage && <StageAsk lang={lang} className="rise mt-6" />}

      {/* The notebook, set like an annotated page: a margin column, then entries between hairlines. */}
      <section className="mt-16 grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-12" aria-labelledby="nb-h">
        <div>
          <p className="kicker flex items-center gap-2"><NotebookPen size={14} aria-hidden="true" /> {t('notebook', lang)}</p>
          <h2 id="nb-h" className="mt-3 text-heading font-medium leading-tight tracking-[-.01em]">{c('notebookTitle')}</h2>
          <p className="sans mt-3 inline-flex items-center gap-1.5 text-small text-[var(--faint)]"><Lock size={12} aria-hidden="true" /> {c('private')}</p>
          <p className="mt-5">
            <Link href="/study/notebook" className="btn btn-ghost btn-sm">{c('notebookOpen')} <ArrowRight size={14} aria-hidden="true" /></Link>
          </p>
        </div>
        {jottings.length ? (
          <ol className="m-0 list-none border-t border-[var(--rule-strong)] p-0">
            {jottings.map((j) => (
              <li key={j.key} className="border-b border-[var(--rule)]">
                <Link href={j.href} className="group grid gap-x-6 gap-y-1 py-5 text-[var(--ink)] sm:grid-cols-[minmax(0,1fr)_auto]">
                  <span className="sans block truncate text-micro font-semibold uppercase tracking-[.08em] text-[var(--accent-ink)]">{j.context}</span>
                  <span className="mono row-start-1 hidden text-micro text-[var(--faint)] sm:col-start-2 sm:block">{fmtDate(j.at, lang)}</span>
                  <span className="line-clamp-2 block whitespace-pre-line text-body leading-relaxed text-[var(--ink-soft)] transition-colors group-hover:text-[var(--ink)] sm:col-span-2">{j.body}</span>
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <div className="border-y border-[var(--rule-strong)] py-8">
            <p className="max-w-[52ch] text-body italic leading-relaxed text-[var(--ink-soft)]">{c('notebookEmpty')}</p>
            <Link href="/study/notebook" className="sans mt-4 inline-flex items-center gap-1.5 text-small font-medium">{c('notebookStart')} <ArrowRight size={14} aria-hidden="true" /></Link>
          </div>
        )}
      </section>

      {(practiced || groups.length > 0 || courseDone > 0 || lessonsDone > 0) && (
        <div className={`mt-16 grid gap-5 lg:items-start lg:gap-8 ${practiced ? 'lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]' : ''}`}>
          {practiced && (
            <section className="paper practice-card relative overflow-hidden !rounded-surface p-6 sm:p-8" aria-labelledby="practice-h">
              <h2 id="practice-h" className="kicker kicker-accent flex items-center gap-2"><Sprout size={14} aria-hidden="true" /> {c('practice')}</h2>
              <p className="mt-3 max-w-[48ch] text-body leading-relaxed">{practiced.practice}</p>
              <p className="sans mt-2 text-small text-[var(--ink-soft)]">
                {c('fromSession')} <Link href={`/course/${practiced.n}#practice`}>{t('session', lang).toLowerCase()} {practiced.n}</Link>
              </p>
              <PracticeCheckin itemKey={`course:${practiced.n}`} days={pdays} labels={{ did: c('did'), didToday: c('didToday'), streak: c('streak'), week: c('week') }} />
              {practicedGuide && <PracticeGuideLink practice={practicedGuide} lang={lang} />}
            </section>
          )}
          <div className="flex flex-col gap-8">
            {groups.length > 0 && (
              <section className="well p-5 sm:p-6" aria-labelledby="group-h">
                <h2 id="group-h" className="kicker flex items-center gap-2"><Users size={14} aria-hidden="true" /> {c('group')}</h2>
                <ul className="m-0 mt-3 list-none space-y-3 p-0">
                  {groups.map((g) => (
                    <li key={g.id}>
                      <span className="block text-title font-medium leading-snug">{g.name}</span>
                      {g.facilitator_name && <span className="sans block text-small text-[var(--ink-soft)]">{c('with')} {g.facilitator_name}</span>}
                    </li>
                  ))}
                </ul>
                <p className="sans mt-4 text-micro leading-relaxed text-[var(--ink-soft)]">
                  {c('groupSees')} <Link href="/account#group">{c('manage')}</Link>
                </p>
              </section>
            )}
            {(courseDone > 0 || lessonsDone > 0) && (
              <section className={`${practiced ? '' : 'border-t border-[var(--rule-strong)] pt-6'}`} aria-labelledby="progress-h">
                <h2 id="progress-h" className="kicker">{c('progress')}</h2>
                <ul className={`m-0 mt-5 grid list-none gap-7 p-0 ${practiced ? '' : 'md:grid-cols-2 md:gap-12'}`}>
                  {(
                    [
                      [courseDone, sessions.length, c('courseName'), c('sessionsDone'), '/course', <Compass key="c" size={16} aria-hidden="true" />],
                      [lessonsDone, lessons.length, c('studyName'), c('lessonsDone'), '/study', <BookOpenText key="s" size={16} aria-hidden="true" />],
                    ] as const
                  )
                    .filter(([n]) => n > 0)
                    .map(([n, total, name, unit, href, icon]) => (
                      <li key={href}>
                        <Link href={href} className="group block text-[var(--ink)]">
                          <span className="flex items-center gap-2 text-body font-medium group-hover:text-[var(--accent)]"><span className="text-[var(--accent)]">{icon}</span> {name}</span>
                          <span className="mt-3 flex items-baseline gap-2">
                            <span className="sans text-heading font-semibold leading-none tracking-[-.03em]">{n}</span>
                            <span className="sans text-small text-[var(--ink-soft)]">{c('of')} {total} {unit}</span>
                          </span>
                          <span className="bar mt-3 block" role="img" aria-label={`${n} ${c('of')} ${total} ${unit}`}>
                            <span style={{ width: `${Math.round((n / total) * 100)}%` }} />
                          </span>
                        </Link>
                      </li>
                    ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      )}

      <section className="mt-16" aria-labelledby="explore-h">
        <h2 id="explore-h" className="kicker">{c('explore')}</h2>
        {/* Three doors: the questions on a photograph, Practices and the Library stacked beside it. */}
        <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:grid-rows-[auto_auto]">
          <Link href="/questions" className="group relative block min-h-[220px] overflow-hidden rounded-surface text-white md:row-span-2">
            <PhotoFrame photo={PHOTOS.questionsPage} inLink position="50% 55%" className="!absolute inset-0 !rounded-surface" sizes="(min-width: 768px) 640px, 100vw" />
            <span aria-hidden="true" className="absolute inset-0 z-[1] bg-[linear-gradient(to_top,rgb(0_0_0/.78),rgb(0_0_0/.35)_60%,rgb(0_0_0/.1))]" />
            <span className="relative z-[2] flex h-full min-h-[220px] flex-col justify-end p-6 sm:p-7">
              <HelpCircle size={20} aria-hidden="true" />
              <span className="mt-3 block text-title font-medium leading-tight">{t('navQuestions', lang)}</span>
              <span className="sans mt-1 block max-w-[40ch] text-ui text-white/90">{c('hqBody')}</span>
            </span>
          </Link>
          <Link href="/practices" className="paper practice-card lift group relative flex items-start gap-4 overflow-hidden !rounded-surface p-5 text-[var(--ink)] sm:p-6">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-[var(--ok-soft)] text-[var(--ok)]" aria-hidden="true"><Sprout size={20} /></span>
            <span className="relative min-w-0 flex-1">
              <span className="kicker block">{t('navPractices', lang)} · {practiceCount}</span>
              <span className="mt-1.5 block text-body font-medium leading-snug group-hover:text-[var(--accent)]">{pick(PRACTICE_COPY.title, lang)}</span>
              <span className="sans mt-1 block text-small leading-relaxed text-[var(--ink-soft)]">{c('practicesBody')}</span>
            </span>
            <ArrowRight size={18} className="relative mt-1 shrink-0 text-[var(--accent)] transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
          </Link>
          <Link href={library?.href ?? '/library'} className="paper lift group flex items-start gap-4 !rounded-surface p-5 text-[var(--ink)] sm:p-6">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]" aria-hidden="true"><Library size={20} /></span>
            <span className="min-w-0 flex-1">
              <span className="kicker block">{library ? `${t('navLibrary', lang)} · ${c('keepReading')}` : t('navLibrary', lang)}</span>
              <span className="mt-1.5 block text-body font-medium leading-snug group-hover:text-[var(--accent)]">{library ? library.title : c('libBody')}</span>
            </span>
            <ArrowRight size={18} className="mt-1 shrink-0 text-[var(--accent)] transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}

/** The first thing on the page: one strong card naming exactly where to go next. */
function ContinueCard({
  target,
  lang,
  sessions,
  lessons,
  courseDone,
  lessonsDone,
}: {
  target: PickUp;
  lang: Lang;
  sessions: ReturnType<typeof getSessions>;
  lessons: ReturnType<typeof getLessons>;
  courseDone: number;
  lessonsDone: number;
}) {
  const c = (k: keyof typeof H) => pick(H[k], lang);
  const shell = 'paper rise rise-1 relative grid overflow-hidden !rounded-surface sm:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)]';

  if (target.mode === 'finished') {
    return (
      <section className={shell} aria-labelledby="continue-h">
        <PhotoFrame photo={PHOTOS.about} className="!rounded-none min-h-[180px] sm:min-h-full" sizes="(min-width: 1024px) 360px, 100vw" />
        <div className="p-6 sm:p-9">
          <p className="kicker kicker-accent">{c('pickUp')}</p>
          <h2 id="continue-h" className="mt-3 text-heading font-medium leading-tight">{c('finishedTitle')}</h2>
          <p className="mt-3 max-w-[48ch] text-ui leading-relaxed text-[var(--ink-soft)]">{c('finishedBody')}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/library" className="btn">{t('navLibrary', lang)} <ArrowRight size={16} aria-hidden="true" /></Link>
            <Link href="/talk" className="btn btn-ghost">{t('navTalk', lang)}</Link>
          </div>
        </div>
      </section>
    );
  }

  if (target.mode === 'start') {
    const s1 = sessions[0];
    const l1 = lessons[0];
    return (
      <section className={shell} aria-labelledby="continue-h">
        <PhotoFrame photo={PHOTOS.study} priority position="50% 60%" className="!rounded-none min-h-[180px] sm:min-h-full" sizes="(min-width: 1024px) 360px, 100vw">
          <span aria-hidden="true" className="lesson-numeral absolute bottom-4 left-5 z-[2] !text-display !text-white [text-shadow:0_4px_24px_rgb(0_0_0/.45)]">01</span>
        </PhotoFrame>
        <div className="flex flex-col p-6 sm:p-9">
          <p className="kicker kicker-accent flex items-center gap-2"><Play size={13} aria-hidden="true" /> {c('startHere')}</p>
          <p className="sans mt-4 text-small text-[var(--ink-soft)]">{c('courseName')} · {t('session', lang)} 1</p>
          <h2 id="continue-h" className="mt-1 text-heading font-medium leading-tight tracking-[-.012em]">{s1.title}</h2>
          <p className="mt-3 max-w-[48ch] text-ui italic leading-relaxed text-[var(--ink-soft)]">{s1.question}</p>
          <p className="sans mt-3 max-w-[52ch] text-small leading-relaxed text-[var(--ink-soft)]">{c('startBody')}</p>
          <div className="mt-7">
            <Link href="/course/1" className="btn">{c('startSession')} <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          <Link href="/study/1" className="group mt-7 flex items-center gap-4 border-t border-[var(--rule)] pt-5 text-[var(--ink)]">
            <BookOpenText size={18} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="sans block text-micro text-[var(--ink-soft)]">{c('orRead')}</span>
              <span className="block font-medium leading-snug group-hover:text-[var(--accent)]">{c('lesson')} 1: {l1.title}</span>
            </span>
            <ArrowRight size={16} className="text-[var(--accent)] transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </Link>
        </div>
      </section>
    );
  }

  const isCourse = target.track === 'course';
  const item = isCourse ? sessions.find((s) => s.n === target.n) : lessons.find((l) => l.n === target.n);
  const title = item?.title ?? '';
  const question = item?.question ?? '';
  const where = isCourse
    ? (() => {
        const s = sessions.find((x) => x.n === target.n);
        return `${c('courseName')} · ${c('part')} ${s?.unit} · ${s ? pick(UNITS[s.unit], lang) : ''}`;
      })()
    : (() => {
        const l = lessons.find((x) => x.n === target.n);
        return `${c('studyName')}${l ? ` · ${pick(STUDY_PARTS[l.part], lang)}` : ''}`;
      })();
  const unitWord = isCourse ? t('session', lang) : c('lesson');
  const step = target.mode === 'resume' ? target.step : null;
  // The step's own words when it was read in this language; otherwise just its number.
  const stepText = step ? (step.lang === lang ? `${c('step')} ${step.index + 1} · ${step.label}` : `${c('step')} ${step.index + 1}`) : null;
  const doneN = isCourse ? courseDone : lessonsDone;
  const total = isCourse ? sessions.length : lessons.length;
  const unit = isCourse ? c('sessionsDone') : c('lessonsDone');

  return (
    <section className={shell} aria-labelledby="continue-h">
      <PhotoFrame photo={isCourse ? PHOTOS.study : PHOTOS.about} priority position="50% 60%" className="!rounded-none min-h-[180px] sm:min-h-full" sizes="(min-width: 1024px) 360px, 100vw">
        <span aria-hidden="true" className="lesson-numeral absolute bottom-4 left-5 z-[2] !text-display !text-white [text-shadow:0_4px_24px_rgb(0_0_0/.45)]">{String(target.n).padStart(2, '0')}</span>
      </PhotoFrame>
      <div className="flex flex-col p-6 sm:p-9">
        <p className="kicker kicker-accent flex items-center gap-2"><Play size={13} aria-hidden="true" /> {target.mode === 'resume' ? c('pickUp') : c('upNext')}</p>
        <p className="sans mt-4 text-small text-[var(--ink-soft)]">{where}</p>
        <h2 id="continue-h" className="mt-1 text-heading font-medium leading-tight tracking-[-.012em]">
          <span className="sr-only">{unitWord} {target.n}: </span>{title}
        </h2>
        {question && <p className="mt-3 max-w-[48ch] text-ui italic leading-relaxed text-[var(--ink-soft)]">{question}</p>}
        {stepText && (
          <p className="sans mt-5 inline-flex max-w-full items-center gap-2 self-start rounded-full bg-[var(--accent-soft)] px-3.5 py-1.5 text-small font-medium text-[var(--accent-ink)]">
            <span className="shrink-0 text-[var(--ink-soft)]">{c('youWereAt')}</span> <span className="truncate">{stepText}</span>
          </p>
        )}
        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link href={target.href} className="btn">
            {target.mode === 'resume' ? c('continue') : `${c('open')} ${unitWord.toLowerCase()} ${target.n}`} <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link href={isCourse ? '/course' : '/study'} className="sans text-small font-medium">{isCourse ? c('allSessions') : c('allLessons')}</Link>
        </div>
        {doneN > 0 && (
          <div className="mt-auto pt-7">
            <span className="bar block" aria-hidden="true"><span style={{ width: `${Math.round((doneN / total) * 100)}%` }} /></span>
            <p className="sans mt-2 text-micro text-[var(--ink-soft)]">{doneN} {c('of')} {total} {unit}</p>
          </div>
        )}
      </div>
    </section>
  );
}
