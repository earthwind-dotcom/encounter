import type { Metadata } from 'next';
import { requireGroupLeader } from '@/lib/session';
import { canFacilitate } from '@/lib/auth';
import { buildSchedule, formatClock, formatMeetingDate, nextMeeting, todayIn } from '@/lib/schedule';
import { getDb } from '@/lib/db';
import { cohortProgress, cohortSkips, cohortsForFacilitator } from '@/lib/cohorts';
import { archiveCohortAction, setCohortCourseAction } from '@/app/actions';
import { GROUP_COURSES, GROUP_COURSE_IDS, isStudyCourse, type GroupCourse } from '@/lib/group-course';
import { GROUP_COURSE_COPY } from '@/lib/group-course-copy';
import { groupUnits, type GroupUnit } from '@/lib/group-units';
import { gridBands } from '@/lib/group-grid';
import type { MemberProgress } from '@/lib/cohorts';
import { CreateCohortForm } from '@/components/cohort-forms';
import { getLang } from '@/lib/lang';
import { pick, t, type Lang } from '@/lib/i18n';
import { Archive, ArchiveRestore, ArrowRight, BookOpenText, CalendarDays, Check, ClipboardCheck, Compass, Users } from 'lucide-react';
import { IconTile, PageHeader } from '@/components/ui';
import { QrCode } from '@/components/qr-code';
import { CopyLink } from '@/components/copy-link';
import { joinUrl } from '@/lib/join';
import { fill } from '@/lib/index-filter';
import { siteUrl } from '@/lib/site';
import Link from 'next/link';
import { Printer } from 'lucide-react';
import { lhref } from '@/lib/lang-url';

const COPY = {
  groups: { en: 'Groups', es: 'Grupos', pt: 'Grupos' },
  intro: {
    en: 'A group is a table working through a course together: Come and See, On Its Own Terms, or one of the six on a kind of writing, which people can only open with a group. Share the join link, or put the table card with its QR code on the table; people can also type the code on their own page. You’ll see which sessions or lessons each person has marked done, and you can keep a register of who came, which only the group’s leaders see, so you know who to check in with. You will never see their notes, their notebook or where they are with following Jesus. That stays theirs.',
    es: 'Un grupo es una mesa que hace un curso junta: Ven y ve, En sus propios términos, o uno de los seis sobre un tipo de escrito, que solo se abren con un grupo. Comparte el enlace para unirse, o pon en la mesa la tarjeta con su código QR; también pueden escribir el código en su propia página. Verás qué sesiones o lecciones marcó como hechas cada persona, y puedes llevar una lista de quién vino, que solo ven quienes dirigen el grupo, para saber con quién conviene hablar. Nunca verás sus notas, su cuaderno ni dónde están en cuanto a seguir a Jesús. Eso es de ellos.',
    pt: 'Um grupo é uma mesa que faz um curso junta: Vem e vê, Nos termos dela, ou um dos seis sobre um tipo de texto, que só se abrem com um grupo. Compartilhe o link para entrar, ou coloque na mesa o cartão com o código QR; as pessoas também podem digitar o código na própria página. Você verá quais sessões ou lições cada pessoa marcou como feitas, e pode manter uma lista de quem veio, que só quem conduz o grupo vê, para saber com quem conversar. Nunca verá as notas delas, o caderno delas nem onde estão em relação a seguir Jesus. Isso é delas.',
  },
  none: { en: 'No groups yet.', es: 'Todavía no hay grupos.', pt: 'Ainda não há grupos.' },
  code: { en: 'Code', es: 'Código', pt: 'Código' },
  starts: { en: 'starts', es: 'empieza', pt: 'começa' },
  ledBy: { en: 'led by', es: 'dirigido por', pt: 'conduzido por' },
  empty: { en: 'Nobody has joined yet. Share the link or the table card at your first meal.', es: 'Nadie se ha unido todavía. Comparte el enlace o la tarjeta de mesa en la primera comida.', pt: 'Ninguém entrou ainda. Compartilhe o link ou o cartão de mesa na primeira refeição.' },
  invite: { en: 'Join link', es: 'Enlace para unirse', pt: 'Link para entrar' },
  inviteP: {
    en: 'Scan it or tap it to join. It shows the group’s name, your first name, and what you can and can’t see. Nothing else.',
    es: 'Se escanea o se toca para unirse. Muestra el nombre del grupo, tu nombre de pila y lo que puedes y no puedes ver. Nada más.',
    pt: 'Basta escanear ou tocar para entrar. Mostra o nome do grupo, seu primeiro nome e o que você pode e não pode ver. Nada mais.',
  },
  copy: { en: 'Copy link', es: 'Copiar enlace', pt: 'Copiar link' },
  copied: { en: 'Copied', es: 'Copiado', pt: 'Copiado' },
  card: { en: 'Print table card', es: 'Imprimir tarjeta de mesa', pt: 'Imprimir cartão de mesa' },
  qrLabel: { en: 'QR code for the join link', es: 'Código QR del enlace para unirse', pt: 'Código QR do link para entrar' },
  person: { en: 'Person', es: 'Persona', pt: 'Pessoa' },
  key: { en: 'Parts of the course', es: 'Partes del curso', pt: 'Partes do curso' },
  reopen: { en: 'Reopen group', es: 'Reabrir grupo', pt: 'Reabrir grupo' },
  archive: { en: 'Archive group', es: 'Archivar grupo', pt: 'Arquivar grupo' },
  done: { en: 'done', es: 'hecha', pt: 'feita' },
  notDone: { en: 'not yet', es: 'todavía no', pt: 'ainda não' },
  open: { en: 'Tonight, attendance and schedule', es: 'Esta noche, asistencia y calendario', pt: 'Hoje à noite, presença e calendário' },
  nextUp: { en: 'Next', es: 'Próxima', pt: 'Próximo' },
  coleads: { en: 'You co-lead this group', es: 'Eres colíder de este grupo', pt: 'Você é colíder deste grupo' },
  progressOf: { en: '{d} of {t} {units} done across the group', es: '{d} de {t} {units} hechas en el grupo', pt: '{d} de {t} {units} feitas no grupo' },
} satisfies Record<string, Record<Lang, string>>;

export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(COPY.groups, await getLang()), robots: { index: false } };
}


export default async function Groups() {
  const me = await requireGroupLeader();
  const db = await getDb();
  const cohorts = await cohortsForFacilitator(db, me);
  const progress = await Promise.all(cohorts.map((c) => cohortProgress(db, c.id, c.course)));
  const skips = await Promise.all(cohorts.map((c) => cohortSkips(db, c.id)));
  const today = todayIn();
  const lang = await getLang();
  const tx = (k: keyof typeof COPY) => pick(COPY[k], lang);
  const unitsFor = Object.fromEntries(GROUP_COURSE_IDS.map((id) => [id, groupUnits(id, lang)])) as Record<GroupCourse, GroupUnit[]>;
  const counts = Object.fromEntries(GROUP_COURSE_IDS.map((id) => [id, unitsFor[id].length])) as Record<GroupCourse, number>;

  return (
    <div className="shell">
      <PageHeader crumb={{ href: lhref(lang, '/facilitate'), label: t('desk', lang) }} kicker={tx('groups')} title={tx('groups')} dek={tx('intro')} />
      {canFacilitate(me) && <div className="mt-8"><CreateCohortForm lang={lang} counts={counts} /></div>}

      {cohorts.length === 0 && (
        <div className="paper mt-8 flex flex-col items-center gap-3 p-12 text-center text-[var(--ink-soft)]">
          <IconTile><Users size={19} /></IconTile>
          {tx('none')}
        </div>
      )}
      {cohorts.map((c, i) => {
        const members = progress[i];
        const units = unitsFor[c.course];
        const course = GROUP_COURSES[c.course];
        const doneCount = members.reduce((n, m) => n + m.done.filter((d) => units.some((u) => u.n === d)).length, 0);
        const pct = members.length ? Math.round((doneCount / (members.length * units.length)) * 100) : 0;
        const CourseIcon = isStudyCourse(c.course) ? BookOpenText : Compass;
        // Meeting N of the schedule is the Nth session or lesson in course order.
        const next = nextMeeting(buildSchedule({ startsOn: c.starts_on, weekday: c.meets_weekday, skips: skips[i], count: units.length }).meetings, today);
        const nextUnit = next ? units[next.n - 1] : null;
        return (
          <section key={c.id} className={`paper mt-6 p-5 sm:p-7 ${c.archived ? 'opacity-60' : ''}`} aria-labelledby={`g-${c.id}`}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 id={`g-${c.id}`} className="text-title font-medium leading-tight">{c.name}</h2>
                <p className="mt-2"><span className="pill pill-accent" data-course={c.course}><CourseIcon size={13} aria-hidden="true" /> <span className="sr-only">{pick(GROUP_COURSE_COPY.courseLabel, lang)}: </span>{pick(course.name, lang)}</span></p>
                <p className="sans mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-[var(--ink-soft)]">
                  <span>{members.length} {members.length === 1 ? pick({ en: 'person', es: 'persona', pt: 'pessoa' }, lang) : pick({ en: 'people', es: 'personas', pt: 'pessoas' }, lang)}</span>
                  {c.starts_on && <span className="inline-flex items-center gap-1"><CalendarDays size={13} /> {pick(COPY.starts, lang)} {c.starts_on}</span>}
                  {me.role === 'admin' && c.facilitator_name && <span>{pick(COPY.ledBy, lang)} {c.facilitator_name}</span>}
                  {c.coleads && <span>{pick(COPY.coleads, lang)}</span>}
                </p>
                {next && nextUnit && !c.archived && (
                  <p className="sans mt-2 text-small font-medium text-[var(--accent-ink)]">
                    {pick(COPY.nextUp, lang)}: {pick(course.unit, lang)} {nextUnit.pos}, {formatMeetingDate(next.date, lang)}{c.meets_at ? `, ${formatClock(c.meets_at, lang)}` : ''} · {nextUnit.title}
                  </p>
                )}
              </div>
              <div className="well flex items-center gap-3 px-4 py-2.5">
                <span className="kicker">{tx('code')}</span>
                <span className="mono text-body font-medium tracking-[.25em] text-[var(--accent)]">{c.code}</span>
              </div>
            </div>
            {!c.archived && (
              <div className="well mt-5 grid items-center gap-4 p-4 sm:grid-cols-[auto_1fr] sm:gap-6">
                <QrCode value={joinUrl(siteUrl(), c.code)} label={`${pick(COPY.qrLabel, lang)}: ${c.name}`} className="h-28 w-28 rounded-[10px] ring-1 ring-[var(--rule)]" />
                <div className="min-w-0">
                  <p className="kicker">{pick(COPY.invite, lang)}</p>
                  <p className="mono mt-1.5 break-all text-small text-[var(--ink)]">{joinUrl(siteUrl(), c.code)}</p>
                  <p className="sans mt-1.5 text-small leading-snug text-[var(--ink-soft)]">{pick(COPY.inviteP, lang)}</p>
                  <p className="mt-3 flex flex-wrap gap-2">
                    <CopyLink value={joinUrl(siteUrl(), c.code)} label={pick(COPY.copy, lang)} done={pick(COPY.copied, lang)} />
                    <Link href={lhref(lang, `/facilitate/groups/${c.id}/card`)} className="btn btn-ghost btn-sm"><Printer size={14} aria-hidden="true" /> {pick(COPY.card, lang)}</Link>
                  </p>
                </div>
              </div>
            )}
            {!c.archived && (
              <div className="mt-5 flex flex-wrap items-start gap-3">
                <Link href={lhref(lang, `/facilitate/groups/${c.id}`)} className="btn" data-group-link>
                  <ClipboardCheck size={15} aria-hidden="true" /> {pick(COPY.open, lang)}
                </Link>
                <Link href={lhref(lang, `/facilitate/groups/${c.id}/week`)} className="btn btn-ghost" data-week-link>
                  {pick(GROUP_COURSE_COPY.planWeek, lang)} <ArrowRight size={15} aria-hidden="true" />
                </Link>
                {(me.role === 'admin' || !c.coleads) && <details className="course-switch group/cs">
                  <summary className="btn btn-ghost min-h-11 cursor-pointer list-none">{pick(GROUP_COURSE_COPY.change, lang)}</summary>
                  <form action={setCohortCourseAction.bind(null, c.id)} className="well mt-3 flex flex-wrap items-end gap-2 p-3">
                    <label className="field !mb-0">
                      <span>{pick(GROUP_COURSE_COPY.courseLabel, lang)}</span>
                      <select name="course" defaultValue={c.course} className="input min-h-11 !w-auto" aria-describedby={`gc-${c.id}`}>
                        {GROUP_COURSE_IDS.map((id) => (
                          <option key={id} value={id}>{pick(GROUP_COURSES[id].name, lang)}</option>
                        ))}
                      </select>
                    </label>
                    <button className="btn min-h-11">{pick(GROUP_COURSE_COPY.save, lang)}</button>
                    <p id={`gc-${c.id}`} className="sans w-full max-w-[52ch] text-micro text-[var(--ink-soft)]">{pick(GROUP_COURSE_COPY.changeHint, lang)}</p>
                  </form>
                </details>}
              </div>
            )}
            {members.length === 0 ? (
              <p className="well mt-5 p-4 text-ui text-[var(--ink-soft)]">{pick(COPY.empty, lang)}</p>
            ) : (
              <>
                <div className="mt-5 flex items-center gap-3">
                  <div className="bar flex-1" role="img" aria-label={fill(tx('progressOf'), { d: doneCount, t: members.length * units.length, units: pick(course.units, lang) })}><span style={{ width: `${pct}%` }} /></div>
                  <span className="sans text-micro font-medium text-[var(--ink-soft)]" aria-hidden="true">{pct}%</span>
                </div>
                <ProgressGrid units={units} members={members} unitWord={pick(course.unit, lang)} personLabel={tx('person')} keyLabel={tx('key')} doneLabel={tx('done')} notDoneLabel={tx('notDone')} />
              </>
            )}
            {(me.role === 'admin' || !c.coleads) && (
              <form action={archiveCohortAction.bind(null, c.id, !c.archived)} className="mt-4">
                <button className="btn btn-ghost btn-sm">{c.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />} {c.archived ? pick(COPY.reopen, lang) : pick(COPY.archive, lang)}</button>
              </form>
            )}
          </section>
        );
      })}
    </div>
  );
}

/**
 * Who has marked which session or lesson done: one column per unit in course order, banded by unit
 * (A to D) or part (Observe, Law...). The name column stays put while the grid scrolls sideways.
 * A band too narrow for its title shows the badge, and the title is in the key under the grid.
 */
function ProgressGrid({ units, members, unitWord, personLabel, keyLabel, doneLabel, notDoneLabel }: { units: GroupUnit[]; members: MemberProgress[]; unitWord: string; personLabel: string; keyLabel: string; doneLabel: string; notDoneLabel: string }) {
  const bands = gridBands(units);
  const keyed = bands.filter((b) => !b.inHeader);
  return (
    <>
      {/* relative: the sr-only column names are absolutely positioned, and must stay inside the scroller. */}
      <div className="well relative mt-4 overflow-x-auto p-2" tabIndex={0} role="region" aria-label={personLabel}>
        <table className="group-grid sans w-full border-collapse text-small">
          <thead>
            <tr>
              <td className="grid-sticky sticky -left-2 z-[1]" />
              {bands.map((b, i) => (
                // A title too long for its band's columns is in the key under the grid; here it is read out.
                <th key={`${b.id}-${i}`} scope="colgroup" colSpan={b.span} className="max-w-0 border-l border-[var(--rule)] px-1.5 pb-1.5 text-left align-top text-micro font-medium leading-snug text-[var(--ink-soft)] [overflow-wrap:anywhere]">
                  <span className="mono block text-[var(--accent-ink)]">{b.badge}</span>
                  {b.inHeader ? <span className="block">{b.title}</span> : <span className="sr-only">{b.title}</span>}
                </th>
              ))}
            </tr>
            <tr>
              <th scope="col" className="grid-sticky sticky -left-2 z-[1] px-3 py-2 text-left text-micro font-medium text-[var(--faint)]">{personLabel}</th>
              {units.map((u) => (
                <th key={u.n} scope="col" className="w-9 min-w-9 text-center text-micro font-medium text-[var(--faint)]" title={u.title}>
                  <span aria-hidden="true">{u.pos}</span>
                  <span className="sr-only">{unitWord} {u.pos}: {u.title}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.user_id} className="border-t border-[var(--rule)]">
                <th scope="row" className="grid-sticky sticky -left-2 z-[1] whitespace-nowrap px-3 py-2.5 text-left font-medium">{m.name}</th>
                {units.map((u) => (
                  <td key={u.n} className="text-center">
                    {m.done.includes(u.n) ? (
                      <span role="img" className="mx-auto grid h-6 w-6 place-items-center rounded-md bg-[var(--ok)] text-[var(--paper)]" aria-label={`${unitWord} ${u.pos}: ${doneLabel}`}><Check size={13} strokeWidth={3} /></span>
                    ) : (
                      <span role="img" className="mx-auto block h-6 w-6 rounded-md bg-[var(--glass-inner-2)] ring-1 ring-inset ring-[var(--rule)]" aria-label={`${unitWord} ${u.pos}: ${notDoneLabel}`} />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {keyed.length > 0 && (
        // The key: the badge and full title of every band whose title didn't fit over its columns.
        <dl className="group-grid-key sans mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1 text-micro text-[var(--ink-soft)]" aria-label={keyLabel}>
          {keyed.map((b, i) => (
            <div key={`${b.id}-${i}`} className="flex items-baseline gap-1.5">
              <dt className="mono font-medium text-[var(--accent-ink)]">{b.badge}</dt>
              <dd className="m-0">{b.title}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}
