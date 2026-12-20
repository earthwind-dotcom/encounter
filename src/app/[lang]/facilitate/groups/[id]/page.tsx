import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  BookOpen,
  CalendarDays,
  CalendarOff,
  CalendarPlus,
  ClipboardCheck,
  ClipboardList,
  Clock,
  HeartHandshake,
  KeyRound,
  MapPin,
  Printer,
  RefreshCw,
  ShieldCheck,
  Sprout,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { getCurrentUser, requireGroupLeader } from '@/lib/session';
import { getDb } from '@/lib/db';
import { cohortAttendance, cohortLeaders, cohortProgress, cohortSkips, getCohort, groupRole } from '@/lib/cohorts';
import { buildSchedule, formatClock, formatMeetingDate, missedTwoInARow, nextMeeting, pastMeetings, todayIn, weekdayNames, weekdayOf } from '@/lib/schedule';
import { tableQuestions } from '@/lib/group-night';
import { getSessions } from '@/lib/content';
import { unreadIn } from '@/lib/forum';
import { ForumCard } from '@/components/forum/parts';
import { GROUP_COURSES, isStudyCourse, kindOf } from '@/lib/group-course';
import { GROUP_COURSE_COPY } from '@/lib/group-course-copy';
import { groupUnits } from '@/lib/group-units';
import { lhref } from '@/lib/lang-url';
import { joinUrl } from '@/lib/join';
import { siteUrl } from '@/lib/site';
import { getLang } from '@/lib/lang';
import { pick, type Lang } from '@/lib/i18n';
import { PageHeader } from '@/components/ui';
import { CopyLink } from '@/components/copy-link';
import { ConfirmButton, GroupForm, SubmitButton } from '@/components/group-tools';
import {
  addCoLeaderAction,
  attendanceAction,
  newCodeAction, openToJoinAction,
  removeCoLeaderAction,
  removeMemberAction,
  scheduleAction,
  skipWeekAction,
} from '@/app/actions';

/**
 * One group, for its leaders (the leader, co-leaders, admins): Tonight, the register, the
 * schedule, the join code, who leads and who's in. Members never see this page. Attendance is
 * the leaders' own list; nothing here reads a member's notes or their private answer.
 */

const C = {
  groups: { en: 'Groups', es: 'Grupos', pt: 'Grupos' },
  group: { en: 'Group', es: 'Grupo', pt: 'Grupo' },
  people: { en: 'people', es: 'personas', pt: 'pessoas' },
  person: { en: 'person', es: 'persona', pt: 'pessoa' },
  code: { en: 'Code', es: 'Código', pt: 'Código' },
  archived: { en: 'Archived', es: 'Archivado', pt: 'Arquivado' },
  // Tonight
  tonight: { en: 'Tonight', es: 'Esta noche', pt: 'Hoje à noite' },
  next: { en: 'Next meeting', es: 'Próxima reunión', pt: 'Próximo encontro' },
  passage: { en: 'The passage', es: 'El pasaje', pt: 'A passagem' },
  drive: { en: 'Tonight’s question', es: 'La pregunta de la noche', pt: 'A pergunta da noite' },
  tableQs: { en: 'At the table', es: 'En la mesa', pt: 'Na mesa' },
  practice: { en: 'This week’s practice', es: 'La práctica de la semana', pt: 'A prática da semana' },
  coming: { en: 'Who’s coming', es: 'Quiénes vienen', pt: 'Quem vem' },
  comingNone: { en: 'Nobody has joined yet. Share the join link below.', es: 'Nadie se ha unido todavía. Comparte el enlace de abajo.', pt: 'Ninguém entrou ainda. Compartilhe o link abaixo.' },
  missedTag: { en: 'missed the last two', es: 'faltó a las dos últimas', pt: 'faltou aos dois últimos' },
  guide: { en: 'Leader’s guide', es: 'Guía para facilitar', pt: 'Guia de quem conduz' },
  sheet: { en: 'Print run sheet', es: 'Imprimir la hoja', pt: 'Imprimir o roteiro' },
  take: { en: 'Take attendance', es: 'Pasar lista', pt: 'Fazer a chamada' },
  noSchedule: { en: 'Set the first meeting date and this card shows each week’s session or lesson, its questions and who’s coming.', es: 'Pon la fecha de la primera reunión y esta tarjeta mostrará la sesión o lección de cada semana, sus preguntas y quiénes vienen.', pt: 'Defina a data do primeiro encontro e este cartão mostra a sessão ou lição de cada semana, suas perguntas e quem vem.' },
  setSchedule: { en: 'Set the schedule', es: 'Poner el calendario', pt: 'Definir o calendário' },
  finished: { en: 'Every week of the course is behind you. Well done for finishing it together.', es: 'Ya pasaron todas las semanas del curso. Bien hecho por terminarlo juntos.', pt: 'Todas as semanas do curso já passaram. Parabéns por terminá-lo juntos.' },
  // Register
  register: { en: 'Attendance', es: 'Asistencia', pt: 'Presença' },
  registerFor: { en: 'Meeting', es: 'Reunión', pt: 'Encontro' },
  show: { en: 'Show', es: 'Ver', pt: 'Ver' },
  registerHint: {
    en: 'Tick who came. Only this group’s leaders see this list: never the members, never another group. It is not a score; it tells you who to check in with.',
    es: 'Marca quién vino. Solo quienes dirigen este grupo ven esta lista: nunca los miembros, nunca otro grupo. No es una calificación; te dice con quién conviene hablar.',
    pt: 'Marque quem veio. Só quem conduz este grupo vê esta lista: nunca os membros, nunca outro grupo. Não é uma nota; mostra com quem vale a pena conversar.',
  },
  saveRegister: { en: 'Save attendance', es: 'Guardar asistencia', pt: 'Salvar presença' },
  savedRegister: { en: 'Attendance saved.', es: 'Asistencia guardada.', pt: 'Presença salva.' },
  notTaken: { en: 'Not taken yet', es: 'Aún sin pasar lista', pt: 'Chamada ainda não feita' },
  cameOf: { en: 'came', es: 'vinieron', pt: 'vieram' },
  care: { en: 'Check in this week', es: 'Para escribirles esta semana', pt: 'Para procurar esta semana' },
  careHint: { en: 'Missed the last two meetings you took attendance for. A short text saying they were missed goes a long way.', es: 'Faltaron a las dos últimas reuniones en que pasaste lista. Un mensaje corto diciendo que se les extrañó ayuda mucho.', pt: 'Faltaram aos dois últimos encontros em que você fez a chamada. Uma mensagem curta dizendo que fizeram falta ajuda muito.' },
  // Schedule
  schedule: { en: 'Schedule', es: 'Calendario', pt: 'Calendário' },
  scheduleHint: { en: 'One a week, in course order. Skip a week and everything after it moves on by a week.', es: 'Una por semana, en el orden del curso. Si saltas una semana, todo lo que sigue se corre una semana.', pt: 'Um por semana, na ordem do curso. Pule uma semana e tudo o que vem depois avança uma semana.' },
  first: { en: 'First meeting on or after', es: 'Primera reunión a partir del', pt: 'Primeiro encontro a partir de' },
  day: { en: 'Meets on', es: 'Se reúne el', pt: 'Reúne-se' },
  sameDay: { en: 'Date’s weekday', es: 'Día de la fecha', pt: 'Dia da data' },
  time: { en: 'Time', es: 'Hora', pt: 'Horário' },
  place: { en: 'Place', es: 'Lugar', pt: 'Local' },
  placeEg: { en: 'Fellowship hall', es: 'Salón de la iglesia', pt: 'Salão da igreja' },
  saveSchedule: { en: 'Save schedule', es: 'Guardar calendario', pt: 'Salvar calendário' },
  savedSchedule: { en: 'Schedule saved.', es: 'Calendario guardado.', pt: 'Calendário salvo.' },
  skip: { en: 'Skip', es: 'Saltar', pt: 'Pular' },
  skipLabel: { en: 'Skip the week of', es: 'Saltar la semana del', pt: 'Pular a semana de' },
  unskip: { en: 'Meet', es: 'Reunirse', pt: 'Reunir' },
  unskipLabel: { en: 'Meet again the week of', es: 'Volver a reunirse la semana del', pt: 'Voltar a se reunir na semana de' },
  skipped: { en: 'No meeting', es: 'Sin reunión', pt: 'Sem encontro' },
  // Code
  joinCode: { en: 'Join link and code', es: 'Enlace y código para unirse', pt: 'Link e código para entrar' },
  copy: { en: 'Copy link', es: 'Copiar enlace', pt: 'Copiar link' },
  copied: { en: 'Copied', es: 'Copiado', pt: 'Copiado' },
  card: { en: 'Print table card', es: 'Imprimir tarjeta de mesa', pt: 'Imprimir cartão de mesa' },
  newCode: { en: 'Make a new code', es: 'Crear un código nuevo', pt: 'Criar um código novo' },
  newCodeQ: { en: 'The old link, QR code and printed cards stop working. Go ahead?', es: 'El enlace, el código QR y las tarjetas impresas anteriores dejarán de funcionar. ¿Seguir?', pt: 'O link, o código QR e os cartões impressos antigos param de funcionar. Continuar?' },
  newCodeYes: { en: 'Yes, new code', es: 'Sí, código nuevo', pt: 'Sim, código novo' },
  keep: { en: 'Keep it', es: 'Dejarlo', pt: 'Manter' },
  listed: { en: 'Open to join', es: 'Abierto para unirse', pt: 'Aberto para entrar' },
  notListed: { en: 'Not listed', es: 'No aparece en la lista', pt: 'Fora da lista' },
  listHint: {
    en: 'An open group is listed on the {course} page with its name, your first name, and its day, time and start date. Never the place. Anyone who has finished On Its Own Terms can join it without the code, and read everything already in its forum.',
    es: 'Un grupo abierto aparece en la página de {course} con su nombre, tu nombre de pila, y su día, hora y fecha de inicio. Nunca el lugar. Cualquiera que haya terminado En sus propios términos puede unirse sin el código, y leer todo lo que ya está en su foro.',
    pt: 'Um grupo aberto aparece na página de {course} com o nome dele, seu primeiro nome, e o dia, horário e data de início. Nunca o local. Quem terminou Nos termos dela pode entrar sem o código, e ler tudo o que já está no fórum.',
  },
  list: { en: 'Open it to join', es: 'Abrirlo para que se unan', pt: 'Abrir para que entrem' },
  unlist: { en: 'Take it off the list', es: 'Quitarlo de la lista', pt: 'Tirar da lista' },
  newCodeHint: { en: 'If the code has spread further than you meant, a new one closes the old link. Everyone already in stays in.', es: 'Si el código llegó más lejos de lo que querías, uno nuevo cierra el enlace anterior. Quienes ya están dentro siguen dentro.', pt: 'Se o código foi mais longe do que você queria, um novo fecha o link antigo. Quem já está dentro continua.' },
  // Leaders
  leaders: { en: 'Leaders', es: 'Quienes dirigen', pt: 'Quem conduz' },
  leader: { en: 'Leader', es: 'Dirige', pt: 'Conduz' },
  coLeader: { en: 'Co-leader', es: 'Colíder', pt: 'Colíder' },
  you: { en: 'you', es: 'tú', pt: 'você' },
  addCo: { en: 'Add a co-leader', es: 'Agregar un colíder', pt: 'Adicionar um colíder' },
  addCoHint: { en: 'The email of someone who already has an account. They see this page, as you do, and nothing more.', es: 'El correo de alguien que ya tiene cuenta. Verá esta página igual que tú, y nada más.', pt: 'O e-mail de alguém que já tem conta. A pessoa vê esta página como você, e nada mais.' },
  email: { en: 'Email', es: 'Correo', pt: 'E-mail' },
  add: { en: 'Add', es: 'Agregar', pt: 'Adicionar' },
  added: { en: 'Co-leader added.', es: 'Colíder agregado.', pt: 'Colíder adicionado.' },
  remove: { en: 'Remove', es: 'Quitar', pt: 'Remover' },
  stepDown: { en: 'Step down', es: 'Dejar de colíder', pt: 'Deixar de ser colíder' },
  no: { en: 'Cancel', es: 'Cancelar', pt: 'Cancelar' },
  yesRemove: { en: 'Yes, remove', es: 'Sí, quitar', pt: 'Sim, remover' },
  // Members
  members: { en: 'Members', es: 'Miembros', pt: 'Membros' },
  membersHint: { en: 'Removing someone takes them out of the group and deletes their attendance. What they posted in the forum stays until they delete it.', es: 'Quitar a alguien lo saca del grupo y borra su asistencia. Lo que publicó en el foro se queda hasta que lo borre.', pt: 'Remover alguém tira a pessoa do grupo e apaga a presença dela. O que ela publicou no fórum fica até ela apagar.' },
  backCode: { en: 'They can come back only with the code.', es: 'Solo puede volver con el código.', pt: 'Só pode voltar com o código.' },
  backOpen: {
    en: 'This group is open, so they could join it again. To keep someone out, take it off the list and make a new code.',
    es: 'Este grupo está abierto, así que podría unirse otra vez. Para que alguien no vuelva, quítalo de la lista y haz un código nuevo.',
    pt: 'Este grupo está aberto, então a pessoa poderia entrar de novo. Para que alguém não volte, tire-o da lista e faça um código novo.',
  },
  markedDone: { en: 'marked done', es: 'marcadas como hechas', pt: 'marcadas como feitas' },
  removeQ: { en: 'Remove {name}?', es: '¿Quitar a {name}?', pt: 'Remover {name}?' },
  privacy: {
    en: 'Members see that they’re in this group, who leads it, and the names of people who post in the forum. They never see the attendance list, and you never see their notes or where they are with following Jesus.',
    es: 'Los miembros ven que están en este grupo, quién lo dirige y los nombres de quienes publican en el foro. Nunca ven la lista de asistencia, y tú nunca ves sus notas ni dónde están en cuanto a seguir a Jesús.',
    pt: 'Os membros veem que estão neste grupo, quem o conduz e os nomes de quem publica no fórum. Nunca veem a lista de presença, e você nunca vê as notas deles nem onde estão em relação a seguir Jesus.',
  },
} satisfies Record<string, Record<Lang, string>>;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const lang = await getLang();
  const id = Number((await params).id);
  const db = await getDb();
  // Worked out apart from the page, so it checks the role itself: the title must not tell an outsider the group is real.
  const c = Number.isInteger(id) && (await groupRole(db, await getCurrentUser(), id)) ? await getCohort(db, id) : null;
  return { title: c ? `${c.name} · ${pick(C.group, lang)}` : pick(C.groups, lang), robots: { index: false } };
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

export default async function GroupPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ register?: string }> }) {
  const { id: raw } = await params;
  const me = await requireGroupLeader(`/facilitate/groups/${raw}`);
  const id = Number(raw);
  const db = await getDb();
  const role = Number.isInteger(id) ? await groupRole(db, me, id) : null;
  const cohort = role ? await getCohort(db, id) : null;
  if (!role || !cohort) notFound();
  const owner = role === 'admin' || role === 'leader';

  const lang = await getLang();
  const tx = (k: keyof typeof C) => pick(C[k], lang);
  // Meeting N of the schedule is the Nth unit of the group's course: a session of Come and See, or a
  // lesson of a reading course. The register is kept by meeting number, per course.
  const course = GROUP_COURSES[cohort.course];
  const unitWord = pick(course.unit, lang);
  const units = groupUnits(cohort.course, lang);
  const isStudy = isStudyCourse(cohort.course);
  const sessions = getSessions(lang);
  const [members, skips, attendance, coLeaders] = await Promise.all([cohortProgress(db, id, cohort.course), cohortSkips(db, id), cohortAttendance(db, id), cohortLeaders(db, id)]);

  const today = todayIn();
  const { meetings, skipped } = buildSchedule({ startsOn: cohort.starts_on, weekday: cohort.meets_weekday, skips, count: units.length });
  const next = nextMeeting(meetings, today);
  const held = pastMeetings(meetings, today);
  const care = new Set(missedTwoInARow(members.map((m) => m.user_id), attendance, held));
  const tonightUnit = next ? units[next.n - 1] : null;
  const tonightSession = tonightUnit && !isStudy ? sessions.find((s) => s.n === tonightUnit.n) : null;
  // One shape for both courses: a session brings its table questions and practice; a lesson its own questions.
  const tonight = tonightUnit
    ? {
        title: tonightUnit.title,
        passage: tonightUnit.passage,
        question: tonightUnit.question,
        tableQs: tonightSession ? tableQuestions(tonightSession.participant) : tonightUnit.prompts.map((p) => p.q),
        practice: tonightSession?.practice ?? '',
      }
    : null;
  const isTonight = next?.date === today;
  const days = weekdayNames(lang);
  const weekday = cohort.meets_weekday ?? (cohort.starts_on ? weekdayOf(cohort.starts_on) : null);
  const clock = formatClock(cohort.meets_at, lang);

  // Which meeting's register to show: ?register=N, else tonight, else the last one held, else the next.
  const sp = await searchParams;
  const asked = Number(sp.register);
  const regN = Number.isInteger(asked) && asked >= 1 && asked <= units.length ? asked : isTonight ? next!.n : (held.at(-1)?.n ?? next?.n ?? 1);
  const regMeeting = meetings.find((m) => m.n === regN);
  const regRows = attendance.filter((a) => a.session_n === regN);
  const presentIds = new Set(regRows.filter((a) => a.present).map((a) => a.user_id));

  const runSheetHref = (n: number, date?: string) => {
    const q = new URLSearchParams({ n: String(n) });
    if (date) q.set('date', date);
    if (cohort.meets_at) q.set('start', cohort.meets_at);
    if (cohort.place) q.set('place', cohort.place);
    q.set('group', String(id));
    return `/facilitate/group-kit/run-sheet?${q}`;
  };

  const timeline = [
    ...meetings.map((m) => ({ kind: 'meet' as const, date: m.date, n: m.n })),
    ...skipped.map((d) => ({ kind: 'skip' as const, date: d, n: 0 })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const metaBits = [
    `${members.length} ${members.length === 1 ? tx('person') : tx('people')}`,
    weekday !== null && cohort.starts_on ? `${days[weekday]}${clock ? `, ${clock}` : ''}` : null,
    cohort.place,
  ].filter(Boolean);

  return (
    <div className="shell pb-16">
      <PageHeader crumb={{ href: lhref(lang, '/facilitate/groups'), label: tx('groups') }} kicker={cohort.archived ? tx('archived') : tx('group')} title={cohort.name}>
        <p className="sans mt-4 flex flex-wrap items-center gap-2 text-small text-[var(--ink-soft)]">
          {metaBits.map((b) => <span key={b} className="join-chip">{b}</span>)}
          <span className="join-chip">{tx('code')} <b className="mono tracking-[.2em]" data-testid="group-code">{cohort.code}</b></span>
        </p>
      </PageHeader>

      <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        {/* ---------- left: Tonight, the register ---------- */}
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">
          <section className="paper tonight rise rise-1 p-5 sm:p-8" aria-labelledby="tonight-h" data-testid="tonight">
            <span className="tonight-glow" aria-hidden="true" />
            {!cohort.starts_on ? (
              <div className="flex flex-col items-start gap-4">
                <p className="kicker kicker-accent m-0">{tx('tonight')}</p>
                <h2 id="tonight-h" className="m-0 max-w-[30ch] text-title font-medium leading-snug">{tx('noSchedule')}</h2>
                <a href="#schedule" className="btn btn-ghost min-h-11"><CalendarPlus size={16} aria-hidden="true" /> {tx('setSchedule')}</a>
              </div>
            ) : !next || !tonight ? (
              <div className="flex flex-col items-start gap-3">
                <p className="kicker kicker-accent m-0">{tx('tonight')}</p>
                <h2 id="tonight-h" className="m-0 text-title font-medium leading-snug">{tx('finished')}</h2>
              </div>
            ) : (
              <>
                <div className="flex items-start gap-4 sm:gap-6">
                  <span className="tonight-n" aria-hidden="true">{next.n}</span>
                  <div className="min-w-0">
                    <p className="kicker kicker-accent m-0">
                      {isTonight ? tx('tonight') : tx('next')} · {formatMeetingDate(next.date, lang, { weekday: 'long', day: 'numeric', month: 'long' })}
                      {clock && ` · ${clock}`}
                    </p>
                    <h2 id="tonight-h" className="m-0 mt-2 text-heading leading-tight">
                      <span className="sr-only">{unitWord} {next.n}: </span>
                      {tonight.title}
                    </h2>
                    <p className="sans m-0 mt-2 flex items-start gap-1.5 text-small text-[var(--ink-soft)]">
                      <BookOpen size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                      <span><span className="sr-only">{tx('passage')}: </span>{tonight.passage}</span>
                    </p>
                  </div>
                </div>

                <div className="mt-6">
                  <p className="kicker m-0">{tx('drive')}</p>
                  <p className="tonight-q m-0 mt-2">{tonight.question}</p>
                </div>

                {(() => {
                  const qs = tonight.tableQs;
                  return qs.length > 0 ? (
                    <div className="mt-6">
                      <p className="kicker m-0">{tx('tableQs')}</p>
                      <ol className="tonight-list m-0 mt-3 list-none space-y-2.5 p-0 text-ui leading-relaxed">
                        {qs.map((q) => <li key={q}>{q}</li>)}
                      </ol>
                    </div>
                  ) : null;
                })()}

                {tonight.practice && (
                  <div className="well mt-6 flex items-start gap-3 p-4">
                    <Sprout size={18} className="mt-0.5 shrink-0 text-[var(--ok)]" aria-hidden="true" />
                    <div>
                      <p className="kicker m-0">{tx('practice')}</p>
                      <p className="m-0 mt-1 text-ui leading-relaxed">{tonight.practice}</p>
                    </div>
                  </div>
                )}

                <div className="mt-6">
                  <p className="kicker m-0">{tx('coming')} · {members.length}</p>
                  {members.length === 0 ? (
                    <p className="sans m-0 mt-2 text-small text-[var(--ink-soft)]">{tx('comingNone')}</p>
                  ) : (
                    <ul className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0" data-testid="coming">
                      {members.map((m) => (
                        <li key={m.user_id} className={`roster-chip ${care.has(m.user_id) ? 'is-care' : ''}`}>
                          <span className="avatar" aria-hidden="true">{initials(m.name)}</span>
                          {m.name}
                          {care.has(m.user_id) && <span className="text-micro text-[var(--ink-soft)]">· {tx('missedTag')}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-7 flex flex-wrap gap-2.5">
                  {tonightSession ? (
                    <>
                      <Link href={lhref(lang, `/course/${tonightSession.n}?guide=1#facilitator`)} className="btn min-h-11"><BookOpen size={16} aria-hidden="true" /> {tx('guide')}</Link>
                      <Link href={lhref(lang, runSheetHref(tonightSession.n, next.date))} className="btn btn-ghost min-h-11"><Printer size={16} aria-hidden="true" /> {tx('sheet')}</Link>
                    </>
                  ) : (
                    <Link href={lhref(lang, `/facilitate/groups/${id}/week?u=${tonightUnit!.n}`)} className="btn min-h-11"><BookOpen size={16} aria-hidden="true" /> {pick(GROUP_COURSE_COPY.planWeek, lang)}</Link>
                  )}
                  <a href="#attendance" className="btn btn-ghost min-h-11"><ClipboardCheck size={16} aria-hidden="true" /> {tx('take')}</a>
                </div>
              </>
            )}
          </section>

          <section id="attendance" className="paper scroll-mt-24 p-5 sm:p-7" aria-labelledby="att-h">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="att-h" className="m-0 flex items-center gap-2 text-title font-medium"><ClipboardList size={19} className="text-[var(--accent)]" aria-hidden="true" /> {tx('register')}</h2>
              <form method="get" action="#attendance" className="flex min-w-0 max-w-full items-end gap-2">
                <label className="sans flex min-w-0 flex-col gap-1 text-micro font-medium text-[var(--ink-soft)]">
                  {tx('registerFor')}
                  <select name="register" defaultValue={regN} className="input min-h-11 !w-full min-w-0 !py-2 text-small">
                    {units.map((u) => {
                      const m = meetings.find((x) => x.n === u.pos);
                      return <option key={u.pos} value={u.pos}>{unitWord} {u.pos}{m ? ` · ${formatMeetingDate(m.date, lang)}` : ''}</option>;
                    })}
                  </select>
                </label>
                <button className="btn btn-ghost btn-sm min-h-11">{tx('show')}</button>
              </form>
            </div>
            <p className="sans m-0 mt-3 flex gap-2 text-small leading-relaxed text-[var(--ink-soft)]"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-[var(--ok)]" aria-hidden="true" /> {tx('registerHint')}</p>
            {members.length === 0 ? (
              <p className="well mt-4 p-4 text-ui text-[var(--ink-soft)]">{tx('comingNone')}</p>
            ) : (
              <GroupForm key={`reg-${regN}`} action={attendanceAction.bind(null, id)} saved={tx('savedRegister')} className="mt-4 flex flex-wrap items-center gap-3" label={`${tx('register')}: ${unitWord} ${regN}`}>
                <>
                    <input type="hidden" name="session_n" value={regN} />
                    <fieldset className="well m-0 w-full basis-full p-1.5">
                      <legend className="sr-only">{unitWord} {regN}{regMeeting ? `, ${formatMeetingDate(regMeeting.date, lang)}` : ''}</legend>
                      <p className="sans m-0 flex items-center justify-between px-3 pb-1 pt-2 text-micro text-[var(--faint)]">
                        <span>{unitWord} {regN}{regMeeting ? ` · ${formatMeetingDate(regMeeting.date, lang, { weekday: 'long', day: 'numeric', month: 'long' })}` : ''}</span>
                        <span>{regRows.length ? `${presentIds.size}/${members.length} ${tx('cameOf')}` : tx('notTaken')}</span>
                      </p>
                      {members.map((m) => (
                        <label key={m.user_id} className="register-row">
                          <input type="checkbox" name="present" value={m.user_id} defaultChecked={presentIds.has(m.user_id)} />
                          <span className="avatar" aria-hidden="true">{initials(m.name)}</span>
                          <span className="font-medium">{m.name}</span>
                        </label>
                      ))}
                    </fieldset>
                    <SubmitButton className="btn min-h-11"><ClipboardCheck size={16} aria-hidden="true" /> {tx('saveRegister')}</SubmitButton>
                </>
              </GroupForm>
            )}
            {care.size > 0 && (
              <div className="mt-6 rounded-[var(--radius-control)] border border-[color-mix(in_srgb,var(--gold)_40%,transparent)] bg-[color-mix(in_srgb,var(--gold)_7%,transparent)] p-4" data-testid="care">
                <p className="m-0 flex items-center gap-2 font-medium"><HeartHandshake size={17} className="text-[var(--gold)]" aria-hidden="true" /> {tx('care')}</p>
                <p className="sans m-0 mt-1 text-small text-[var(--ink-soft)]">{tx('careHint')}</p>
                <ul className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0">
                  {members.filter((m) => care.has(m.user_id)).map((m) => (
                    <li key={m.user_id} className="roster-chip"><span className="avatar" aria-hidden="true">{initials(m.name)}</span>{m.name}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="paper p-5 sm:p-7" aria-labelledby="mem-h">
            <h2 id="mem-h" className="m-0 flex items-center gap-2 text-title font-medium"><Users size={19} className="text-[var(--accent)]" aria-hidden="true" /> {tx('members')} <span className="sans text-small font-normal text-[var(--faint)]">{members.length}</span></h2>
            <p className="sans m-0 mt-2 text-small text-[var(--ink-soft)]">{tx('membersHint')} {tx(cohort.open_to_join ? 'backOpen' : 'backCode')}</p>
            {members.length > 0 && (
              <ul className="ruled m-0 mt-4 list-none p-0" data-testid="members">
                {members.map((m) => (
                  <li key={m.user_id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="avatar" aria-hidden="true">{initials(m.name)}</span>
                      <span className="min-w-0">
                        <span className="block font-medium">{m.name}</span>
                        <span className="sans block text-micro text-[var(--faint)]">{m.done.filter((d) => units.some((u) => u.n === d)).length}/{units.length} {pick(course.units, lang)} {tx('markedDone')}</span>
                      </span>
                    </span>
                    <ConfirmButton
                      action={removeMemberAction.bind(null, id, m.user_id)}
                      label={tx('remove')}
                      question={tx('removeQ').replace('{name}', m.name)}
                      yes={tx('yesRemove')}
                      no={tx('no')}
                      icon={<UserMinus size={14} aria-hidden="true" />}
                      className="btn btn-ghost btn-sm min-h-11"
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* ---------- right: schedule, code, leaders ---------- */}
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">
          <ForumCard groupId={id} unread={await unreadIn(db, me, id)} lang={lang} />
          <section id="schedule" className="paper scroll-mt-24 p-5 sm:p-7" aria-labelledby="sched-h">
            <h2 id="sched-h" className="m-0 flex items-center gap-2 text-title font-medium"><CalendarDays size={19} className="text-[var(--accent)]" aria-hidden="true" /> {tx('schedule')}</h2>
            <p className="sans m-0 mt-2 text-small text-[var(--ink-soft)]">{tx('scheduleHint')}</p>
            <GroupForm action={scheduleAction.bind(null, id)} saved={tx('savedSchedule')} className="mt-4 grid gap-3 sm:grid-cols-2" label={tx('schedule')}>
              <>
                  <label className="field !mb-0"><span>{tx('first')}</span><input className="input min-h-11" type="date" name="starts_on" defaultValue={cohort.starts_on ?? ''} required /></label>
                  <label className="field !mb-0">
                    <span>{tx('day')}</span>
                    <select className="input min-h-11" name="weekday" defaultValue={cohort.meets_weekday ?? ''}>
                      <option value="">{tx('sameDay')}</option>
                      {days.map((d, i) => <option key={d} value={i}>{d}</option>)}
                    </select>
                  </label>
                  <label className="field !mb-0"><span><Clock size={12} className="mr-1 inline" aria-hidden="true" />{tx('time')}</span><input className="input min-h-11" type="time" name="meets_at" defaultValue={cohort.meets_at ?? ''} /></label>
                  <label className="field !mb-0"><span><MapPin size={12} className="mr-1 inline" aria-hidden="true" />{tx('place')}</span><input className="input min-h-11" name="place" maxLength={120} defaultValue={cohort.place ?? ''} placeholder={tx('placeEg')} /></label>
                  <div className="sm:col-span-2"><SubmitButton className="btn min-h-11">{tx('saveSchedule')}</SubmitButton></div>
              </>
            </GroupForm>

            {timeline.length > 0 && (
              <ol className="ruled m-0 mt-6 list-none p-0" data-testid="schedule">
                {timeline.map((row) => {
                  const s = row.kind === 'meet' ? units[row.n - 1] : undefined;
                  const isNext = row.kind === 'meet' && next?.n === row.n;
                  const past = row.date < today && !isNext;
                  return (
                    <li key={`${row.kind}-${row.date}`} className={`sched-row ${isNext ? 'is-next' : ''} ${past ? 'is-past' : ''} ${row.kind === 'skip' ? 'is-skip' : ''}`}>
                      <span className="sans text-small tabular-nums">{formatMeetingDate(row.date, lang)}</span>
                      <span className="min-w-0 text-small leading-snug">
                        {row.kind === 'skip' ? (
                          <span className="inline-flex items-center gap-1.5"><CalendarOff size={14} aria-hidden="true" /> {tx('skipped')}</span>
                        ) : (
                          <><span className="sched-n mr-1.5">{row.n}</span>{s?.title}</>
                        )}
                      </span>
                      {row.date >= today && (
                        <GroupForm action={skipWeekAction.bind(null, id, row.date, row.kind === 'meet')} className="justify-self-end">
                            <SubmitButton className="btn btn-ghost btn-sm min-h-11" label={`${row.kind === 'meet' ? tx('skipLabel') : tx('unskipLabel')} ${formatMeetingDate(row.date, lang, { day: 'numeric', month: 'long' })}`}>
                              {row.kind === 'meet' ? tx('skip') : tx('unskip')}
                            </SubmitButton>
                        </GroupForm>
                      )}
                      {row.date < today && <span />}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <section className="paper p-5 sm:p-7" aria-labelledby="code-h">
            <h2 id="code-h" className="m-0 flex items-center gap-2 text-title font-medium"><KeyRound size={19} className="text-[var(--accent)]" aria-hidden="true" /> {tx('joinCode')}</h2>
            <p className="code-big m-0 mt-4" aria-label={`${tx('code')}: ${cohort.code.split('').join(' ')}`}>{cohort.code}</p>
            <p className="mono m-0 mt-1 break-all text-small text-[var(--ink-soft)]">{joinUrl(siteUrl(), cohort.code)}</p>
            {!cohort.archived && (
              <p className="m-0 mt-4 flex flex-wrap gap-2">
                <CopyLink value={joinUrl(siteUrl(), cohort.code)} label={tx('copy')} done={tx('copied')} />
                <Link href={lhref(lang, `/facilitate/groups/${id}/card`)} className="btn btn-ghost btn-sm min-h-11"><Printer size={14} aria-hidden="true" /> {tx('card')}</Link>
              </p>
            )}
            {kindOf(cohort.course) && owner && !cohort.archived && (
              <div className="well mt-5 p-4" data-testid="open-to-join">
                <p className="m-0 flex flex-wrap items-center gap-2 font-medium">{tx(cohort.open_to_join ? 'listed' : 'notListed')}</p>
                <p className="sans m-0 mt-1 text-small leading-relaxed text-[var(--ink-soft)]">{tx('listHint').replace('{course}', pick(course.name, lang))}</p>
                <GroupForm action={openToJoinAction.bind(null, id, !cohort.open_to_join)} className="mt-3">
                  <SubmitButton className="btn btn-ghost btn-sm min-h-11">{tx(cohort.open_to_join ? 'unlist' : 'list')}</SubmitButton>
                </GroupForm>
              </div>
            )}
            <div className="well mt-5 p-4">
              <p className="sans m-0 text-small leading-relaxed text-[var(--ink-soft)]">{tx('newCodeHint')}</p>
              <div className="mt-3">
                <ConfirmButton
                  action={newCodeAction.bind(null, id)}
                  label={tx('newCode')}
                  question={tx('newCodeQ')}
                  yes={tx('newCodeYes')}
                  no={tx('keep')}
                  icon={<RefreshCw size={14} aria-hidden="true" />}
                  className="btn btn-ghost btn-sm min-h-11"
                />
              </div>
            </div>
          </section>

          <section className="paper p-5 sm:p-7" aria-labelledby="lead-h">
            <h2 id="lead-h" className="m-0 flex items-center gap-2 text-title font-medium"><UserPlus size={19} className="text-[var(--accent)]" aria-hidden="true" /> {tx('leaders')}</h2>
            <ul className="ruled m-0 mt-4 list-none p-0" data-testid="leaders">
              {cohort.facilitator_name && (
                <li className="flex items-center gap-3 py-2.5">
                  <span className="avatar" aria-hidden="true">{initials(cohort.facilitator_name)}</span>
                  <span>
                    <span className="block font-medium">{cohort.facilitator_name}{cohort.facilitator_id === me.id && <span className="text-[var(--faint)]"> ({tx('you')})</span>}</span>
                    <span className="sans block text-micro text-[var(--faint)]">{tx('leader')}</span>
                  </span>
                </li>
              )}
              {coLeaders.map((l) => (
                <li key={l.user_id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="avatar" aria-hidden="true">{initials(l.name)}</span>
                    <span className="min-w-0">
                      <span className="block font-medium">{l.name}{l.user_id === me.id && <span className="text-[var(--faint)]"> ({tx('you')})</span>}</span>
                      <span className="sans block break-all text-micro text-[var(--faint)]">{tx('coLeader')} · {l.email}</span>
                    </span>
                  </span>
                  {(owner || l.user_id === me.id) && (
                    <ConfirmButton
                      action={removeCoLeaderAction.bind(null, id, l.user_id)}
                      label={l.user_id === me.id ? tx('stepDown') : tx('remove')}
                      question={tx('removeQ').replace('{name}', l.name)}
                      yes={tx('yesRemove')}
                      no={tx('no')}
                      className="btn btn-ghost btn-sm min-h-11"
                    />
                  )}
                </li>
              ))}
            </ul>
            {owner && (
              <GroupForm action={addCoLeaderAction.bind(null, id)} saved={tx('added')} reset className="mt-5 flex flex-wrap items-end gap-3" label={tx('addCo')}>
                <>
                    <label className="field !mb-0 min-w-0 flex-1 basis-56">
                      <span>{tx('addCo')}</span>
                      <input className="input min-h-11" type="email" name="email" required autoComplete="off" placeholder={tx('email')} aria-describedby="addco-hint" />
                    </label>
                    <SubmitButton className="btn btn-ghost min-h-11"><UserPlus size={15} aria-hidden="true" /> {tx('add')}</SubmitButton>
                    <p id="addco-hint" className="sans m-0 basis-full text-micro leading-relaxed text-[var(--faint)]">{tx('addCoHint')}</p>
                </>
              </GroupForm>
            )}
          </section>

          <p className="sans m-0 flex gap-2 px-1 text-micro leading-relaxed text-[var(--faint)]"><ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> {tx('privacy')}</p>
        </div>
      </div>
    </div>
  );
}

