import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, BookOpen, Check, Clock, HeartHandshake, MessagesSquare, Printer, Sprout } from 'lucide-react';
import { requireGroupLeader } from '@/lib/session';
import { getDb } from '@/lib/db';
import { cohortProgress, getCohort, groupRole } from '@/lib/cohorts';
import { GROUP_COURSES, isStudyCourse, suggestedUnitIndex } from '@/lib/group-course';
import { GROUP_COURSE_COPY, MOVE_NAMES } from '@/lib/group-course-copy';
import { groupUnits } from '@/lib/group-units';
import { MOVES } from '@/lib/study';
import { getLang } from '@/lib/lang';
import { pick, type UiCopy } from '@/lib/i18n';
import { fill } from '@/lib/index-filter';
import { PageHeader } from '@/components/ui';
import { lhref } from '@/lib/lang-url';

/**
 * "This week" for one group: pick the session or lesson the group meets on, and get what the leader
 * needs for it. For On Its Own Terms: the lesson's place in the four steps, the leader note
 * for its part, and the lesson's own notebook questions to talk through. For Come and See: the
 * session's question, passage and practice, and the way into its facilitator guide. Who has marked
 * it done is the same thing the groups grid already shows the leader, and nothing more.
 */

const C = {
  dek: {
    en: 'Choose what the group meets on. Before the night, do it yourself first; then use this page to plan the conversation.',
    es: 'Elige con qué se reúne el grupo. Antes de la noche, hazlo tú primero; luego usa esta página para preparar la conversación.',
    pt: 'Escolha com o que o grupo vai se reunir. Antes do encontro, faça você primeiro; depois use esta página para preparar a conversa.',
  },
  back: { en: 'Groups', es: 'Grupos', pt: 'Grupos' },
  pick: { en: 'Meeting on', es: 'Se reúnen con', pt: 'O encontro é sobre' },
  show: { en: 'Show', es: 'Mostrar', pt: 'Mostrar' },
  suggested: { en: 'suggested', es: 'sugerida', pt: 'sugerida' },
  prev: { en: 'Previous', es: 'Anterior', pt: 'Anterior' },
  next: { en: 'Next', es: 'Siguiente', pt: 'Próxima' },
  ofCourse: { en: '{pos} of {total}', es: '{pos} de {total}', pt: '{pos} de {total}' },
  example: { en: 'Worked example', es: 'Ejemplo resuelto', pt: 'Exemplo resolvido' },
  passage: { en: 'Passage', es: 'Pasaje', pt: 'Passagem' },
  minutes: { en: '{n} min to read', es: '{n} min de lectura', pt: '{n} min de leitura' },
  steps: { en: 'Where this lesson sits in the method', es: 'Dónde está esta lección en el método', pt: 'Onde esta lição fica no método' },
  thisStep: { en: 'this lesson', es: 'esta lección', pt: 'esta lição' },
  allSteps: { en: 'This lesson walks all four steps on one passage.', es: 'Esta lección recorre los cuatro pasos sobre un solo pasaje.', pt: 'Esta lição percorre os quatro passos numa só passagem.' },
  beforeSteps: { en: 'Before the four steps: why read slowly, and choosing a passage.', es: 'Antes de los cuatro pasos: por qué leer despacio, y elegir un pasaje.', pt: 'Antes dos quatro passos: por que ler devagar, e escolher uma passagem.' },
  note: { en: 'A note for leaders', es: 'Una nota para quien dirige', pt: 'Uma nota para quem conduz' },
  talk: { en: 'Talk it through', es: 'Para conversar', pt: 'Para conversar' },
  talkHint: {
    en: 'These are the lesson’s own notebook questions. Pick two or three. Invite answers; nobody has to share what they wrote.',
    es: 'Son las preguntas del cuaderno de la propia lección. Elige dos o tres. Invita a responder; nadie tiene que compartir lo que escribió.',
    pt: 'São as perguntas do caderno da própria lição. Escolha duas ou três. Convide a responder; ninguém precisa compartilhar o que escreveu.',
  },
  open: { en: 'The question', es: 'La pregunta', pt: 'A pergunta' },
  openLesson: { en: 'Open the lesson', es: 'Abrir la lección', pt: 'Abrir a lição' },
  openSession: { en: 'Open the session and its facilitator guide', es: 'Abrir la sesión y su guía para facilitadores', pt: 'Abrir a sessão e o guia do facilitador' },
  runSheet: { en: 'Run sheet', es: 'Hoja de la noche', pt: 'Roteiro da noite' },
  kit: { en: 'Group night kit', es: 'Kit de la noche de grupo', pt: 'Kit da noite de grupo' },
  practice: { en: 'This week’s practice', es: 'La práctica de esta semana', pt: 'A prática desta semana' },
  who: { en: 'Marked done', es: 'Marcada como hecha', pt: 'Marcada como feita' },
  whoNone: { en: 'Nobody has marked it done yet.', es: 'Nadie la ha marcado como hecha todavía.', pt: 'Ninguém marcou como feita ainda.' },
  whoEmpty: { en: 'Nobody has joined yet.', es: 'Nadie se ha unido todavía.', pt: 'Ninguém entrou ainda.' },
  whoCount: { en: '{d} of {t}', es: '{d} de {t}', pt: '{d} de {t}' },
  whoPrivate: {
    en: 'Only whether each person marked it done. Never their notes or notebook.',
    es: 'Solo si cada persona la marcó como hecha. Nunca sus notas ni su cuaderno.',
    pt: 'Só se cada pessoa marcou como feita. Nunca as notas nem o caderno.',
  },
  inEnglish: { en: 'In English for now', es: 'Por ahora en inglés', pt: 'Por enquanto em inglês' },
} as const satisfies UiCopy;

export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(GROUP_COURSE_COPY.thisWeek, await getLang()), robots: { index: false } };
}

export default async function GroupWeek({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ u?: string | string[] }> }) {
  const { id } = await params;
  const me = await requireGroupLeader(`/facilitate/groups/${id}/week`);
  const db = await getDb();
  // Only this group's leader, its co-leaders, or an admin. Another facilitator gets a 404.
  const ok = /^\d{1,9}$/.test(id) && !!(await groupRole(db, me, Number(id)));
  const cohort = ok ? await getCohort(db, Number(id)) : null;
  if (!cohort) notFound();
  const lang = await getLang();
  const c = (k: keyof typeof C) => pick(C[k], lang);
  const course = GROUP_COURSES[cohort.course];
  const units = groupUnits(cohort.course, lang);
  if (!units.length) notFound();
  const members = await cohortProgress(db, cohort.id, cohort.course);
  const today = new Date().toISOString().slice(0, 10);
  const suggested = suggestedUnitIndex(units, members, cohort.starts_on, today);
  const asked = Number([(await searchParams).u].flat()[0]);
  const at = units.findIndex((u) => u.n === asked);
  const i = at === -1 ? suggested : at;
  const unit = units[i];
  const prev = units[i - 1];
  const next = units[i + 1];
  const unitWord = pick(course.unit, lang);
  const isStudy = isStudyCourse(cohort.course);
  const base = `/facilitate/groups/${cohort.id}/week`;
  const doneBy = members.filter((m) => m.done.includes(unit.n));
  const sections = units.reduce<{ title: string; badge: string; items: typeof units }[]>((acc, u) => {
    const last = acc[acc.length - 1];
    if (last && last.title === u.section.title) last.items.push(u);
    else acc.push({ title: u.section.title, badge: u.section.badge, items: [u] });
    return acc;
  }, []);
  const label = (u: (typeof units)[number]) => `${unitWord} ${u.pos}`;

  return (
    <div className="shell pb-12">
      <PageHeader
        crumb={{ href: lhref(lang, '/facilitate/groups'), label: c('back') }}
        kicker={`${cohort.name} · ${pick(course.name, lang)}`}
        title={pick(GROUP_COURSE_COPY.thisWeek, lang)}
        dek={c('dek')}
      />

      {/* The picker: a plain GET form, so it works before any script loads. */}
      <form method="get" action={base} className="paper rise rise-1 mt-8 flex flex-wrap items-end gap-3 p-4 sm:p-5" data-week-picker>
        <label className="field !mb-0 min-w-0 flex-1 basis-64">
          <span>{c('pick')}</span>
          <select name="u" defaultValue={String(unit.n)} className="input min-h-11">
            {sections.map((s) => (
              <optgroup key={`${s.badge}-${s.title}`} label={`${s.badge} · ${s.title}`}>
                {s.items.map((u) => (
                  <option key={u.n} value={u.n}>
                    {label(u)}: {u.title}{units.indexOf(u) === suggested ? ` (${c('suggested')})` : ''}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <button className="btn min-h-11">{c('show')}</button>
      </form>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8">
        <article className="paper rise rise-2 p-5 sm:p-8" aria-labelledby="unit-h" data-unit={unit.key}>
          <p className="kicker flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="kicker-accent">{label(unit)}</span>
            <span aria-hidden="true" className="text-[var(--rule-strong)]">·</span>
            <span>{unit.section.badge} {unit.section.title}</span>
            <span aria-hidden="true" className="text-[var(--rule-strong)]">·</span>
            <span>{fill(c('ofCourse'), { pos: unit.pos, total: units.length })}</span>
            {!unit.translated && lang !== 'en' && <span className="pill">{c('inEnglish')}</span>}
          </p>
          <h2 id="unit-h" className="mt-3 text-heading font-medium leading-[1.1] tracking-[-.015em] text-balance">{unit.title}</h2>

          <div className="mt-5 border-l-2 border-[var(--accent)] pl-4">
            <p className="kicker">{c('open')}</p>
            <p className="mt-1 text-title italic leading-snug">{unit.question}</p>
          </div>

          <p className="sans mt-5 flex flex-wrap gap-x-5 gap-y-2 text-small text-[var(--ink-soft)]">
            {unit.passage && (
              <span className="inline-flex items-center gap-1.5"><BookOpen size={14} aria-hidden="true" /> {isStudy ? c('example') : c('passage')}: <span className="font-medium text-[var(--ink)]">{unit.passage}</span></span>
            )}
            <span className="inline-flex items-center gap-1.5"><Clock size={14} aria-hidden="true" /> {fill(c('minutes'), { n: unit.minutes })}</span>
          </p>

          {isStudy && (
            <section className="mt-7" aria-labelledby="steps-h">
              <h3 id="steps-h" className="kicker">{c('steps')}</h3>
              <ol className="week-steps mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {MOVES.map((m, k) => {
                  const here = unit.moves.includes(m);
                  return (
                    <li key={m} className={`week-step well flex min-h-11 items-center gap-2.5 px-3 py-2.5 ${here ? 'is-here' : ''}`} aria-current={here ? 'step' : undefined}>
                      <span aria-hidden="true" className="week-step-n mono grid h-6 w-6 shrink-0 place-items-center rounded-full text-micro font-semibold">{k + 1}</span>
                      <span className="sans min-w-0 text-small font-medium leading-tight">
                        {pick(MOVE_NAMES[m], lang)}
                        {here && unit.moves.length < 4 && <span className="block text-micro font-normal text-[var(--accent-ink)]">{c('thisStep')}</span>}
                      </span>
                    </li>
                  );
                })}
              </ol>
              {unit.moves.length === 4 && <p className="sans mt-2 text-small text-[var(--ink-soft)]">{c('allSteps')}</p>}
              {unit.moves.length === 0 && <p className="sans mt-2 text-small text-[var(--ink-soft)]">{c('beforeSteps')}</p>}
            </section>
          )}

          {isStudy && unit.leaderNote && (
            <aside className="well mt-7 flex gap-3 p-4 sm:p-5" aria-labelledby="note-h">
              <HeartHandshake size={19} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--accent)]" />
              <div>
                <h3 id="note-h" className="kicker">{c('note')} · {unit.section.title}</h3>
                <p className="mt-1.5 text-ui leading-relaxed">{unit.leaderNote}</p>
              </div>
            </aside>
          )}

          {isStudy && unit.prompts.length > 0 && (
            <section className="mt-8" aria-labelledby="talk-h">
              <h3 id="talk-h" className="flex items-center gap-2 text-title font-medium"><MessagesSquare size={18} aria-hidden="true" className="text-[var(--accent)]" /> {c('talk')}</h3>
              <p className="sans mt-1 text-small text-[var(--ink-soft)]">{c('talkHint')}</p>
              <ol className="week-prompts mt-4 grid gap-3">
                {unit.prompts.map((p, k) => (
                  <li key={k} className="flex gap-3">
                    <span aria-hidden="true" className="mono mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-micro font-semibold text-[var(--accent-ink)]">{k + 1}</span>
                    <span className="min-w-0">
                      <span className="block font-medium leading-snug">{p.q}</span>
                      {p.hint && <span className="sans mt-0.5 block text-small leading-snug text-[var(--ink-soft)]">{p.hint}</span>}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {!isStudy && unit.practice && (
            <section className="well mt-7 flex gap-3 p-4 sm:p-5" aria-labelledby="practice-h">
              <Sprout size={19} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--accent)]" />
              <div>
                <h3 id="practice-h" className="kicker">{c('practice')}</h3>
                <p className="mt-1.5 text-ui leading-relaxed">{unit.practice}</p>
              </div>
            </section>
          )}

          <p className="mt-8 flex flex-wrap gap-2">
            <Link href={lhref(lang, unit.href)} className="btn">
              {isStudy ? c('openLesson') : c('openSession')} <ArrowRight size={15} aria-hidden="true" />
            </Link>
            {!isStudy && (
              <Link href={lhref(lang, '/facilitate/group-kit/run-sheet')} className="btn btn-ghost min-h-11"><Printer size={15} aria-hidden="true" /> {c('runSheet')}</Link>
            )}
            <Link href={lhref(lang, '/facilitate/group-kit')} className="btn btn-ghost min-h-11">{c('kit')}</Link>
          </p>

          <nav className="mt-8 grid grid-cols-2 gap-3 border-t border-[var(--rule)] pt-5" aria-label={pick(course.units, lang)}>
            {prev ? (
              <Link href={lhref(lang, `${base}?u=${prev.n}`)} className="group flex min-h-11 flex-col justify-center text-[var(--ink)]">
                <span className="sans inline-flex items-center gap-1 text-micro text-[var(--ink-soft)]"><ArrowLeft size={13} aria-hidden="true" /> {c('prev')}</span>
                <span className="line-clamp-2 text-small font-medium group-hover:text-[var(--accent-ink)]">{label(prev)}: {prev.title}</span>
              </Link>
            ) : <span />}
            {next && (
              <Link href={lhref(lang, `${base}?u=${next.n}`)} className="group flex min-h-11 flex-col items-end justify-center text-right text-[var(--ink)]">
                <span className="sans inline-flex items-center gap-1 text-micro text-[var(--ink-soft)]">{c('next')} <ArrowRight size={13} aria-hidden="true" /></span>
                <span className="line-clamp-2 text-small font-medium group-hover:text-[var(--accent-ink)]">{label(next)}: {next.title}</span>
              </Link>
            )}
          </nav>
        </article>

        <aside className="paper rise rise-3 h-fit p-5 sm:p-6" aria-labelledby="who-h">
          <h2 id="who-h" className="kicker flex items-center justify-between gap-2">
            <span>{c('who')}</span>
            {members.length > 0 && <span className="pill pill-ok">{fill(c('whoCount'), { d: doneBy.length, t: members.length })}</span>}
          </h2>
          {members.length === 0 ? (
            <p className="sans mt-3 text-small text-[var(--ink-soft)]">{c('whoEmpty')}</p>
          ) : (
            <ul className="mt-3 grid gap-1.5">
              {members.map((m) => {
                const done = m.done.includes(unit.n);
                return (
                  <li key={m.user_id} className="flex items-center gap-2.5 text-ui">
                    {done ? (
                      <span role="img" aria-label={pick(C.who, lang)} className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[var(--ok)] text-[var(--paper)]"><Check size={12} strokeWidth={3} /></span>
                    ) : (
                      <span aria-hidden="true" className="h-5 w-5 shrink-0 rounded-md bg-[var(--glass-inner-2)] ring-1 ring-inset ring-[var(--rule)]" />
                    )}
                    <span className={done ? '' : 'text-[var(--ink-soft)]'}>{m.name}</span>
                  </li>
                );
              })}
            </ul>
          )}
          {members.length > 0 && doneBy.length === 0 && <p className="sans mt-3 text-small text-[var(--ink-soft)]">{c('whoNone')}</p>}
          <p className="sans mt-4 border-t border-[var(--rule)] pt-3 text-micro leading-snug text-[var(--faint)]">{c('whoPrivate')}</p>
        </aside>
      </div>
    </div>
  );
}

