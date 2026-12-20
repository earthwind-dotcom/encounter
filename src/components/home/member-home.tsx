import Link from 'next/link';
import { ArrowRight, BookOpenText, CalendarDays, Check, HelpCircle, Languages, Library, Lock, NotebookPen, Play, Sprout, Users } from 'lucide-react';
import { getDb } from '@/lib/db';
import { localizeRef } from '@/lib/bible';
import type { User } from '@/lib/auth';
import { getSessions, questionsForSession, UNITS } from '@/lib/content';
import { allFields, EXAMPLE_PASSAGE, getLessons, STUDY_PARTS } from '@/lib/study';
import { completedKeys } from '@/lib/learner';
import { lastVisits, pickUp, type PickUp } from '@/lib/last-visited';
import { describeItem } from '@/lib/describe-item';
import { cohortsForMember } from '@/lib/cohorts';
import { openCourses } from '@/lib/course-access';
import { openLessonNumbers } from '@/lib/study-tracks';
import { GROUP_COURSES, isStudyCourse } from '@/lib/group-course';
import { groupUnits } from '@/lib/group-units';
import { practiceDays } from '@/lib/practice';
import { currentStudy } from '@/lib/notebook';
import { pick, sessionTime, t, type Lang } from '@/lib/i18n';
import { PHOTOS, type Photo } from '@/lib/photos';
import { comeBackOn, homeNudge, homeProgress, isFirstVisit, journeyStates, nextGroupNight, stepWindow } from '@/lib/learner-home';
import { lessonSteps, sessionSteps } from '@/lib/lesson-steps';
import { ProgressRing } from '@/components/home/progress-ring';
import { JourneyMap } from '@/components/home/journey-map';
import { PhotoFrame } from '@/components/photo';
import { PracticeCheckin } from '@/components/lms/practice';
import { getPractice, getPractices } from '@/lib/practices';
import { StageAsk } from '@/components/stage-ask';
import { HomeNudgeCard } from '@/components/home/home-nudge';
import { RHYTHM_HREF, STAGE_NAMES } from '@/lib/follow-copy';
import { lhref } from '@/lib/lang-url';
import { COURSE_IDS, COURSES, courseKey, coursePrefix, parseCourseKey } from '@/lib/courses';
import { courseOrders } from '@/lib/courses-content';
import { lastDone, recentAnswers, recentNotes, stageOf } from '@/lib/repo';
import { logPractice } from '@/app/actions';

const H = {
  welcomeBack: { en: 'Welcome back, {name}.', es: 'Qué bueno verte, {name}.', pt: 'Que bom ver você, {name}.' },
  welcome: { en: 'Welcome, {name}.', es: 'Te damos la bienvenida, {name}.', pt: 'Boas-vindas, {name}.' },
  home: { en: 'Your home', es: 'Tu inicio', pt: 'Seu início' },
  pickUp: { en: 'Pick up where you left off', es: 'Sigue donde te quedaste', pt: 'Continue de onde parou' },
  upNext: { en: 'Up next for you', es: 'Lo que sigue para ti', pt: 'O próximo para você' },
  startHere: { en: 'Start here', es: 'Empieza aquí', pt: 'Comece aqui' },
  startBody: {
    en: 'The course begins with the documents themselves: where they came from, and whether they can be trusted. {time}.',
    es: 'El curso empieza con los documentos mismos: de dónde vienen y si se puede confiar en ellos. {time}.',
    pt: 'O curso começa pelos próprios documentos: de onde vieram e se dá para confiar neles. {time}.',
  },
  startSession: { en: 'Start Session 1', es: 'Empieza la sesión 1', pt: 'Comece a sessão 1' },
  orRead: { en: 'Or learn to read it for yourself', es: 'O aprende a leerla por tu cuenta', pt: 'Ou aprenda a ler por conta própria' },
  continue: { en: 'Continue', es: 'Continuar', pt: 'Continuar' },
  open: { en: 'Open', es: 'Abrir', pt: 'Abrir' },
  step: { en: 'Step', es: 'Paso', pt: 'Passo' },
  youWereAt: { en: 'You were at', es: 'Ibas en', pt: 'Você estava em' },
  finishedTitle: { en: 'You’ve finished both courses.', es: 'Terminaste los dos cursos.', pt: 'Você terminou os dois cursos.' },
  finishedBody: {
    en: 'That’s a lot of honest reading. Rhythm is a way to keep going without a course: a Gospel read slowly, one practice, rest and service. The Library goes deeper on the texts, and a real person is glad to talk it through.',
    es: 'Es mucha lectura honesta. Ritmo es una manera de seguir sin un curso: un evangelio leído despacio, una práctica, descanso y servicio. La biblioteca profundiza en los textos, y una persona real con gusto lo conversa contigo.',
    pt: 'É muita leitura honesta. Ritmo é um jeito de continuar sem um curso: um evangelho lido devagar, uma prática, descanso e serviço. A biblioteca vai mais fundo nos textos, e uma pessoa real conversa com prazer sobre isso.',
  },
  allSessions: { en: 'All sessions', es: 'Todas las sesiones', pt: 'Todas as sessões' },
  allLessons: { en: 'All lessons', es: 'Todas las lecciones', pt: 'Todas as lições' },
  of: { en: 'of', es: 'de', pt: 'de' },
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
  private: { en: 'Private to you. No facilitator or group sees this.', es: 'Privado. Ningún facilitador ni grupo ve esto.', pt: 'Privado. Nenhum facilitador ou grupo vê isto.' },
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
  groupSeesStudy: {
    en: 'Your group is working through {course}. Your facilitator sees which lessons you’ve marked done. Never your notes or notebook.',
    es: 'Tu grupo está haciendo {course}. Tu facilitador ve qué lecciones marcaste como hechas. Nunca tus notas ni tu cuaderno.',
    pt: 'Seu grupo está fazendo {course}. Seu facilitador vê quais lições você marcou como feitas. Nunca suas notas nem seu caderno.',
  },
  manage: { en: 'Manage', es: 'Administrar', pt: 'Gerenciar' },
  progress: { en: 'How far you’ve come', es: 'Cuánto has avanzado', pt: 'Quanto você avançou' },
  progressNote: {
    en: 'Sessions and lessons you’ve marked done. Nothing else is counted.',
    es: 'Sesiones y lecciones que marcaste como hechas. No se cuenta nada más.',
    pt: 'Sessões e lições que você marcou como feitas. Nada mais é contado.',
  },
  thisWeek: { en: 'This week', es: 'Esta semana', pt: 'Esta semana' },
  firstPractice: {
    en: 'Each session ends with one small thing to try during the week. Yours starts after Session 1.',
    es: 'Cada sesión termina con algo pequeño para probar durante la semana. La tuya empieza después de la sesión 1.',
    pt: 'Cada sessão termina com uma coisa pequena para experimentar durante a semana. A sua começa depois da sessão 1.',
  },
  comeBack: {
    en: 'Live with it for a few days, then come back on {day} for Session {n}.',
    es: 'Vívelo unos días y vuelve el {day} para la sesión {n}.',
    pt: 'Viva isso por alguns dias e volte {day} para a sessão {n}.',
  },
  ready: { en: 'Session {n} is ready whenever you are.', es: 'La sesión {n} está lista cuando tú lo estés.', pt: 'A sessão {n} está pronta quando você estiver.' },
  bringIt: {
    en: 'Live with it, then bring it to your group on {day} for Session {n}.',
    es: 'Vívelo y llévalo a tu grupo el {day} para la sesión {n}.',
    pt: 'Viva isso e leve ao seu grupo {day} para a sessão {n}.',
  },
  inSession: { en: 'In this session', es: 'En esta sesión', pt: 'Nesta sessão' },
  inLesson: { en: 'In this lesson', es: 'En esta lección', pt: 'Nesta lição' },
  stepsCount: { en: '{n} steps', es: '{n} pasos', pt: '{n} passos' },
  partDone: { en: '{d} of {t} done in this part', es: '{d} de {t} hechas en esta parte', pt: '{d} de {t} feitas nesta parte' },
  groupMeets: { en: 'Your group meets {day}.', es: 'Tu grupo se reúne el {day}.', pt: 'Seu grupo se reúne {day}.' },
  nextNight: { en: 'Next group night', es: 'Próxima noche de grupo', pt: 'Próximo encontro do grupo' },
  mapTitle: { en: 'Your path through the course', es: 'Tu camino por el curso', pt: 'Seu caminho pelo curso' },
  mapKicker: { en: 'The journey', es: 'El recorrido', pt: 'O percurso' },
  stateDone: { en: 'done', es: 'hecha', pt: 'feita' },
  stateHere: { en: 'you are here', es: 'estás aquí', pt: 'você está aqui' },
  stateAhead: { en: 'ahead', es: 'por delante', pt: 'à frente' },
  youAreHere: { en: 'You are here', es: 'Estás aquí', pt: 'Você está aqui' },
  hqFrom: { en: 'A hard question from Session {n}', es: 'Una pregunta difícil de la sesión {n}', pt: 'Uma pergunta difícil da sessão {n}' },
  readAnswer: { en: 'Read the answer', es: 'Lee la respuesta', pt: 'Leia a resposta' },
  explore: { en: 'Explore', es: 'Explora', pt: 'Explore' },
  hqBody: { en: 'Straight answers on suffering, hell, science and the church.', es: 'Respuestas directas sobre el sufrimiento, el infierno, la ciencia y la iglesia.', pt: 'Respostas diretas sobre sofrimento, inferno, ciência e a igreja.' },
  practicesBody: {
    en: 'Small private experiments, ten minutes to an evening. No belief required.',
    es: 'Pequeños experimentos privados, de diez minutos a una tarde. No hace falta creer nada.',
    pt: 'Pequenos experimentos particulares, de dez minutos a uma noite. Não é preciso acreditar em nada.',
  },
  libBody: { en: 'Where the texts came from, and what the original words carried.', es: 'De dónde vienen los textos y lo que cargaban las palabras originales.', pt: 'De onde vieram os textos e o que as palavras originais carregavam.' },
  keepReading: { en: 'Keep reading', es: 'Sigue leyendo', pt: 'Continue lendo' },
  courseName: { en: 'Come and See', es: 'Ven y ve', pt: 'Vem e vê' },
  studyName: { en: 'On Its Own Terms', es: 'En sus propios términos', pt: 'Nos termos dela' },
  part: { en: 'Part', es: 'Parte', pt: 'Parte' },
  lesson: { en: 'Lesson', es: 'Lección', pt: 'Lição' },
} satisfies Record<string, Record<Lang, string>>;

const fmtDate = (d: string | Date, lang: Lang) =>
  new Date(d).toLocaleDateString({ en: 'en-US', es: 'es-MX', pt: 'pt-BR' }[lang], { month: 'short', day: 'numeric' });

const LOCALE = { en: 'en-US', es: 'es-MX', pt: 'pt-BR' } as const;
/** A date-only day (YYYY-MM-DD) as "Thursday, Dec 17", read in UTC so it never slips a day. */
const fmtDay = (day: string, lang: Lang) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(LOCALE[lang], { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' });

/** Each part of the course gets its own museum plate on the Continue card. */
const PART_PHOTO: Record<'A' | 'B' | 'C' | 'D', Photo | undefined> = { A: PHOTOS.hero, B: PHOTOS.course, C: PHOTOS.questions, D: PHOTOS.invite };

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
  const [done, visits, notes, answers, study, groups, pdays, stage, last] = await Promise.all([
    completedKeys(user.id),
    lastVisits(db, user.id),
    recentNotes(db, user.id, 3),
    recentAnswers(db, user.id, 3),
    currentStudy(db, user.id),
    cohortsForMember(db, user.id),
    practiceDays(user.id),
    // Only whether it was answered, to decide whether to offer the private question. Never shown.
    stageOf(db, user.id),
    lastDone(db, user.id, coursePrefix('course')),
  ]);

  const sessions = getSessions(lang);
  const lessons = getLessons(lang);
  const orders = courseOrders(lang);
  // Continue offers only what's open: a course read with a group waits until they're in one.
  const target = pickUp(visits.lesson, done, { ...orders, study: openLessonNumbers(lessons, await openCourses(db, user, done, lessons)) });
  // The study ring is On Its Own Terms; the six kinds-of-writing courses keep their own progress.
  const rings = homeProgress(done, { ...orders, study: lessons.filter((l) => l.track === 'basics').map((l) => l.n) });

  // The journey map: "here" follows the Continue card when it points into the course.
  const current = target.mode === 'resume' || target.mode === 'next' ? (target.track === 'course' ? target.n : null) : null;
  const states = journeyStates(sessions.map((s) => s.n), done, current);
  const hereN = sessions.find((s) => states[s.n] === 'here')?.n ?? null;
  const parts = (Object.keys(UNITS) as (keyof typeof UNITS)[]).map((u) => ({
    id: u,
    title: pick(UNITS[u], lang),
    sessions: sessions.filter((s) => s.unit === u).map((s) => ({ n: s.n, title: s.title, state: states[s.n] })),
  }));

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

  // One Hard Question the session they're on raises (questions' `sessions:` frontmatter).
  const hqSession = hereN ?? sessions[sessions.length - 1].n;
  const hq = questionsForSession(hqSession, lang)[0] ?? null;

  // This week: the practice from the latest session they've finished that has one, their
  // group's next night, and the day to come back (in the app only, decision P8).
  const practiced = [...sessions].reverse().find((s) => done.has(courseKey('course', s.n)) && s.practice);
  const practicedGuide = practiced?.practiceSlug ? getPractice(practiced.practiceSlug, lang) : null;
  const today = new Date().toISOString().slice(0, 10);
  const group = groups.find((g) => !g.archived) ?? null;
  // A group reading On Its Own Terms meets once a week for each lesson; its nights don't
  // belong to a course session, so the course line below doesn't name them.
  const groupNight = group ? nextGroupNight(group.starts_on, today, groupUnits(group.course, lang).length) : null;
  const courseNight = group && isStudyCourse(group.course) ? null : groupNight;
  const backOn = comeBackOn(last?.day ?? null, courseNight, today);
  const backLine = hereN
    ? courseNight
      ? c('bringIt').replace('{day}', fmtDay(courseNight, lang)).replace('{n}', String(hereN))
      : backOn
        ? c('comeBack').replace('{day}', fmtDay(backOn, lang)).replace('{n}', String(hereN))
        : c('ready').replace('{n}', String(hereN))
    : null;

  // The private nudge: where they were, this week's practice, what's next. In the app only (P8).
  const lastN = parseCourseKey(last?.item_key)?.n ?? null;
  const nudge = homeNudge(lastN && last ? { n: lastN, day: last.day } : null, hereN, today);
  const nudgePractice = practicedGuide ? { title: practicedGuide.title, href: `/practices/${practicedGuide.slug}` } : practiced ? { title: null, href: `/course/${practiced.n}#practice` } : null;

  const practiceCount = getPractices(lang).length;
  const askStage = done.has(courseKey('course', 1)) && !stage;
  // "Welcome" until they finish something or write something; opening Session 1 isn't enough (F168).
  const isNew = isFirstVisit(done, jottings.length);
  const library = visits.library ? describeItem(visits.library.itemKey, lang) : null;
  const first = user.name.trim().split(/\s+/)[0] || user.name;

  return (
    <div className="shell pb-10 pt-8 sm:pt-12">
      <header className="rise flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className="kicker kicker-accent">{c('home')}</p>
          <h1 className="mt-2 text-heading font-medium leading-[1.08] tracking-[-.02em] text-balance sm:text-[2.6rem]">
            {c(isNew ? 'welcome' : 'welcomeBack').replace('{name}', first)}
          </h1>
        </div>
      </header>

      {nudge && <HomeNudgeCard nudge={nudge} practice={nudgePractice} lang={lang} />}

      {/* 1. Continue, with both tracks' progress beside it. */}
      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-6">
        <ContinueCard target={target} lang={lang} sessions={sessions} lessons={lessons} done={done} />
        <section className="paper rise rise-2 flex flex-col p-5 sm:p-6" aria-labelledby="progress-h">
          <h2 id="progress-h" className="kicker">{c('progress')}</h2>
          <div className="mt-3 grid grid-cols-2 gap-1 lg:flex-1 lg:grid-cols-1 lg:content-around lg:gap-4">
            {COURSE_IDS.map((id) => (
              <ProgressRing key={id} ring={rings[id]} name={pick(COURSES[id].labels.name, lang)} unit={pick(COURSES[id].labels.unitsDone, lang)} of={c('of')} href={lhref(lang, COURSES[id].basePath)} tone={COURSES[id].tone} />
            ))}
          </div>
          <p className="sans mt-auto pt-4 text-micro leading-relaxed text-[var(--faint)]">{c('progressNote')}</p>
        </section>
      </div>

      {/* 2. This week: the practice, when to come back, the group. */}
      <section className="paper practice-card rise rise-3 relative mt-5 overflow-hidden p-5 sm:p-6" aria-labelledby="week-h">
        <div className={`relative grid gap-6 ${group ? 'lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-10' : ''}`}>
          <div className="min-w-0">
            <h2 id="week-h" className="kicker kicker-accent flex items-center gap-2"><Sprout size={14} aria-hidden="true" /> {practiced ? c('practice') : c('thisWeek')}</h2>
            {practiced ? (
              <>
                <p className="mt-2.5 max-w-[60ch] text-body leading-relaxed">{practiced.practice}</p>
                <p className="sans mt-1.5 text-small text-[var(--ink-soft)]">
                  {c('fromSession')} <Link href={lhref(lang, `/course/${practiced.n}#practice`)}>{t('session', lang).toLowerCase()} {practiced.n}</Link>
                  {practicedGuide && <> · <Link href={lhref(lang, `/practices/${practicedGuide.slug}`)}>{practicedGuide.title}</Link></>}
                </p>
                <PracticeCheckin itemKey={courseKey('course', practiced.n)} days={pdays} log={logPractice} labels={{ did: c('did'), didToday: c('didToday'), streak: c('streak'), week: c('week') }} />
              </>
            ) : (
              <p className="sans mt-2.5 max-w-[60ch] text-ui leading-relaxed text-[var(--ink-soft)]">{c('firstPractice')}</p>
            )}
            {backLine && practiced && (
              <p className="sans mt-4 flex items-start gap-2 border-t border-[var(--rule)] pt-4 text-small leading-relaxed text-[var(--ink)]">
                <CalendarDays size={15} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden="true" /> <span>{backLine}</span>
              </p>
            )}
          </div>
          {group && (
            <div className="well p-4 sm:p-5" aria-labelledby="group-h">
              <h3 id="group-h" className="kicker flex items-center gap-2"><Users size={14} aria-hidden="true" /> {c('group')}</h3>
              <p className="mt-2 text-title font-medium leading-snug">{group.name}</p>
              <p className="sans mt-0.5 text-small"><Link href={lhref(lang, GROUP_COURSES[group.course].path)} className="hit font-medium">{pick(GROUP_COURSES[group.course].name, lang)}</Link></p>
              {group.facilitator_name && <p className="sans text-small text-[var(--ink-soft)]">{c('with')} {group.facilitator_name}</p>}
              {groupNight && (
                <p className="sans mt-3 flex items-baseline gap-2 text-small">
                  <span className="text-[var(--ink-soft)]">{c('nextNight')}:</span>
                  <span className="font-semibold text-[var(--ink)]">{fmtDay(groupNight, lang)}</span>
                </p>
              )}
              <p className="sans mt-3 text-micro leading-relaxed text-[var(--ink-soft)]">
                {c(isStudyCourse(group.course) ? 'groupSeesStudy' : 'groupSees').replace('{course}', pick(GROUP_COURSES[group.course].name, lang))} <Link href={lhref(lang, '/account#group')}>{c('manage')}</Link>
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 3. The journey map: every session, done, here, or ahead. */}
      <section className="mt-12" aria-labelledby="map-h">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="kicker">{c('mapKicker')}</p>
            <h2 id="map-h" className="mt-1.5 text-title font-medium leading-tight">{c('mapTitle')}</h2>
          </div>
          <Link href={lhref(lang, '/course')} className="hit sans text-small font-medium">{c('allSessions')} <ArrowRight size={14} className="inline -translate-y-px" aria-hidden="true" /></Link>
        </div>
        <div className="paper mt-4 p-5 sm:p-6">
          <JourneyMap
            lang={lang}
            parts={parts}
            labels={{ title: c('mapTitle'), session: t('session', lang), done: c('stateDone'), here: c('stateHere'), ahead: c('stateAhead'), youAreHere: c('youAreHere') }}
          />
        </div>
      </section>

      {askStage && <StageAsk lang={lang} className="rise mt-6" />}

      {/* 4. The notebook, with one hard question the current session raises. */}
      <section className="mt-12 grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-10" aria-labelledby="nb-h">
        <div className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="kicker flex items-center gap-2"><NotebookPen size={14} aria-hidden="true" /> {t('notebook', lang)}</p>
              <h2 id="nb-h" className="mt-1.5 text-title font-medium leading-tight">{c('notebookTitle')}</h2>
            </div>
            <p className="sans m-0 inline-flex items-center gap-1.5 text-micro text-[var(--faint)]"><Lock size={12} aria-hidden="true" /> {c('private')}</p>
          </div>
          {jottings.length ? (
            <ol className="m-0 mt-4 list-none border-t border-[var(--rule-strong)] p-0">
              {jottings.map((j) => (
                <li key={j.key} className="border-b border-[var(--rule)]">
                  <Link href={lhref(lang, j.href)} className="group grid gap-x-6 gap-y-1 py-4 text-[var(--ink)] sm:grid-cols-[minmax(0,1fr)_auto]">
                    <span className="sans block truncate text-micro font-semibold uppercase tracking-[.08em] text-[var(--accent-ink)]">{j.context}</span>
                    <span className="mono row-start-1 hidden text-micro text-[var(--faint)] sm:col-start-2 sm:block">{fmtDate(j.at, lang)}</span>
                    <span className="line-clamp-2 block whitespace-pre-line text-ui leading-relaxed text-[var(--ink-soft)] transition-colors group-hover:text-[var(--ink)] sm:col-span-2">{j.body}</span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <div className="mt-4 border-y border-[var(--rule-strong)] py-6">
              <p className="max-w-[52ch] text-ui italic leading-relaxed text-[var(--ink-soft)]">{c('notebookEmpty')}</p>
            </div>
          )}
          <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            <Link href={lhref(lang, '/study/notebook')} className="btn btn-ghost btn-sm">{c('notebookOpen')} <ArrowRight size={14} aria-hidden="true" /></Link>
          </p>
        </div>
        {hq && (
          <Link href={lhref(lang, `/questions/${hq.slug}`)} className="paper lift group relative flex flex-col overflow-hidden p-5 text-[var(--ink)] sm:p-6" aria-describedby="hq-from">
            <span id="hq-from" className="kicker kicker-accent flex items-center gap-2"><HelpCircle size={14} aria-hidden="true" /> {c('hqFrom').replace('{n}', String(hqSession))}</span>
            <span className="mt-3 block text-title font-medium leading-snug group-hover:text-[var(--accent-ink)]">{hq.title}</span>
            <span className="mt-2 line-clamp-3 text-ui leading-relaxed text-[var(--ink-soft)]">{hq.short}</span>
            <span className="sans mt-auto inline-flex items-center gap-1.5 pt-4 text-small font-medium text-[var(--accent-ink)]">
              {c('readAnswer')} <ArrowRight size={14} aria-hidden="true" className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
            </span>
          </Link>
        )}
      </section>

      {/* 5. Explore, smaller: the rest of the site, and the word lookup. */}
      <section className="mt-12 border-t border-[var(--rule-strong)] pt-6" aria-labelledby="explore-h">
        <h2 id="explore-h" className="kicker">{c('explore')}</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.35fr)]">
          {(
            [
              ['/questions', t('navQuestions', lang), c('hqBody'), <HelpCircle key="q" size={18} />, 'accent'],
              ['/practices', `${t('navPractices', lang)} · ${practiceCount}`, c('practicesBody'), <Sprout key="p" size={18} />, 'ok'],
              [library?.href ?? '/library', library ? `${t('navLibrary', lang)} · ${c('keepReading')}` : t('navLibrary', lang), library ? library.title : c('libBody'), <Library key="l" size={18} />, 'accent'],
            ] as const
          ).map(([href, title, body, icon, tone]) => (
            <Link key={href} href={lhref(lang, href)} className="paper lift group flex items-start gap-3 !rounded-control p-4 text-[var(--ink)]">
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-control ${tone === 'ok' ? 'bg-[var(--ok-soft)] text-[var(--ok)]' : 'bg-[var(--accent-soft)] text-[var(--accent)]'}`} aria-hidden="true">{icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-ui font-medium leading-snug group-hover:text-[var(--accent-ink)]">{title}</span>
                <span className="sans mt-0.5 line-clamp-2 block text-small leading-snug text-[var(--ink-soft)]">{body}</span>
              </span>
            </Link>
          ))}
          <div className="paper flex flex-col !rounded-control p-4">
            <p className="flex items-center gap-2 text-ui font-medium leading-snug">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]" aria-hidden="true"><Languages size={18} /></span>
              <span id="words-h">{c('wordsTitle')}</span>
            </p>
            <form action="/study/words" method="get" className="mt-3 flex gap-2" role="search" aria-labelledby="words-h">
              <label htmlFor="home-ref" className="sr-only">{c('wordsLabel')}</label>
              <input id="home-ref" name="ref" className="input !mt-0 min-w-0 flex-1 !py-2" placeholder={study?.passage ?? localizeRef(EXAMPLE_PASSAGE, lang)} defaultValue="" autoComplete="off" enterKeyHint="go" required />
              <button className="btn btn-sm shrink-0 !px-4" type="submit">{c('wordsGo')}</button>
            </form>
          </div>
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
  done,
}: {
  target: PickUp;
  lang: Lang;
  sessions: ReturnType<typeof getSessions>;
  lessons: ReturnType<typeof getLessons>;
  done: Set<string>;
}) {
  const c = (k: keyof typeof H) => pick(H[k], lang);
  const shell = 'paper rise rise-1 relative grid overflow-hidden !rounded-surface sm:grid-cols-[minmax(0,.82fr)_minmax(0,1.18fr)]';

  if (target.mode === 'finished') {
    return (
      <section className={shell} aria-labelledby="continue-h">
        <PhotoFrame photo={PHOTOS.about} className="!rounded-none min-h-[200px] sm:min-h-full" sizes="(min-width: 1024px) 360px, 100vw" />
        <div className="p-6 sm:p-9">
          <p className="kicker kicker-accent">{c('pickUp')}</p>
          <h2 id="continue-h" className="mt-3 text-heading font-medium leading-tight">{c('finishedTitle')}</h2>
          <p className="mt-3 max-w-[48ch] text-ui leading-relaxed text-[var(--ink-soft)]">{c('finishedBody')}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={lhref(lang, RHYTHM_HREF)} className="btn">{pick(STAGE_NAMES.rhythm, lang)} <ArrowRight size={16} aria-hidden="true" /></Link>
            <Link href={lhref(lang, '/library')} className="btn btn-ghost">{t('navLibrary', lang)}</Link>
            <Link href={lhref(lang, '/talk')} className="btn btn-ghost">{t('navTalk', lang)}</Link>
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
        <PhotoFrame photo={PART_PHOTO.A ?? PHOTOS.study} lang={lang} priority position="50% 50%" className="!rounded-none min-h-[200px] sm:min-h-full" sizes="(min-width: 1024px) 360px, 100vw">
          <span aria-hidden="true" className="lesson-numeral absolute bottom-4 left-5 z-[2] !text-display !text-white [text-shadow:0_4px_24px_rgb(0_0_0/.45)]">01</span>
        </PhotoFrame>
        <div className="flex flex-col p-6 sm:p-9">
          <p className="kicker kicker-accent flex items-center gap-2"><Play size={13} aria-hidden="true" /> {c('startHere')}</p>
          <p className="sans mt-4 text-small text-[var(--ink-soft)]">{c('courseName')} · {t('session', lang)} 1</p>
          <h2 id="continue-h" className="mt-1 text-heading font-medium leading-tight tracking-[-.012em]">{s1.title}</h2>
          <p className="mt-3 max-w-[48ch] text-ui italic leading-relaxed text-[var(--ink-soft)]">{s1.question}</p>
          <p className="sans mt-3 max-w-[52ch] text-small leading-relaxed text-[var(--ink-soft)]">{c('startBody').replace('{time}', sessionTime(sessions[0]?.minutes ?? 30, lang, false))}</p>
          <div className="mt-7">
            <Link href={lhref(lang, '/course/1')} className="btn !px-7 !py-3.5 text-ui">{c('startSession')} <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          <Link href={lhref(lang, '/study/1')} className="group mt-7 flex items-center gap-4 border-t border-[var(--rule)] pt-5 text-[var(--ink)]">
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
  // The session's steps, with the one they were on marked and the ones before it ticked.
  const lessonItem = !isCourse ? lessons.find((l) => l.n === target.n) : undefined;
  const sessionItem = isCourse ? sessions.find((x) => x.n === target.n) : undefined;
  const allSteps = sessionItem ? sessionSteps(sessionItem, lang) : lessonItem ? lessonSteps(lessonItem, lang) : [];
  const steps = stepWindow(allSteps, step);
  // The step names come from the text itself: English when it isn't translated yet.
  const stepsLang = (sessionItem ?? lessonItem)?.translated === false ? 'en' : lang;
  const stepBase = `/${target.track}/${target.n}`;
  const unitKey = isCourse ? sessions.find((x) => x.n === target.n)?.unit : undefined;
  const partItems = unitKey ? sessions.filter((x) => x.unit === unitKey) : lessons.filter((x) => x.part === lessons.find((l) => l.n === target.n)?.part);
  // What the reader sees: a session's number, or a study lesson's place in the course (its number is only an id).
  const shownN = lessonItem ? lessonItem.trackPos : target.n;
  const partDoneN = partItems.filter((x) => done.has(`${target.track}:${x.n}`)).length;
  const photo = unitKey ? PART_PHOTO[unitKey] ?? PHOTOS.study : PHOTOS.about;

  return (
    <section className={shell} aria-labelledby="continue-h">
      <PhotoFrame photo={photo} lang={lang} priority position="50% 55%" className="!rounded-none min-h-[200px] sm:min-h-full" sizes="(min-width: 1024px) 360px, 100vw">
        <span aria-hidden="true" className="lesson-numeral absolute bottom-4 left-5 z-[2] !text-display !text-white [text-shadow:0_4px_24px_rgb(0_0_0/.45)]">{String(shownN).padStart(2, '0')}</span>
      </PhotoFrame>
      <div className="flex flex-col p-6 sm:p-9">
        <p className="kicker kicker-accent flex items-center gap-2"><Play size={13} aria-hidden="true" /> {target.mode === 'resume' ? c('pickUp') : c('upNext')}</p>
        <p className="sans mt-4 text-small text-[var(--ink-soft)]">{where}</p>
        <h2 id="continue-h" className="mt-1 text-heading font-medium leading-tight tracking-[-.012em]">
          <span className="sr-only">{unitWord} {shownN}: </span>{title}
        </h2>
        {question && <p className="mt-3 max-w-[48ch] text-ui italic leading-relaxed text-[var(--ink-soft)]">{question}</p>}
        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link href={lhref(lang, target.href)} className="btn !px-7 !py-3.5 text-ui">
            {target.mode === 'resume' ? c('continue') : `${c('open')} ${unitWord.toLowerCase()} ${shownN}`} <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link href={lhref(lang, isCourse ? '/course' : '/study')} className="hit sans text-small font-medium">{isCourse ? c('allSessions') : c('allLessons')}</Link>
        </div>
        {steps.rows.length > 0 && (
          <nav className="mt-6" aria-labelledby="steps-h">
            <p className="sans flex items-baseline justify-between gap-3 text-micro">
              <span id="steps-h" className="font-semibold uppercase tracking-[.1em] text-[var(--ink-soft)]">{isCourse ? c('inSession') : c('inLesson')}</span>
              <span className="mono text-[var(--faint)]">{c('stepsCount').replace('{n}', String(steps.total))}</span>
            </p>
            <ol lang={stepsLang} className="m-0 mt-2 list-none border-t border-[var(--rule)] p-0">
              {steps.rows.map((r) => (
                <li key={r.id} className="border-b border-[var(--rule)]">
                  <Link
                    href={lhref(lang, `${stepBase}#${r.id}`)}
                    aria-current={r.state === 'here' ? 'step' : undefined}
                    className="group flex min-h-11 items-center gap-3 py-1.5 text-[var(--ink)]"
                  >
                    <span
                      aria-hidden="true"
                      className={`sans grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold ${
                        r.state === 'done' ? 'bg-[var(--ok)] text-[var(--paper)]' : r.state === 'here' ? 'bg-[var(--accent)] text-[var(--on-accent)]' : 'border border-[var(--rule-strong)] text-[var(--ink-soft)]'
                      }`}
                    >
                      {r.state === 'done' ? <Check size={12} strokeWidth={3} /> : String(r.index + 1).padStart(2, '0')}
                    </span>
                    <span className={`min-w-0 flex-1 truncate text-small ${r.state === 'here' ? 'font-semibold text-[var(--accent-ink)]' : r.state === 'done' ? 'text-[var(--ink-soft)]' : ''} group-hover:text-[var(--accent-ink)]`}>
                      {r.text}
                      {r.state !== 'todo' && <span className="sr-only">, {r.state === 'done' ? t('statusDone', lang) : c('youWereAt').toLowerCase()}</span>}
                    </span>
                    {r.state === 'here' && <ArrowRight size={14} aria-hidden="true" className="shrink-0 text-[var(--accent)]" />}
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
        )}
        {partItems.length > 1 && (
          <div className="mt-auto pt-5">
            <p className="sans m-0 inline-flex items-center gap-2 text-small text-[var(--ink-soft)]">
              <span className="flex gap-1" aria-hidden="true">
                {partItems.map((x) => (
                  <span key={x.n} className={`h-1.5 w-5 rounded-full ${done.has(`${target.track}:${x.n}`) ? 'bg-[var(--ok)]' : x.n === target.n ? 'bg-[var(--accent)]' : 'bg-[var(--rule-strong)]'}`} />
                ))}
              </span>
              {c('partDone').replace('{d}', String(partDoneN)).replace('{t}', String(partItems.length))}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
