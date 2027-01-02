import Link from 'next/link';
import { ArrowRight, Check, Clock, Flag, LockKeyhole, NotebookPen, Sprout } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import type { PathState } from '@/lib/learner-home';
import type { Photo } from '@/lib/photos';
import { PhotoFrame } from '@/components/photo';
import { ProgressRing } from '@/components/ui';
import { lhref } from '@/lib/lang-url';

/**
 * A course as one path (/course and /study): each part a band with its title, question and how
 * much of it is done; each session or lesson a stop on one continuous line. Members see done /
 * here / next / ahead; visitors see plain numbered stops with a gentle "free account" marker on
 * the ones that need an account. The current stop opens wide with its question, time, practice and
 * the one Continue (or Begin) button; the rest are compact rows. The path ends at a finish card.
 *
 * State is always in words (visible, or screen-reader text for "not started"), never colour alone.
 */

export interface PathStop {
  /** The item's id (anchors, data-stop). */
  n: number;
  /** The number readers see, when it isn't `n` (a study lesson's place in the course). */
  num?: number;
  /** A short marker before the title: the step a kind-of-writing lesson walks ("Step 2 · Investigate"). */
  tag?: string;
  href: string;
  title: string;
  question: string;
  state: PathState;
  /** A visitor can't open this one without a free account (src/lib/access.ts). */
  locked: boolean;
  /** On a Spanish or Portuguese page, the title is still English. */
  inEnglish?: string;
  /** Shown on the open stop only: how long it takes, when known. */
  time?: string;
  /** A member has tried this session's practice at least once (read vs practised, F104). */
  practised?: boolean;
  /** Shown on the open stop only: this week's practice (course) or the notebook step (study). */
  practice?: { label: string; text: string; href?: string; linkLabel?: string; icon?: 'sprout' | 'notebook' };
}

export interface PathPart {
  id: string;
  badge: string;
  title: string;
  question: string;
  stops: PathStop[];
}

/** A course (sessions), a study course (lessons), or a short track (steps), such as the leaders' first night. */
export type PathKind = 'course' | 'study' | 'track';

const L = {
  session: { en: 'Session', es: 'Sesión', pt: 'Sessão' },
  lesson: { en: 'Lesson', es: 'Lección', pt: 'Lição' },
  step: { en: 'Step', es: 'Paso', pt: 'Passo' },
  steps: { en: 'steps', es: 'pasos', pt: 'passos' },
  stepOne: { en: 'step', es: 'paso', pt: 'passo' },
  sessions: { en: 'sessions', es: 'sesiones', pt: 'sessões' },
  lessons: { en: 'lessons', es: 'lecciones', pt: 'lições' },
  lessonOne: { en: 'lesson', es: 'lección', pt: 'lição' },
  part: { en: 'Part', es: 'Parte', pt: 'Parte' },
  of: { en: 'of', es: 'de', pt: 'de' },
  doneCount: { en: 'done', es: 'hechas', pt: 'feitas' },
  done: { en: 'Done', es: 'Hecha', pt: 'Feita' },
  here: { en: 'You are here', es: 'Estás aquí', pt: 'Você está aqui' },
  next: { en: 'Up next', es: 'Lo siguiente', pt: 'A seguir' },
  ahead: { en: 'not started', es: 'sin empezar', pt: 'não começada' },
  startHere: { en: 'Start here', es: 'Empieza aquí', pt: 'Comece aqui' },
  openToAll: { en: 'Open to everyone, no account needed.', es: 'Abierta para todos, sin cuenta.', pt: 'Aberta a todos, sem conta.' },
  begin: { en: 'Begin', es: 'Empieza', pt: 'Comece' },
  continue: { en: 'Continue', es: 'Continúa', pt: 'Continue' },
  freeAccount: { en: 'Free account', es: 'Cuenta gratis', pt: 'Conta grátis' },
  freeAccountSr: { en: 'opens with a free account', es: 'se abre con una cuenta gratis', pt: 'abre com uma conta grátis' },
  finishKicker: { en: 'The end of the path', es: 'El final del camino', pt: 'O fim do caminho' },
  finished: { en: 'You walked the whole path', es: 'Recorriste todo el camino', pt: 'Você percorreu todo o caminho' },
  practised: { en: 'Practice tried', es: 'Práctica probada', pt: 'Prática experimentada' },
} satisfies Record<string, Record<Lang, string>>;

const pad = (n: number) => String(n).padStart(2, '0');
const shown = (s: PathStop) => s.num ?? s.n;

/** "2 of 4 done": the visible count on each part band. */
export const partCount = (done: number, total: number, lang: Lang) => `${done} ${pick(L.of, lang)} ${total} ${pick(L.doneCount, lang)}`;

function Node({ stop, member, size = 'sm' }: { stop: PathStop; member: boolean; size?: 'sm' | 'lg' }) {
  const s = member ? stop.state : stop.state === 'here' ? 'here' : 'ahead';
  const tone =
    s === 'done'
      ? 'border-transparent bg-[var(--ok)] text-[var(--paper)]'
      : s === 'here'
        ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)] journey-next'
        : s === 'next'
          ? 'border-[var(--accent)] bg-[var(--paper)] text-[var(--accent-ink)]'
          : 'border-[var(--rule-strong)] bg-[var(--paper)] text-[var(--ink-soft)] group-hover:border-[var(--accent)] group-hover:text-[var(--accent-ink)]';
  const dim = size === 'lg' ? 'h-11 w-11 text-small' : 'h-9 w-9 text-micro';
  return (
    <span aria-hidden="true" className={`path-node sans relative z-[1] mx-auto grid shrink-0 place-items-center rounded-full border-2 font-semibold transition-[transform,border-color,color] duration-300 group-hover:scale-105 ${dim} ${tone}`}>
      {s === 'done' ? <Check size={size === 'lg' ? 18 : 15} strokeWidth={3} /> : pad(shown(stop))}
    </span>
  );
}

function Practised({ stop, member, lang }: { stop: PathStop; member: boolean; lang: Lang }) {
  if (!member || !stop.practised) return null;
  return (
    <span className="pill pill-practised shrink-0" data-practised="">
      <Sprout size={12} aria-hidden="true" /> {pick(L.practised, lang)}
    </span>
  );
}

function StateMark({ stop, member, lang, quiet }: { stop: PathStop; member: boolean; lang: Lang; quiet?: boolean }) {
  const mark = <StateOnly stop={stop} member={member} lang={lang} quiet={quiet} />;
  if (!member || !stop.practised) return mark;
  return (
    <span className="flex flex-wrap items-center gap-1.5 sm:justify-end">
      {mark}
      <Practised stop={stop} member={member} lang={lang} />
    </span>
  );
}

function StateOnly({ stop, member, lang, quiet }: { stop: PathStop; member: boolean; lang: Lang; quiet?: boolean }) {
  if (!member) {
    if (!stop.locked) return null;
    return (
      <span className="path-lock sans inline-flex shrink-0 items-center gap-1.5 text-micro font-medium text-[var(--faint)]">
        <LockKeyhole size={13} aria-hidden="true" />
        <span className={quiet ? 'sr-only' : ''}>{pick(L.freeAccount, lang)}</span>
        <span className="sr-only">, {pick(L.freeAccountSr, lang)}</span>
      </span>
    );
  }
  if (stop.state === 'done')
    return (
      <span className="pill pill-ok shrink-0">
        <Check size={12} strokeWidth={3} aria-hidden="true" /> {pick(L.done, lang)}
      </span>
    );
  if (stop.state === 'next') return <span className="pill pill-accent shrink-0">{pick(L.next, lang)}</span>;
  return <span className="sr-only">, {pick(L.ahead, lang)}</span>;
}

function Rail({ done, from, to }: { done?: boolean; from?: 'badge'; to?: 'node' }) {
  return <span aria-hidden="true" className={`path-seg${done ? ' is-done' : ''}${from ? ` from-${from}` : ''}${to ? ` to-${to}` : ''}`} />;
}

export function OpenStop({ stop, kind, member, started, lang, drop }: { stop: PathStop; kind: PathKind; member: boolean; started: boolean; lang: Lang; drop?: Record<string, string | number> }) {
  const unit = pick(kind === 'course' ? L.session : kind === 'track' ? L.step : L.lesson, lang);
  const cta = member && started ? pick(L.continue, lang) : pick(L.begin, lang);
  const PIcon = stop.practice?.icon === 'notebook' ? NotebookPen : Sprout;
  return (
    <li id={`stop-${stop.n}`} data-stop={stop.n} data-state="here" {...drop} className="path-row relative grid grid-cols-[44px_minmax(0,1fr)] gap-x-3 py-3 sm:gap-x-4">
      <Rail />
      <div className="pt-5">
        <Node stop={stop} member={member} size="lg" />
      </div>
      <article className="path-open glass-strong rounded-surface p-5 sm:p-7" aria-labelledby={`stop-${stop.n}-h`}>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] xl:gap-8">
          <div className="min-w-0">
            <p className="kicker kicker-accent">
              {member && started ? pick(L.here, lang) : pick(L.startHere, lang)} <span className="text-[var(--faint)]">·</span> {unit} {shown(stop)}
            </p>
            {stop.tag && <p className="path-tag sans mt-2 text-micro font-semibold uppercase tracking-[.1em] text-[var(--ink-soft)]">{stop.tag}</p>}
            <h3 id={`stop-${stop.n}-h`} className="mt-2 text-heading font-medium leading-[1.12] tracking-[-.012em] text-balance">
              {stop.title}
              {stop.inEnglish && (
                <>
                  <span aria-hidden="true" title={stop.inEnglish} className="lang-chip ml-2 align-middle">EN</span>
                  <span className="sr-only"> ({stop.inEnglish})</span>
                </>
              )}
            </h3>
            <p className="mt-2.5 max-w-[52ch] text-title italic leading-snug text-[var(--ink-soft)]">{stop.question}</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Link href={lhref(lang, stop.href)} className="btn" aria-current={member ? 'step' : undefined}>
                {cta}
                <span className="sr-only">: {unit} {shown(stop)}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              {stop.time && (
                <span className="sans inline-flex items-center gap-1.5 text-small text-[var(--ink-soft)]">
                  <Clock size={14} aria-hidden="true" className="text-[var(--faint)]" /> {stop.time}
                </span>
              )}
              {!member && !stop.locked && <span className="sans text-small text-[var(--ink-soft)]">{pick(L.openToAll, lang)}</span>}
              <Practised stop={stop} member={member} lang={lang} />
            </div>
          </div>
          {stop.practice && (
            <aside className="path-practice well self-start p-4 sm:p-5" aria-label={stop.practice.label}>
              <p className="kicker flex items-center gap-2 !text-[var(--ok)]">
                <PIcon size={14} aria-hidden="true" /> {stop.practice.label}
              </p>
              <p className="mt-2 text-ui leading-relaxed">{stop.practice.text}</p>
              {stop.practice.href && stop.practice.linkLabel && (
                <Link href={lhref(lang, stop.practice.href)} className="sans mt-2 inline-flex min-h-11 items-center gap-1 text-small font-medium">
                  {stop.practice.linkLabel} <ArrowRight size={13} aria-hidden="true" />
                </Link>
              )}
            </aside>
          )}
        </div>
      </article>
    </li>
  );
}

/** `drop`: what makes the row a piece of glass on a strand (components/land). */
export function Stop({ stop, kind, member, lang, quiet, drop }: { stop: PathStop; kind: PathKind; member: boolean; lang: Lang; quiet?: boolean; drop?: Record<string, string | number> }) {
  const unit = pick(kind === 'course' ? L.session : kind === 'track' ? L.step : L.lesson, lang);
  return (
    <li id={`stop-${stop.n}`} data-stop={stop.n} data-state={member ? stop.state : stop.locked ? 'locked' : 'open'} {...drop} className="path-row relative">
      <Rail done={member && stop.state === 'done'} />
      <Link href={lhref(lang, stop.href)} className="path-link group grid grid-cols-[44px_minmax(0,1fr)] items-start gap-x-3 rounded-control py-2.5 pr-2 text-[var(--ink)] sm:gap-x-4 sm:pr-3">
        <Node stop={stop} member={member} />
        <span className="flex min-w-0 flex-col items-start gap-1.5 pt-0.5 sm:flex-row sm:gap-3">
          <span className="min-w-0 flex-1">
            <span className="sr-only">{unit} {shown(stop)}: </span>
            {stop.tag && <span className="path-tag sans mb-0.5 block text-micro font-semibold uppercase tracking-[.1em] text-[var(--ink-soft)]">{stop.tag}</span>}
            <span className={`block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)] ${member && stop.state === 'done' ? 'text-[var(--ink-soft)]' : ''}`}>
              {stop.title}
              {stop.inEnglish && (
                <>
                  <span aria-hidden="true" title={stop.inEnglish} className="lang-chip ml-2">EN</span>
                  <span className="sr-only"> ({stop.inEnglish})</span>
                </>
              )}
            </span>
            <span className="path-q mt-0.5 block text-ui italic leading-snug text-[var(--ink-soft)]">{stop.question}</span>
          </span>
          <span className="sm:pt-1">
            <StateMark stop={stop} member={member} lang={lang} quiet={quiet} />
          </span>
        </span>
      </Link>
    </li>
  );
}

export function CoursePath({
  kind,
  parts,
  member,
  lang,
  label,
  finish,
}: {
  kind: PathKind;
  parts: PathPart[];
  member: boolean;
  lang: Lang;
  /** The path's accessible name ("The course, session by session"). */
  label: string;
  finish: { href: string; title: string; body: string };
}) {
  const all = parts.flatMap((p) => p.stops);
  const started = all.some((s) => s.state === 'done');
  // A visitor's lock marker says "Free account" once, on the first stop that needs one; the rest show the lock.
  const firstLocked = member ? undefined : all.find((s) => s.locked)?.n;
  const allDone = member && all.length > 0 && all.every((s) => s.state === 'done');
  const unitPlural = (n: number) =>
    kind === 'course' ? pick(L.sessions, lang) : kind === 'track' ? pick(n === 1 ? L.stepOne : L.steps, lang) : n === 1 ? pick(L.lessonOne, lang) : pick(L.lessons, lang);

  return (
    <nav aria-label={label} className="course-path">
      <ol className="m-0 list-none p-0">
        {parts.map((part, pi) => {
          const doneN = part.stops.filter((s) => s.state === 'done').length;
          const total = part.stops.length;
          const firstDone = member && part.stops[0]?.state === 'done';
          return (
            <li key={part.id} className="path-part" data-part={part.id}>
              <div className={`path-band relative grid grid-cols-[44px_minmax(0,1fr)] items-start gap-x-3 sm:gap-x-4 ${pi === 0 ? 'pb-3' : 'pb-3 pt-9'}`}>
                <Rail done={firstDone} from={pi === 0 ? 'badge' : undefined} />
                <span aria-hidden="true" className="path-badge sans relative z-[1] mx-auto grid h-11 w-11 place-items-center rounded-control bg-gradient-to-br from-[var(--accent)] to-[var(--gold)] text-body font-semibold text-[var(--on-accent)] shadow-[0_8px_20px_-8px_var(--accent-glow)]">
                  {part.badge}
                </span>
                <div className="flex min-w-0 flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-[var(--rule)] pb-3">
                  <div className="min-w-0">
                    <p className="sans text-micro font-medium text-[var(--faint)]">
                      {parts.length > 1 && `${pick(L.part, lang)} ${part.badge} · `}{total} {unitPlural(total)}
                    </p>
                    <h2 id={`part-${part.id}`} className="mt-0.5 text-title font-medium leading-tight">{part.title}</h2>
                    <p className="text-ui italic leading-snug text-[var(--ink-soft)]">{part.question}</p>
                  </div>
                  {member && (
                    <p className="path-count sans m-0 flex items-center gap-2.5 text-micro font-medium text-[var(--ink-soft)]">
                      <span>{partCount(doneN, total, lang)}</span>
                      <span aria-hidden="true" className="relative block h-1.5 w-16 overflow-hidden rounded-full bg-[var(--rule)]">
                        <span className="path-bar absolute inset-y-0 left-0 rounded-full bg-[var(--ok)]" style={{ width: `${total ? (doneN / total) * 100 : 0}%` }} />
                      </span>
                    </p>
                  )}
                </div>
              </div>
              <ol className="m-0 list-none p-0" aria-labelledby={`part-${part.id}`}>
                {part.stops.map((s) =>
                  s.state === 'here' ? (
                    <OpenStop key={s.n} stop={s} kind={kind} member={member} started={started} lang={lang} />
                  ) : (
                    <Stop key={s.n} stop={s} kind={kind} member={member} lang={lang} quiet={s.n !== firstLocked} />
                  ),
                )}
              </ol>
            </li>
          );
        })}
        <li className="path-row path-finish relative grid grid-cols-[44px_minmax(0,1fr)] gap-x-3 pt-6 sm:gap-x-4">
          <Rail done={allDone} to="node" />
          <span aria-hidden="true" className={`relative z-[1] mx-auto mt-4 grid h-11 w-11 place-items-center rounded-full border-2 ${allDone ? 'border-transparent bg-[var(--ok)] text-[var(--paper)]' : 'border-[var(--gold)] bg-[var(--paper)] text-[var(--gold)]'}`}>
            <Flag size={18} />
          </span>
          <Link href={lhref(lang, finish.href)} className={`path-finish-card paper lift group flex items-center gap-4 rounded-surface p-5 text-[var(--ink)] sm:p-6 ${allDone ? 'is-ready' : ''}`}>
            <span className="min-w-0 flex-1">
              <span className="kicker kicker-accent block">{allDone ? pick(L.finished, lang) : pick(L.finishKicker, lang)}</span>
              <span className="mt-1.5 block text-title font-medium leading-tight group-hover:text-[var(--accent-ink)]">{finish.title}</span>
              <span className="sans mt-1 block text-small leading-snug text-[var(--ink-soft)]">{finish.body}</span>
            </span>
            <ArrowRight size={20} aria-hidden="true" className="shrink-0 text-[var(--accent)] transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </li>
      </ol>
    </nav>
  );
}

/**
 * The course overview's hero, tightened so the path starts in the first screen: the title and a
 * short dek beside the photo plate, with a one-line summary (progress for members, the facts for
 * visitors) instead of a second call to action.
 */
export function PathHero({
  kicker,
  title,
  dek,
  dekShort,
  photo,
  position,
  lang,
  summary,
}: {
  kicker: React.ReactNode;
  title: string;
  dek: string;
  /** Phones get the one-sentence version so the first stop shows in the first screen. */
  dekShort: string;
  photo?: Photo;
  position?: string;
  lang: Lang;
  summary: React.ReactNode;
}) {
  return (
    <header className="path-hero grid gap-5 pt-7 sm:gap-7 sm:pt-10 md:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] md:gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:gap-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,29rem)]">
      <div className="rise flex min-w-0 flex-col justify-center">
        <p className="kicker kicker-accent">{kicker}</p>
        <h1 className="page-title path-title mt-2.5">{title}</h1>
        <p className="dek mt-3 !text-ui sm:hidden">{dekShort}</p>
        <p className="dek mt-4 !text-ui max-sm:hidden">{dek}</p>
        <div className="mt-5">{summary}</div>
      </div>
      <PhotoFrame photo={photo} lang={lang} position={position} priority quality={60} className="rise rise-2 h-[120px] !rounded-surface sm:h-[200px] md:h-full md:min-h-[260px] lg:min-h-[300px]" sizes="(min-width: 1024px) 460px, (min-width: 768px) 280px, 100vw" />
    </header>
  );
}

/** The hero's one-line summary: a member's progress, or a visitor's facts. */
export function PathSummary({ member, done, total, facts, progressLabel }: { member: boolean; done: number; total: number; facts: string[]; progressLabel: string }) {
  if (member)
    return (
      <div className="flex items-center gap-3.5">
        <span aria-hidden="true">
          <ProgressRing value={done} total={total} size={52} />
        </span>
        <p className="sans m-0 text-small leading-snug text-[var(--ink-soft)]">
          <span className="block text-ui font-semibold text-[var(--ink)]">{progressLabel}</span>
          {facts.join(' · ')}
        </p>
      </div>
    );
  return (
    <ul className="sans m-0 flex list-none flex-wrap gap-2 p-0">
      {facts.map((f) => (
        <li key={f} className="pill !py-1.5 !text-micro">{f}</li>
      ))}
    </ul>
  );
}
