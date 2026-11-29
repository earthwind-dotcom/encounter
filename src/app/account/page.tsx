import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUser } from '@/lib/session';
import { getDb } from '@/lib/db';
import { canFacilitate, signInMethods } from '@/lib/auth';
import { googleEnabled, isGoogleError } from '@/lib/google';
import { GoogleButton, GoogleNotice } from '@/components/google-button';
import { getLibrary, getQuestions, getSessions } from '@/lib/content';
import { completedKeys } from '@/lib/learner';
import { deleteAccount, leaveCohortAction, signOut, unlinkGoogleAction } from '@/app/actions';
import { cohortsForMember } from '@/lib/cohorts';
import { JoinCohortForm } from '@/components/cohort-forms';
import { StagePicker } from '@/components/stage-picker';
import { getLang } from '@/lib/lang';
import { countLabel, pick, t, type Lang, type Plural } from '@/lib/i18n';

const ANSWER_WORD: Plural = { en: { one: 'answer', other: 'answers' }, es: { one: 'respuesta', other: 'respuestas' }, pt: { one: 'resposta', other: 'respostas' } };
const NOTE_WORD: Plural = { en: { one: 'note', other: 'notes' }, es: { one: 'nota', other: 'notas' }, pt: { one: 'nota', other: 'notas' } };
import { ArrowRight, BookOpenText, Compass, HelpCircle, Sprout, KeyRound, LayoutDashboard, Lock, LogOut, NotebookPen, Play, ShieldCheck, Trash2, Users } from 'lucide-react';
import { PageHeader, ProgressRing, Stat } from '@/components/ui';
import { PracticeCalendar } from '@/components/lms/practice';
import { practiceDays } from '@/lib/practice';
import { getLessons, lessonKey } from '@/lib/study';
import { countEntries, currentStudy } from '@/lib/notebook';

const COPY = {
  pickUp: { en: 'Pick up where you left off', es: 'Sigue donde te quedaste', pt: 'Continue de onde parou' },
  finished: { en: 'You’ve finished the course', es: 'Terminaste el curso', pt: 'Você terminou o curso' },
  stage2: { en: 'Keep going: Stage 2, practicing', es: 'Sigue: Etapa 2, la práctica', pt: 'Continue: Etapa 2, a prática' },
  of: { en: 'of', es: 'de', pt: 'de' },
  sessions: { en: 'sessions', es: 'sesiones', pt: 'sessões' },
  questionsRead: { en: 'Hard questions read', es: 'Preguntas difíciles leídas', pt: 'Perguntas difíceis lidas' },
  browse: { en: 'Browse questions →', es: 'Ver las preguntas →', pt: 'Ver as perguntas →' },
  whereAreYou: { en: 'Where are you with following Jesus?', es: '¿Dónde estás en cuanto a seguir a Jesús?', pt: 'Onde você está em relação a seguir Jesus?' },
  onlyYou: {
    en: 'Only you can see this. There’s no wrong answer, and you can change it any time. If you pick “Ready to start,” you might want to',
    es: 'Solo tú puedes ver esto. No hay respuesta equivocada, y puedes cambiarla cuando quieras. Si eliges «Listo para empezar», quizá quieras',
    pt: 'Só você pode ver isto. Não há resposta errada, e você pode mudar quando quiser. Se escolher “Pronto para começar”, talvez queira',
  },
  readPlain: { en: 'read what it means in plain words', es: 'leer qué significa en palabras sencillas', pt: 'ler o que significa em palavras simples' },
  or: { en: 'or', es: 'o', pt: 'ou' },
  talk: { en: 'talk to someone', es: 'hablar con alguien', pt: 'falar com alguém' },
  yourGroup: { en: 'Your group', es: 'Tu grupo', pt: 'Seu grupo' },
  with: { en: 'with', es: 'con', pt: 'com' },
  leave: { en: 'Leave', es: 'Salir', pt: 'Sair' },
  enterCode: {
    en: 'Doing the course with a group? Enter the code your facilitator gave you.',
    es: '¿Haces el curso con un grupo? Escribe el código que te dio tu facilitador.',
    pt: 'Está fazendo o curso com um grupo? Digite o código que seu facilitador deu.',
  },
  facSees: {
    en: 'Your facilitator will see which sessions you’ve marked done, so they know how you’re getting on. Never your notes, and never your answer above.',
    es: 'Tu facilitador verá qué sesiones marcaste como hechas, para saber cómo vas. Nunca tus notas, y nunca tu respuesta de arriba.',
    pt: 'Seu facilitador verá quais sessões você marcou como feitas, para saber como você está indo. Nunca suas notas, e nunca sua resposta acima.',
  },
  notesTitle: { en: 'Your notebook: notes on pages', es: 'Tu cuaderno: notas en páginas', pt: 'Seu caderno: notas em páginas' },
  openStudy: { en: 'Your notebook: the study', es: 'Tu cuaderno: el estudio', pt: 'Seu caderno: o estudo' },
  notesEmpty: {
    en: 'Notes you write on any session, question or article will collect here.',
    es: 'Las notas que escribas en cualquier sesión, pregunta o artículo se juntarán aquí.',
    pt: 'As notas que você escrever em qualquer sessão, pergunta ou artigo vão se juntar aqui.',
  },
  deleteMine: { en: 'Delete my account', es: 'Borrar mi cuenta', pt: 'Excluir minha conta' },
  deleteWarn: {
    en: 'This permanently deletes your account, progress, notes and stage. It can’t be undone.',
    es: 'Esto borra para siempre tu cuenta, tu avance, tus notas y tu etapa. No se puede deshacer.',
    pt: 'Isto exclui para sempre sua conta, seu progresso, suas notas e sua etapa. Não pode ser desfeito.',
  },
  deleteAll: { en: 'Delete everything', es: 'Borrar todo', pt: 'Excluir tudo' },
  howSignIn: { en: 'How you sign in', es: 'Cómo entras', pt: 'Como você entra' },
  withEmail: { en: 'Email and password', es: 'Correo y contraseña', pt: 'E-mail e senha' },
  noPassword: { en: 'No password yet', es: 'Aún sin contraseña', pt: 'Ainda sem senha' },
  setPassword: { en: 'Set one by email', es: 'Crea una por correo', pt: 'Crie uma por e-mail' },
  googleOn: { en: 'Connected', es: 'Conectado', pt: 'Conectado' },
  googleOff: { en: 'Use your Google account to sign in with one tap.', es: 'Usa tu cuenta de Google para entrar con un toque.', pt: 'Use sua conta do Google para entrar com um toque.' },
  disconnect: { en: 'Disconnect', es: 'Desconectar', pt: 'Desconectar' },
  keepOne: { en: 'Set a password before disconnecting, so you can still get in.', es: 'Crea una contraseña antes de desconectar, para que puedas seguir entrando.', pt: 'Crie uma senha antes de desconectar, para continuar conseguindo entrar.' },
} satisfies Record<string, Record<Lang, string>>;

export async function generateMetadata(): Promise<Metadata> {
  return { title: t('account', await getLang()), robots: { index: false } };
}


/** Turns an item key back into a title and link, for the notes list. */
function describe(key: string, lang: Lang): { title: string; href: string } {
  const [kind, id] = key.split(':');
  if (kind === 'course') {
    const s = getSessions(lang).find((x) => String(x.n) === id);
    return { title: s ? `${t('session', lang)} ${s.n}: ${s.title}` : key, href: `/course/${id}` };
  }
  if (kind === 'question') {
    const q = getQuestions(lang).find((x) => x.slug === id);
    return { title: q?.title ?? key, href: `/questions/${id}` };
  }
  const [section, slug] = id.split('/');
  const a = getLibrary()[section]?.articles.find((x) => x.slug === slug);
  return { title: a ? pick(a.title, lang) : key, href: `/library/${id}` };
}

export default async function Account({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const user = await requireUser('/account');
  const googleParam = (await searchParams).google;
  const notice = googleParam === 'connected' || isGoogleError(googleParam) ? googleParam : null;
  const lang = await getLang();
  const c = (k: keyof typeof COPY) => pick(COPY[k], lang);
  const db = await getDb();
  const [done, stageRows, notes, groups, pdays, methods] = await Promise.all([
    completedKeys(user.id),
    db.query<{ stage: string }>('SELECT stage FROM journey_stage WHERE user_id = $1', [user.id]),
    db.query<{ item_key: string; body: string; updated_at: Date }>(
      'SELECT item_key, body, updated_at FROM notes WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 50',
      [user.id],
    ),
    cohortsForMember(db, user.id),
    practiceDays(user.id),
    signInMethods(db, user.id),
  ]);
  const sessions = getSessions(lang);
  const nextSession = sessions.find((s) => !done.has(`course:${s.n}`));
  const courseDone = sessions.filter((s) => done.has(`course:${s.n}`)).length;
  const lessons = getLessons(lang);
  const lessonsDone = lessons.filter((l) => done.has(lessonKey(l.n))).length;
  const [study, answers] = await Promise.all([currentStudy(db, user.id), countEntries(db, user.id)]);
  const questionsDone = getQuestions('en').filter((q) => done.has(`question:${q.slug}`)).length;

  const card = 'glass p-6 sm:p-7';
  return (
    <div className="shell">
      <PageHeader
        kicker={t('account', lang)}
        title={pick({ en: `Good to see you, ${user.name}.`, es: `Qué bueno verte, ${user.name}.`, pt: `Que bom ver você, ${user.name}.` }, lang)}
      />
      {notice && <div className="mt-6 max-w-2xl"><GoogleNotice code={notice} lang={lang} /></div>}

      <div className="mt-10 grid gap-4 lg:grid-cols-4">
        <Link href={nextSession ? `/course/${nextSession.n}` : '/course'} className="glass-strong lift rise rise-1 group flex flex-wrap items-center gap-6 rounded-[24px] p-6 text-[var(--ink)] sm:flex-nowrap lg:col-span-2">
          <ProgressRing value={courseDone} total={sessions.length} size={104} label={`${courseDone} ${c('of')} ${sessions.length} ${c('sessions')}`} />
          <span className="min-w-0">
            <span className="kicker kicker-accent">{nextSession ? c('pickUp') : c('finished')}</span>
            <span className="mt-2 block text-[1.4rem] font-medium leading-snug">
              {nextSession ? `${t('session', lang)} ${nextSession.n}: ${nextSession.title}` : c('stage2')}
            </span>
            {nextSession && <span className="mt-1 block text-[.95rem] italic text-[var(--ink-soft)]">{nextSession.question}</span>}
            <span className="sans mt-4 inline-flex items-center gap-1.5 text-[.88rem] font-medium text-[var(--accent)]">
              <Play size={14} /> {pick({ en: 'Open session', es: 'Abrir sesión', pt: 'Abrir sessão' }, lang)}
              <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
            </span>
          </span>
        </Link>
        <div className="rise rise-2 [&>div]:h-full"><Stat label={c('questionsRead')} value={questionsDone} hint={<Link href="/questions">{c('browse')}</Link>} icon={<HelpCircle size={19} />} /></div>
        <div className="rise rise-3 [&>div]:h-full">
          {/* One notebook: the study answers and the notes on any page, counted together. */}
          <Stat
            label={t('notebook', lang)}
            value={notes.length + answers}
            icon={<NotebookPen size={19} />}
            hint={
              <span className="flex flex-col gap-0.5">
                <Link href="/study/notebook">{countLabel(answers, ANSWER_WORD, lang)} · {pick({ en: 'your study', es: 'tu estudio', pt: 'seu estudo' }, lang)}</Link>
                <Link href="#notes">{countLabel(notes.length, NOTE_WORD, lang)} · {pick({ en: 'on pages', es: 'en páginas', pt: 'em páginas' }, lang)}</Link>
              </span>
            }
          />
        </div>
      </div>

      <Link href={study ? '/study/notebook' : '/study'} className="glass lift rise mt-4 flex flex-wrap items-center gap-4 rounded-[22px] p-5 text-[var(--ink)]">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]"><BookOpenText size={19} /></span>
        <span className="min-w-0 flex-1">
          <span className="kicker">{pick({ en: 'Reading the Bible Well', es: 'Leer bien la Biblia', pt: 'Ler bem a Bíblia' }, lang)}</span>
          <span className="mt-0.5 block text-[1.05rem] font-medium leading-snug">
            {lessonsDone} {c('of')} {lessons.length} {pick({ en: 'lessons', es: 'lecciones', pt: 'lições' }, lang)}
            {study ? ` · ${pick({ en: 'notebook', es: 'cuaderno', pt: 'caderno' }, lang)}: ${study.passage}` : ''}
          </span>
        </span>
        <ArrowRight size={16} className="text-[var(--accent)]" />
      </Link>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section className={`${card} lg:col-span-2 grid gap-6 md:grid-cols-[minmax(0,1fr)_280px] md:items-center`} aria-labelledby="practice">
          <div>
            <h2 id="practice" className="flex items-center gap-2.5 text-[1.35rem] font-medium"><Sprout size={19} className="text-[var(--ok)]" /> {pick({ en: 'Your practice', es: 'Tu práctica', pt: 'Sua prática' }, lang)}</h2>
            <p className="mt-2 max-w-[48ch] text-[.98rem] leading-relaxed text-[var(--ink-soft)]">
              {pick({
                en: 'Every session ends with something small to try that week: silence, a slow reading, an honest prayer. Check in on the days you do it. It’s for you, not a score.',
                es: 'Cada sesión termina con algo pequeño para probar esa semana: silencio, una lectura lenta, una oración honesta. Márcalo los días que lo hagas. Es para ti, no es una calificación.',
                pt: 'Cada sessão termina com algo pequeno para experimentar naquela semana: silêncio, uma leitura lenta, uma oração honesta. Marque os dias em que fizer. É para você, não é uma nota.',
              }, lang)}
            </p>
            {nextSession && (
              <Link href={`/course/${Math.max(1, nextSession.n - 1)}#practice`} className="sans mt-4 inline-flex items-center gap-1.5 text-[.88rem] font-medium">
                {pick({ en: 'This week’s practice', es: 'La práctica de esta semana', pt: 'A prática desta semana' }, lang)} <ArrowRight size={14} />
              </Link>
            )}
          </div>
          <PracticeCalendar
            days={pdays}
            labels={{
              title: pick({ en: 'The last four weeks', es: 'Las últimas cuatro semanas', pt: 'As últimas quatro semanas' }, lang),
              streak: { en: ['day running', 'days running'], es: ['día seguido', 'días seguidos'], pt: ['dia seguido', 'dias seguidos'] }[lang] as [string, string],
              total: { en: ['day in four weeks', 'days in four weeks'], es: ['día en cuatro semanas', 'días en cuatro semanas'], pt: ['dia em quatro semanas', 'dias em quatro semanas'] }[lang] as [string, string],
              empty: pick({ en: 'Nothing yet. Open a session and press “I did it today.”', es: 'Nada todavía. Abre una sesión y toca «Lo hice hoy».', pt: 'Nada ainda. Abra uma sessão e toque em “Fiz hoje”.' }, lang),
              weekdays: { en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'], es: ['L', 'M', 'M', 'J', 'V', 'S', 'D'], pt: ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'] }[lang],
            }}
          />
        </section>
        <section className={card} aria-labelledby="stage">
          <h2 id="stage" className="flex items-center gap-2.5 text-[1.35rem] font-medium"><Compass size={19} className="text-[var(--accent)]" /> {c('whereAreYou')}</h2>
          <p className="sans mt-2 text-[.88rem] leading-relaxed text-[var(--ink-soft)]">
            <Lock size={12} className="mr-1 inline -translate-y-px" /> {c('onlyYou')} <Link href="/course/pathway/offer">{c('readPlain')}</Link> {c('or')} <Link href="/talk">{c('talk')}</Link>.
          </p>
          <StagePicker initial={stageRows[0]?.stage ?? null} lang={lang} />
        </section>

        <section className={card} aria-labelledby="groups">
          <h2 id="groups" className="flex items-center gap-2.5 text-[1.35rem] font-medium"><Users size={19} className="text-[var(--accent)]" /> {c('yourGroup')}</h2>
          {groups.length > 0 ? (
            <ul className="mt-4 list-none space-y-2 p-0">
              {groups.map((g) => (
                <li key={g.id} className="well flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <span>
                    <span className="font-medium">{g.name}</span>
                    {g.facilitator_name && <span className="sans block text-[.84rem] text-[var(--ink-soft)]">{c('with')} {g.facilitator_name}</span>}
                  </span>
                  <form action={leaveCohortAction.bind(null, g.id)}>
                    <button className="btn btn-ghost btn-sm">{c('leave')}</button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[.98rem] text-[var(--ink-soft)]">{c('enterCode')}</p>
          )}
          <JoinCohortForm lang={lang} />
          <p className="sans mt-4 flex gap-2 text-[.8rem] leading-relaxed text-[var(--faint)]"><ShieldCheck size={14} className="mt-0.5 shrink-0" /> {c('facSees')}</p>
        </section>
      </div>

      <section className={`${card} mt-6`} aria-labelledby="notes">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="notes" className="flex scroll-mt-28 items-center gap-2.5 text-[1.35rem] font-medium"><NotebookPen size={19} className="text-[var(--accent)]" /> {c('notesTitle')}</h2>
          <Link href="/study/notebook" className="btn btn-ghost btn-sm">{c('openStudy')} <ArrowRight size={14} /></Link>
        </div>
        {notes.length === 0 ? (
          <p className="mt-2 text-[var(--ink-soft)]">{c('notesEmpty')}</p>
        ) : (
          <ul className="mt-4 grid list-none gap-3 p-0 md:grid-cols-2">
            {notes.map((n) => {
              const d = describe(n.item_key, lang);
              return (
                <li key={n.item_key}>
                  <Link href={d.href} className="well lift block h-full p-4 text-[var(--ink)] hover:!bg-[var(--glass-hover)]">
                    <span className="block font-medium leading-snug">{d.title}</span>
                    <span className="mt-1.5 line-clamp-3 block whitespace-pre-line text-[.93rem] text-[var(--ink-soft)]">{n.body}</span>
                    <span className="sans mt-3 block text-[.75rem] text-[var(--faint)]">
                      {new Date(n.updated_at).toLocaleDateString({ en: 'en-US', es: 'es-MX', pt: 'pt-BR' }[lang], { dateStyle: 'medium' })}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {(googleEnabled() || methods.googleEmail) && (
        <section className={`${card} mt-6`} aria-labelledby="signin-methods">
          <h2 id="signin-methods" className="flex items-center gap-2.5 text-[1.35rem] font-medium"><KeyRound size={19} className="text-[var(--accent)]" /> {c('howSignIn')}</h2>
          <ul className="sans mt-5 grid list-none gap-3 p-0 md:grid-cols-2">
            <li className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--rule)] px-4 py-3.5">
              <span className="min-w-0">
                <span className="block text-[.95rem] font-medium">{c('withEmail')}</span>
                <span className="block truncate text-[.85rem] text-[var(--ink-soft)]">{methods.hasPassword ? user.email : c('noPassword')}</span>
              </span>
              {!methods.hasPassword && <Link href="/forgot" className="btn btn-ghost btn-sm">{c('setPassword')}</Link>}
            </li>
            <li className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--rule)] px-4 py-3.5">
              <span className="min-w-0 flex-1">
                <span className="block text-[.95rem] font-medium">Google</span>
                <span className={`block text-[.85rem] text-[var(--ink-soft)] ${methods.googleEmail ? 'truncate' : 'text-pretty'}`}>
                  {methods.googleEmail ? <><span className="text-[var(--ok)]">{c('googleOn')}</span> · {methods.googleEmail}</> : c('googleOff')}
                </span>
              </span>
              {methods.googleEmail ? (
                methods.hasPassword ? (
                  <form action={unlinkGoogleAction}><button className="btn btn-ghost btn-sm">{c('disconnect')}</button></form>
                ) : (
                  <span className="w-full text-[.8rem] text-[var(--faint)]">{c('keepOne')}</span>
                )
              ) : (
                googleEnabled() && <span className="w-full sm:w-auto"><GoogleButton lang={lang} connect /></span>
              )}
            </li>
          </ul>
        </section>
      )}

      <section className="mt-6 flex flex-wrap items-center gap-3">
        {canFacilitate(user) && <Link href="/facilitate" className="btn btn-ghost"><LayoutDashboard size={15} /> {t('desk', lang)}</Link>}
        <form action={signOut}><button className="btn btn-ghost"><LogOut size={15} /> {t('signOut', lang)}</button></form>
        <details className="sans ml-auto text-[.88rem]">
          <summary className="cursor-pointer list-none rounded-full px-3 py-2 text-[var(--faint)] hover:text-[var(--danger)]">{c('deleteMine')}</summary>
          <form action={deleteAccount} className="glass mt-3 max-w-sm p-5">
            <p className="mb-4 text-[var(--ink-soft)]">{c('deleteWarn')}</p>
            <button className="btn !bg-none !bg-[var(--danger)] !text-white"><Trash2 size={15} /> {c('deleteAll')}</button>
          </form>
        </details>
      </section>
    </div>
  );
}
