import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  CircleHelp,
  Download,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageCircle,
  NotebookPen,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sprout,
  Trash2,
  Users,
} from 'lucide-react';
import { requireUser } from '@/lib/session';
import { getDb } from '@/lib/db';
import { canFacilitate } from '@/lib/auth';
import { getLang } from '@/lib/lang';
import { OFFER_HREF } from '@/lib/routes';
import { pick, t, type Lang } from '@/lib/i18n';
import { getQuestions, getSessions, UNITS } from '@/lib/content';
import { getLessons, STUDY_PARTS, type StudyPart } from '@/lib/study';
import { getPractices } from '@/lib/practices';
import { completedKeys } from '@/lib/learner';
import { lastVisits, pickUp } from '@/lib/last-visited';
import { openCourses } from '@/lib/course-access';
import { openLessonNumbers } from '@/lib/study-tracks';
import { GROUP_COURSES, isStudyCourse } from '@/lib/group-course';
import { stageOf } from '@/lib/repo';
import { courseKey } from '@/lib/courses';
import { cohortsForMember } from '@/lib/cohorts';
import { forumDoors } from '@/lib/forum';
import { ForumDoors } from '@/components/forum/parts';
import { currentIn, homeProgress, pathStates } from '@/lib/learner-home';
import { loadWritings } from '@/lib/you-server';
import { pgDate } from '@/lib/you';
import { signOut } from '@/app/actions';
import { Initials } from '@/components/account-menu';
import { LangSwitch } from '@/components/lang-switch';
import { ThemeChoice } from '@/components/settings-menu';
import { StagePicker } from '@/components/stage-picker';
import { TrackCard, type TrackPart } from '@/components/you/track-card';
import { NotebookPanel } from '@/components/you/notebook-panel';
import { lhref } from '@/lib/lang-url';

const Y = {
  title: { en: 'You', es: 'Tú', pt: 'Você' },
  kicker: { en: 'Your space', es: 'Tu espacio', pt: 'Seu espaço' },
  since: { en: 'Here since {date}', es: 'Aquí desde {date}', pt: 'Aqui desde {date}' },
  onlyYou: {
    en: 'This page is private to you: no facilitator or group sees it. Nothing here is public, and nothing is compared with anyone.',
    es: 'Esta página es privada: ningún facilitador ni grupo la ve. Nada aquí es público, y nada se compara con nadie.',
    pt: 'Esta página é privada: nenhum facilitador ou grupo a vê. Nada aqui é público, e nada é comparado com ninguém.',
  },
  settings: { en: 'Settings', es: 'Ajustes', pt: 'Ajustes' },
  progressKicker: { en: 'How far you’ve come', es: 'Cuánto has avanzado', pt: 'Quanto você avançou' },
  progressTitle: { en: 'Your two paths', es: 'Tus dos caminos', pt: 'Seus dois caminhos' },
  progressNote: {
    en: 'Sessions and lessons you’ve marked done. Nothing about faith is ever counted.',
    es: 'Sesiones y lecciones que marcaste como hechas. Nunca se cuenta nada sobre la fe.',
    pt: 'Sessões e lições que você marcou como feitas. Nada sobre a fé é contado.',
  },
  courseName: { en: 'Come and See', es: 'Ven y ve', pt: 'Vem e vê' },
  studyName: { en: 'On Its Own Terms', es: 'En sus propios términos', pt: 'Nos termos dela' },
  of: { en: 'of', es: 'de', pt: 'de' },
  sessionsDone: { en: 'sessions done', es: 'sesiones hechas', pt: 'sessões feitas' },
  lessonsDone: { en: 'lessons done', es: 'lecciones hechas', pt: 'lições feitas' },
  pickUp: { en: 'Pick up at', es: 'Sigue en', pt: 'Continue em' },
  upNext: { en: 'Up next', es: 'Lo que sigue', pt: 'A seguir' },
  begin: { en: 'Start here', es: 'Empieza aquí', pt: 'Comece aqui' },
  finishedCourse: { en: 'Finished. Look back on the course', es: 'Terminado. Mira atrás en el curso', pt: 'Concluído. Olhe para trás no curso' },
  finishedStudy: { en: 'Finished. Look back on your study', es: 'Terminado. Mira atrás en tu estudio', pt: 'Concluído. Olhe para trás no seu estudo' },
  lesson: { en: 'Lesson', es: 'Lección', pt: 'Lição' },
  sessionsWalked: { en: 'sessions walked', es: 'sesiones recorridas', pt: 'sessões percorridas' },
  lessonsRead: { en: 'lessons worked through', es: 'lecciones trabajadas', pt: 'lições trabalhadas' },
  notesWritten: { en: 'notes and answers written', es: 'notas y respuestas escritas', pt: 'notas e respostas escritas' },
  practicesTried: { en: 'practices tried', es: 'prácticas probadas', pt: 'práticas experimentadas' },
  nbKicker: { en: 'Your notebook', es: 'Tu cuaderno', pt: 'Seu caderno' },
  nbTitle: { en: 'What you’ve written', es: 'Lo que has escrito', pt: 'O que você escreveu' },
  nbPrivate: { en: 'Private. Facilitators and groups never see it.', es: 'Privado. Ni facilitadores ni grupos lo ven.', pt: 'Privado. Nem facilitadores nem grupos veem.' },
  nbOpen: { en: 'Open the full notebook', es: 'Abre el cuaderno completo', pt: 'Abra o caderno completo' },
  nbExport: { en: 'Download as Markdown', es: 'Descargar en Markdown', pt: 'Baixar em Markdown' },
  nbEmpty: {
    en: 'Nothing here yet. Notes you write under any session, question or article, and your study of a passage, will collect here.',
    es: 'Nada todavía. Las notas que escribas debajo de cualquier sesión, pregunta o artículo, y tu estudio de un pasaje, se juntarán aquí.',
    pt: 'Nada ainda. As notas que você escrever sob qualquer sessão, pergunta ou artigo, e seu estudo de uma passagem, vão se juntar aqui.',
  },
  nbStart: { en: 'Begin Session 1', es: 'Empieza la sesión 1', pt: 'Comece a sessão 1' },
  search: { en: 'Search your notes', es: 'Busca en tus notas', pt: 'Pesquise suas notas' },
  placeholder: { en: 'Search your notes', es: 'Busca en tus notas', pt: 'Pesquise suas notas' },
  all: { en: 'All', es: 'Todo', pt: 'Tudo' },
  pages: { en: 'On pages', es: 'En páginas', pt: 'Em páginas' },
  study: { en: 'Study', es: 'Estudio', pt: 'Estudo' },
  clear: { en: 'Clear the search', es: 'Borrar la búsqueda', pt: 'Limpar a pesquisa' },
  showAll: { en: 'Show all {n}', es: 'Mostrar las {n}', pt: 'Mostrar todas as {n}' },
  showFewer: { en: 'Show fewer', es: 'Mostrar menos', pt: 'Mostrar menos' },
  count: { en: '{n} of {t} shown', es: '{n} de {t} a la vista', pt: '{n} de {t} exibidas' },
  noMatch: { en: 'Nothing you’ve written matches that.', es: 'Nada de lo que escribiste coincide con eso.', pt: 'Nada do que você escreveu corresponde a isso.' },
  kindPage: { en: 'Note on a page', es: 'Nota en una página', pt: 'Nota em uma página' },
  kindStudy: { en: 'Study answer', es: 'Respuesta de estudio', pt: 'Resposta de estudo' },
  hqKicker: { en: 'Hard Questions', es: 'Preguntas difíciles', pt: 'Perguntas difíceis' },
  hqTitle: { en: 'Questions you’ve worked through', es: 'Preguntas que has trabajado', pt: 'Perguntas que você trabalhou' },
  hqEmpty: {
    en: 'Mark a Hard Question done when you’ve read it, and it will be kept here to come back to.',
    es: 'Marca una pregunta difícil como hecha cuando la leas, y se guardará aquí para volver a ella.',
    pt: 'Marque uma pergunta difícil como feita quando a ler, e ela ficará guardada aqui para você voltar.',
  },
  hqBrowse: { en: 'Browse the questions', es: 'Ver las preguntas', pt: 'Ver as perguntas' },
  practiceKicker: { en: 'Practices', es: 'Prácticas', pt: 'Práticas' },
  practiceTitle: { en: 'What you’ve tried', es: 'Lo que has probado', pt: 'O que você experimentou' },
  practiceEmpty: {
    en: 'Small private experiments, ten minutes to an evening. Ones you log will show here, with no tally of days.',
    es: 'Pequeños experimentos privados, de diez minutos a una tarde. Los que registres aparecerán aquí, sin contar días.',
    pt: 'Pequenos experimentos particulares, de dez minutos a uma noite. Os que você registrar aparecem aqui, sem contar dias.',
  },
  practiceBrowse: { en: 'See the practices', es: 'Ver las prácticas', pt: 'Ver as práticas' },
  lastTried: { en: 'last on {date}', es: 'la última vez el {date}', pt: 'a última vez em {date}' },
  group: { en: 'Your group', es: 'Tu grupo', pt: 'Seu grupo' },
  with: { en: 'with', es: 'con', pt: 'com' },
  groupSees: {
    en: 'Your facilitator sees which sessions you’ve marked done. Never your notes, and never the private question.',
    es: 'Tu facilitador ve qué sesiones marcaste como hechas. Nunca tus notas, y nunca la pregunta privada.',
    pt: 'Seu facilitador vê quais sessões você marcou como feitas. Nunca suas notas, e nunca a pergunta privada.',
  },
  groupSeesStudy: {
    en: 'Your group is working through {course}. Your facilitator sees which lessons you’ve marked done. Never your notes, your notebook or the private question.',
    es: 'Tu grupo está haciendo {course}. Tu facilitador ve qué lecciones marcaste como hechas. Nunca tus notas, tu cuaderno ni la pregunta privada.',
    pt: 'Seu grupo está fazendo {course}. Seu facilitador vê quais lições você marcou como feitas. Nunca suas notas, seu caderno nem a pergunta privada.',
  },
  groupNone: { en: 'Doing this with a group? Join with the code your facilitator gave you.', es: '¿Lo haces con un grupo? Únete con el código que te dio tu facilitador.', pt: 'Está fazendo isso com um grupo? Entre com o código que seu facilitador deu.' },
  groupManage: { en: 'Manage', es: 'Administrar', pt: 'Gerenciar' },
  groupJoin: { en: 'Join a group', es: 'Unirme a un grupo', pt: 'Entrar num grupo' },
  stageKicker: { en: 'A private question', es: 'Una pregunta privada', pt: 'Uma pergunta particular' },
  stageTitle: { en: 'Where are you with following Jesus?', es: '¿Dónde estás en cuanto a seguir a Jesús?', pt: 'Onde você está em relação a seguir Jesus?' },
  stageBody: {
    en: 'Optional, and private to you: no facilitator or group sees it. It isn’t counted, sent or shown to anyone, and you can change it or clear it any time.',
    es: 'Opcional, y privado: ningún facilitador ni grupo lo ve. No se cuenta, no se envía y no se le muestra a nadie, y puedes cambiarlo o borrarlo cuando quieras.',
    pt: 'Opcional, e privado: nenhum facilitador ou grupo vê. Não é contado, enviado nem mostrado a ninguém, e você pode mudar ou apagar quando quiser.',
  },
  stageOpen: { en: 'Open it', es: 'Abrirla', pt: 'Abrir' },
  stageAnswered: { en: 'You’ve answered it', es: 'Ya la respondiste', pt: 'Você já respondeu' },
  stageNot: { en: 'Not answered', es: 'Sin responder', pt: 'Sem resposta' },
  setKicker: { en: 'Settings and privacy', es: 'Ajustes y privacidad', pt: 'Ajustes e privacidade' },
  setTitle: { en: 'Your account, your data', es: 'Tu cuenta, tus datos', pt: 'Sua conta, seus dados' },
  look: { en: 'Language and theme', es: 'Idioma y tema', pt: 'Idioma e tema' },
  lookHint: { en: 'The language is saved to your account. The theme stays on this device.', es: 'El idioma se guarda en tu cuenta. El tema se queda en este dispositivo.', pt: 'O idioma fica salvo na sua conta. O tema fica neste dispositivo.' },
  account: { en: 'Name and sign-in', es: 'Nombre y acceso', pt: 'Nome e acesso' },
  accountHint: { en: 'Your name, password and Google', es: 'Tu nombre, contraseña y Google', pt: 'Seu nome, senha e Google' },
  exportRow: { en: 'Download my notes', es: 'Descargar mis notas', pt: 'Baixar minhas notas' },
  exportHint: { en: 'Everything you’ve written, as one Markdown file', es: 'Todo lo que escribiste, en un archivo Markdown', pt: 'Tudo o que você escreveu, num arquivo Markdown' },
  deleteRow: { en: 'Delete my account', es: 'Borrar mi cuenta', pt: 'Excluir minha conta' },
  deleteHint: { en: 'Everything goes, for good. You’ll be asked to confirm.', es: 'Todo se borra, para siempre. Se te pedirá confirmar.', pt: 'Tudo é apagado, para sempre. Vamos pedir confirmação.' },
  deskHint: { en: 'Your groups, requests to talk, and the guides', es: 'Tus grupos, las solicitudes para hablar y las guías', pt: 'Seus grupos, os pedidos de conversa e os guias' },
  talkHint: { en: 'A real person, when you want one', es: 'Una persona real, cuando la quieras', pt: 'Uma pessoa real, quando você quiser' },
  privacyTitle: { en: 'What we keep, and who sees it', es: 'Qué guardamos y quién lo ve', pt: 'O que guardamos e quem vê' },
  p1: {
    en: 'Counted: the sessions, lessons and practices you mark done. That’s all.',
    es: 'Se cuenta: las sesiones, lecciones y prácticas que marcas como hechas. Nada más.',
    pt: 'É contado: as sessões, lições e práticas que você marca como feitas. Só isso.',
  },
  p2: {
    en: 'Never counted: anything about faith, including your answer to the private question.',
    es: 'Nunca se cuenta: nada sobre la fe, ni tu respuesta a la pregunta privada.',
    pt: 'Nunca é contado: nada sobre a fé, nem sua resposta à pergunta particular.',
  },
  p3: {
    en: 'Never shown to anyone: your notes and your notebook. There’s no public profile, and you’re never compared with anyone.',
    es: 'Nunca se le muestran a nadie: tus notas y tu cuaderno. No hay perfil público, y nunca se te compara con nadie.',
    pt: 'Nunca mostrados a ninguém: suas notas e seu caderno. Não há perfil público, e você nunca é comparado com ninguém.',
  },
  privacyLink: { en: 'The full privacy page', es: 'La página de privacidad completa', pt: 'A página de privacidade completa' },
  signOutTitle: { en: 'Done for now?', es: '¿Terminaste por ahora?', pt: 'Terminou por agora?' },
  signOutHint: {
    en: 'Sign out on a shared computer. Your drafts on this device are cleared too.',
    es: 'Sal si usas una computadora compartida. También se borran tus borradores en este dispositivo.',
    pt: 'Saia se estiver num computador compartilhado. Seus rascunhos neste dispositivo também são apagados.',
  },
} satisfies Record<string, Record<Lang, string>>;

const LOCALE = { en: 'en-US', es: 'es-MX', pt: 'pt-BR' } as const;
const shortDate = (iso: string, lang: Lang) => pgDate(iso).toLocaleDateString(LOCALE[lang], { month: 'short', day: 'numeric', timeZone: 'UTC' });

export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(Y.title, await getLang()), robots: { index: false } };
}

export default async function YouPage() {
  const user = await requireUser('/you');
  const lang = await getLang();
  const c = (k: keyof typeof Y) => pick(Y[k], lang);
  const db = await getDb();
  const [done, visits, writings, groups, stage, joined, practiceRows, doors] = await Promise.all([
    completedKeys(user.id),
    lastVisits(db, user.id),
    loadWritings(db, user.id, lang),
    cohortsForMember(db, user.id),
    stageOf(db, user.id),
    db.query<{ created_at: string }>('SELECT created_at::text FROM users WHERE id = $1', [user.id]),
    db.query<{ item_key: string; last: string }>(
      `SELECT item_key, max(day)::text AS last FROM practice_log WHERE user_id = $1 AND item_key LIKE 'practice:%' GROUP BY item_key ORDER BY max(day) DESC`,
      [user.id],
    ),
    forumDoors(db, user),
  ]);

  const sessions = getSessions(lang);
  const allLessons = getLessons(lang);
  // The study card is On Its Own Terms; the six kinds-of-writing courses have their own pages.
  const lessons = allLessons.filter((l) => l.track === 'basics');
  const rings = homeProgress(done, { course: sessions.length, study: lessons.map((l) => l.n) });
  const target = pickUp(visits.lesson, done, { course: sessions.length, study: openLessonNumbers(allLessons, await openCourses(db, user, done, allLessons)) });
  const courseStates = pathStates(sessions.map((s) => s.n), done, currentIn(target, 'course'), 'course');
  const studyStates = pathStates(lessons.map((l) => l.n), done, currentIn(target, 'study'), 'study');

  const courseParts: TrackPart[] = (Object.keys(UNITS) as (keyof typeof UNITS)[]).map((u) => ({
    id: u,
    title: pick(UNITS[u], lang),
    items: sessions.filter((s) => s.unit === u).map((s) => ({ n: s.n, state: courseStates[s.n] })),
  }));
  const studyParts: TrackPart[] = (Object.keys(STUDY_PARTS) as StudyPart[])
    .map((p) => ({ id: p, title: pick(STUDY_PARTS[p], lang), items: lessons.filter((l) => l.part === p).map((l) => ({ n: l.n, state: studyStates[l.n] })) }))
    .filter((p) => p.items.length);

  const hereCourse = sessions.find((s) => courseStates[s.n] === 'here');
  const hereStudy = lessons.find((l) => studyStates[l.n] === 'here');
  const kickerFor = (track: 'course' | 'study', n: number) =>
    target.mode === 'resume' && target.track === track && target.n === n ? c('pickUp') : done.size === 0 || (track === 'study' && n === 1) ? c('begin') : c('upNext');

  // Hard Questions they've marked done, in the site's order.
  const questions = getQuestions(lang).filter((q) => done.has(`question:${q.slug}`));
  const practices = getPractices(lang);
  const tried = practiceRows
    .map((r) => ({ p: practices.find((x) => `practice:${x.slug}` === r.item_key), last: r.last }))
    .filter((x): x is { p: (typeof practices)[number]; last: string } => !!x.p);

  const group = groups.find((g) => !g.archived) ?? groups[0] ?? null;
  const showStage = stage !== null || done.has(courseKey('course', 1));
  const since = joined[0]?.created_at ? pgDate(joined[0].created_at).toLocaleDateString(LOCALE[lang], { month: 'long', year: 'numeric', timeZone: 'UTC' }) : null;
  const facilitator = canFacilitate(user);
  const themeLabels = { settings: t('settings', lang), theme: t('theme', lang), language: t('language', lang), light: t('themeLight', lang), dark: t('themeDark', lang), system: t('themeSystem', lang) };

  const stats = [
    { n: rings.course.done, label: c('sessionsWalked') },
    { n: rings.study.done, label: c('lessonsRead') },
    { n: writings.length, label: c('notesWritten') },
    { n: tried.length, label: c('practicesTried') },
  ];

  const settingRow = (href: string, icon: React.ReactNode, title: string, hint: string, opts: { download?: boolean; danger?: boolean } = {}) => {
    const inner = (
      <>
        <span aria-hidden="true" className={`grid h-9 w-9 shrink-0 place-items-center rounded-control ${opts.danger ? 'bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] text-[var(--danger)]' : 'bg-[var(--accent-soft)] text-[var(--accent)]'}`}>{icon}</span>
        <span className="min-w-0 flex-1">
          <span className={`block text-ui font-medium leading-snug ${opts.danger ? 'text-[var(--danger)]' : 'group-hover:text-[var(--accent-ink)]'}`}>{title}</span>
          <span className="sans block text-small leading-snug text-[var(--ink-soft)]">{hint}</span>
        </span>
        {opts.download ? <Download size={16} aria-hidden="true" className="shrink-0 text-[var(--faint)]" /> : <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-[var(--faint)] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />}
      </>
    );
    const cls = 'you-row group flex min-h-14 items-center gap-3.5 rounded-control px-3 py-3 text-[var(--ink)]';
    return (
      <li key={href}>
        {opts.download ? (
          // A plain link: a file download, not a page, so no client-side navigation.
          <a href={lhref(lang, href)} download className={cls} data-export-notes="">{inner}</a>
        ) : (
          <Link href={lhref(lang, href)} className={cls}>{inner}</Link>
        )}
      </li>
    );
  };

  return (
    <div className="shell pb-12 pt-8 sm:pt-12">
      {/* 1. Who this space belongs to. */}
      <header className="you-hero paper rise relative overflow-hidden !rounded-surface p-6 sm:p-9">
        <div className="relative grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div className="flex min-w-0 items-center gap-4 sm:gap-5">
            <span className="you-avatar shrink-0 rounded-full"><Initials name={user.name} size="lg" /></span>
            <div className="min-w-0">
              <p className="kicker kicker-accent">{c('kicker')}</p>
              <h1 className="mt-1.5 truncate text-heading font-medium leading-[1.08] tracking-[-.02em] sm:text-[2.6rem]">{user.name}</h1>
              {since && <p className="sans mt-1 text-small text-[var(--ink-soft)]">{c('since').replace('{date}', since)}</p>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href={lhref(lang, '/study/notebook')} className="btn btn-ghost btn-sm"><NotebookPen size={15} aria-hidden="true" /> {t('notebook', lang)}</Link>
            <Link href={lhref(lang, '/account')} className="btn btn-ghost btn-sm"><Settings size={15} aria-hidden="true" /> {c('settings')}</Link>
          </div>
        </div>
        <p className="sans relative mt-6 flex items-start gap-2 border-t border-[var(--rule)] pt-4 text-small leading-relaxed text-[var(--ink-soft)]">
          <EyeOff size={15} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden="true" /> {c('onlyYou')}
        </p>
      </header>

      {/* 2. Both paths, then the plain counts. */}
      <section className="mt-12" aria-labelledby="you-progress-h">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="kicker">{c('progressKicker')}</p>
            <h2 id="you-progress-h" className="mt-1.5 text-title font-medium leading-tight">{c('progressTitle')}</h2>
          </div>
          <p className="sans m-0 max-w-[46ch] text-micro leading-relaxed text-[var(--faint)]">{c('progressNote')}</p>
        </div>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <TrackCard
            lang={lang}
            id="you-course"
            name={c('courseName')}
            href={lhref(lang, '/course')}
            ring={rings.course}
            unit={c('sessionsDone')}
            of={c('of')}
            tone="accent"
            parts={courseParts}
            next={hereCourse ? { href: `/course/${hereCourse.n}`, kicker: `${kickerFor('course', hereCourse.n)} · ${t('session', lang)} ${hereCourse.n}`, title: hereCourse.title } : null}
            finished={rings.course.done === rings.course.total ? { href: '/course/complete', label: c('finishedCourse') } : null}
          />
          <TrackCard
            lang={lang}
            id="you-study"
            name={c('studyName')}
            href={lhref(lang, '/study')}
            ring={rings.study}
            unit={c('lessonsDone')}
            of={c('of')}
            tone="ok"
            parts={studyParts}
            next={hereStudy ? { href: `/study/${hereStudy.n}`, kicker: `${kickerFor('study', hereStudy.n)} · ${c('lesson')} ${hereStudy.n}`, title: hereStudy.title } : null}
            finished={rings.study.done === rings.study.total ? { href: '/study/complete', label: c('finishedStudy') } : null}
          />
        </div>
        <ul className="sans m-0 mt-5 grid list-none grid-cols-2 gap-px overflow-hidden rounded-control border border-[var(--rule)] bg-[var(--rule)] p-0 md:grid-cols-4" data-you-stats="">
          {stats.map((s) => (
            <li key={s.label} className="flex flex-col gap-1 bg-[var(--paper)] px-4 py-4 sm:px-5">
              <span className="you-figure">{s.n}</span>
              <span className="text-small leading-snug text-[var(--ink-soft)]">{s.label}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* 3. The notebook: recent writing, searchable, downloadable. */}
      <section id="notebook" className="mt-14 scroll-mt-28" aria-labelledby="you-nb-h">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="kicker flex items-center gap-2"><NotebookPen size={14} aria-hidden="true" /> {c('nbKicker')}</p>
            <h2 id="you-nb-h" className="mt-1.5 text-title font-medium leading-tight">{c('nbTitle')}</h2>
          </div>
          <p className="sans m-0 inline-flex items-center gap-1.5 text-micro text-[var(--faint)]"><Lock size={12} aria-hidden="true" /> {c('nbPrivate')}</p>
        </div>
        <div className="paper mt-4 p-5 sm:p-6">
          {writings.length ? (
            <NotebookPanel
              items={writings.slice(0, 200).map((w) => ({ key: w.key, kind: w.kind, context: w.context, href: w.href, body: w.body.length > 600 ? `${w.body.slice(0, 600)}…` : w.body, date: shortDate(w.at, lang) }))}
              labels={{
                search: c('search'),
                placeholder: c('placeholder'),
                all: c('all'),
                pages: c('pages'),
                study: c('study'),
                clear: c('clear'),
                showAll: c('showAll'),
                showFewer: c('showFewer'),
                count: c('count'),
                noMatch: c('noMatch'),
                kindPage: c('kindPage'),
                kindStudy: c('kindStudy'),
              }}
            />
          ) : (
            <p className="m-0 max-w-[56ch] text-ui italic leading-relaxed text-[var(--ink-soft)]">{c('nbEmpty')}</p>
          )}
          <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[var(--rule)] pt-5">
            <Link href={lhref(lang, '/study/notebook')} className="btn btn-ghost btn-sm">{c('nbOpen')} <ArrowRight size={14} aria-hidden="true" /></Link>
            {writings.length > 0 ? (
              <a href={lhref(lang, '/api/notebook/export')} download className="btn btn-ghost btn-sm" data-export-notes=""><Download size={14} aria-hidden="true" /> {c('nbExport')}</a>
            ) : (
              done.size === 0 && <Link href={lhref(lang, '/course/1')} className="btn btn-sm">{c('nbStart')} <ArrowRight size={14} aria-hidden="true" /></Link>
            )}
          </div>
        </div>
      </section>

      {/* 4. Questions worked through, practices tried, the group. */}
      <div className="mt-14 grid gap-5 lg:grid-cols-3">
        <section className="paper flex flex-col p-5 sm:p-6" aria-labelledby="you-hq-h">
          <p className="kicker flex items-center gap-2"><CircleHelp size={14} aria-hidden="true" /> {c('hqKicker')}</p>
          <h2 id="you-hq-h" className="mt-1.5 text-title font-medium leading-tight">{c('hqTitle')}</h2>
          {questions.length ? (
            <ul className="m-0 mt-3 list-none p-0">
              {questions.slice(0, 6).map((q) => (
                <li key={q.slug} className="border-b border-[var(--rule)] last:border-0">
                  <Link href={lhref(lang, `/questions/${q.slug}`)} className="group flex min-h-11 items-center gap-3 py-2 text-[var(--ink)]">
                    <span className="min-w-0 flex-1 text-ui leading-snug group-hover:text-[var(--accent-ink)]">{q.title}</span>
                    <ArrowRight size={14} aria-hidden="true" className="shrink-0 text-[var(--faint)]" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sans mt-3 text-small leading-relaxed text-[var(--ink-soft)]">{c('hqEmpty')}</p>
          )}
          <Link href={lhref(lang, '/questions')} className="hit sans mt-auto inline-flex items-center gap-1.5 pt-4 text-small font-medium">{c('hqBrowse')} <ArrowRight size={14} aria-hidden="true" /></Link>
        </section>

        <section className="paper flex flex-col p-5 sm:p-6" aria-labelledby="you-pr-h">
          <p className="kicker flex items-center gap-2"><Sprout size={14} aria-hidden="true" /> {c('practiceKicker')}</p>
          <h2 id="you-pr-h" className="mt-1.5 text-title font-medium leading-tight">{c('practiceTitle')}</h2>
          {tried.length ? (
            <ul className="m-0 mt-3 list-none p-0">
              {tried.slice(0, 6).map(({ p, last }) => (
                <li key={p.slug} className="border-b border-[var(--rule)] last:border-0">
                  <Link href={lhref(lang, `/practices/${p.slug}`)} className="group flex min-h-11 items-center gap-3 py-2 text-[var(--ink)]">
                    <span className="min-w-0 flex-1">
                      <span className="block text-ui leading-snug group-hover:text-[var(--accent-ink)]">{p.title}</span>
                      <span className="sans block text-micro text-[var(--faint)]">{c('lastTried').replace('{date}', shortDate(last, lang))}</span>
                    </span>
                    <ArrowRight size={14} aria-hidden="true" className="shrink-0 text-[var(--faint)]" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sans mt-3 text-small leading-relaxed text-[var(--ink-soft)]">{c('practiceEmpty')}</p>
          )}
          <Link href={lhref(lang, '/practices')} className="hit sans mt-auto inline-flex items-center gap-1.5 pt-4 text-small font-medium">{c('practiceBrowse')} <ArrowRight size={14} aria-hidden="true" /></Link>
        </section>

        <section className="paper flex flex-col p-5 sm:p-6" aria-labelledby="you-group-h">
          <p className="kicker flex items-center gap-2"><Users size={14} aria-hidden="true" /> {c('group')}</p>
          {group ? (
            <>
              <h2 id="you-group-h" className="mt-1.5 text-title font-medium leading-tight">{group.name}</h2>
              {group.facilitator_name && <p className="sans mt-1 text-small text-[var(--ink-soft)]">{c('with')} {group.facilitator_name}</p>}
              <p className="sans mt-3 flex gap-2 text-micro leading-relaxed text-[var(--ink-soft)]"><ShieldCheck size={14} className="mt-0.5 shrink-0 text-[var(--ok)]" aria-hidden="true" /> {c(isStudyCourse(group.course) ? 'groupSeesStudy' : 'groupSees').replace('{course}', pick(GROUP_COURSES[group.course].name, lang))}</p>
              <ForumDoors doors={doors} lang={lang} named={doors.length > 1 || doors[0]?.id !== group.id} />
              <Link href={lhref(lang, '/account#group')} className="hit sans mt-auto inline-flex items-center gap-1.5 pt-4 text-small font-medium">{c('groupManage')} <ArrowRight size={14} aria-hidden="true" /></Link>
            </>
          ) : (
            <>
              <h2 id="you-group-h" className="sr-only">{c('group')}</h2>
              <p className="sans mt-3 text-small leading-relaxed text-[var(--ink-soft)]">{c('groupNone')}</p>
              <ForumDoors doors={doors} lang={lang} named />
              <Link href={lhref(lang, '/account#group')} className="hit sans mt-auto inline-flex items-center gap-1.5 pt-4 text-small font-medium">{c('groupJoin')} <ArrowRight size={14} aria-hidden="true" /></Link>
            </>
          )}
        </section>
      </div>

      {/* 5. The private question: folded, quiet, never counted. */}
      {showStage && (
        <section id="stage" className="mt-14 scroll-mt-28" aria-labelledby="you-stage-h">
          <details className="you-private well group" data-stage-card="">
            <summary className="flex cursor-pointer list-none items-center gap-4 rounded-surface p-5 sm:p-6 [&::-webkit-details-marker]:hidden">
              <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[var(--rule-strong)] text-[var(--ink-soft)]"><Lock size={16} /></span>
              <span className="min-w-0 flex-1">
                <span className="kicker block">{c('stageKicker')}</span>
                <span id="you-stage-h" className="mt-1 block text-body font-medium leading-snug">{c('stageTitle')}</span>
              </span>
              <span className="sans hidden shrink-0 text-small text-[var(--ink-soft)] sm:inline">{stage ? c('stageAnswered') : c('stageNot')}</span>
              <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-[var(--faint)] transition-transform group-open:rotate-90 motion-reduce:transition-none" />
            </summary>
            <div className="px-5 pb-6 sm:px-6">
              <p className="sans max-w-[62ch] text-small leading-relaxed text-[var(--ink-soft)]">
                {c('stageBody')} <Link href={lhref(lang, OFFER_HREF)}>{pick({ en: 'What it means, in plain words', es: 'Qué significa, en palabras sencillas', pt: 'O que significa, em palavras simples' }, lang)}</Link> · <Link href={lhref(lang, '/talk')}>{t('navTalk', lang)}</Link>
              </p>
              <StagePicker initial={stage} lang={lang} />
            </div>
          </details>
        </section>
      )}

      {/* 6. Settings and privacy, then sign out. */}
      <section id="settings" className="mt-14 scroll-mt-28" aria-labelledby="you-set-h">
        <p className="kicker">{c('setKicker')}</p>
        <h2 id="you-set-h" className="mt-1.5 text-title font-medium leading-tight">{c('setTitle')}</h2>
        <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div className="paper p-3 sm:p-4">
            <div className="px-3 pb-4 pt-2">
              <p className="flex items-center gap-2 text-ui font-medium"><SlidersHorizontal size={16} className="text-[var(--accent)]" aria-hidden="true" /> {c('look')}</p>
              <p className="sans mt-1 text-small text-[var(--ink-soft)]">{c('lookHint')}</p>
              <div className="mt-4 flex flex-wrap gap-x-8 gap-y-4">
                <div>
                  <p className="kicker mb-2">{t('language', lang)}</p>
                  <LangSwitch lang={lang} />
                </div>
                <div>
                  <p className="kicker mb-2">{t('theme', lang)}</p>
                  <ThemeChoice labels={themeLabels} />
                </div>
              </div>
            </div>
            <ul className="m-0 list-none space-y-0.5 border-t border-[var(--rule)] p-0 pt-2">
              {settingRow('/account', <KeyRound size={17} />, c('account'), c('accountHint'))}
              {writings.length > 0 && settingRow('/api/notebook/export', <Download size={17} />, c('exportRow'), c('exportHint'), { download: true })}
              {facilitator && settingRow('/facilitate', <LayoutDashboard size={17} />, t('desk', lang), c('deskHint'))}
              {settingRow('/talk', <MessageCircle size={17} />, t('navTalk', lang), c('talkHint'))}
              {settingRow('/account?delete=open#delete', <Trash2 size={17} />, c('deleteRow'), c('deleteHint'), { danger: true })}
            </ul>
          </div>

          <div className="flex flex-col gap-5">
            <div className="well p-5 sm:p-6">
              <p className="flex items-center gap-2 text-ui font-medium"><ShieldCheck size={16} className="text-[var(--ok)]" aria-hidden="true" /> {c('privacyTitle')}</p>
              <ul className="sans m-0 mt-3 list-none space-y-2.5 p-0 text-small leading-relaxed text-[var(--ink-soft)]">
                {(['p1', 'p2', 'p3'] as const).map((k) => (
                  <li key={k} className="flex gap-2.5"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" /> {c(k)}</li>
                ))}
              </ul>
              <Link href={lhref(lang, '/privacy')} className="hit sans mt-4 inline-flex items-center gap-1.5 text-small font-medium">{c('privacyLink')} <ArrowRight size={14} aria-hidden="true" /></Link>
            </div>
            <div className="paper p-5 sm:p-6" id="device">
              <p className="text-ui font-medium">{c('signOutTitle')}</p>
              <p className="sans mt-1 text-small leading-relaxed text-[var(--ink-soft)]">{c('signOutHint')}</p>
              <form action={signOut} data-clears-drafts className="mt-4">
                <button type="submit" className="btn btn-ghost w-full sm:w-auto" data-you-signout=""><LogOut size={15} aria-hidden="true" /> {t('signOut', lang)}</button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
