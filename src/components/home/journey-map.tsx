import Link from 'next/link';
import { Check } from 'lucide-react';
import type { NodeState } from '@/lib/learner-home';
import { lhref } from '@/lib/lang-url';
import type { Lang } from '@/lib/i18n';

export interface MapPart {
  id: string;
  title: string;
  sessions: { n: number; title: string; state: NodeState }[];
}

export interface MapLabels {
  title: string;
  session: string;
  done: string;
  here: string;
  ahead: string;
  youAreHere: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * The course as one path through its four parts: every session a node (done, here, or ahead),
 * each linking to the session. One horizontal path on wide screens; a vertical rail with the
 * session titles on phones and tablets. State is in words as well as colour.
 */
export function JourneyMap({ parts, labels, lang = 'en' }: { parts: MapPart[]; labels: MapLabels; lang?: Lang }) {
  const stateWord = { done: labels.done, here: labels.here, ahead: labels.ahead } as const;
  const all = parts.flatMap((p) => p.sessions);
  const here = all.find((s) => s.state === 'here');
  const nodeClass = (state: NodeState) =>
    state === 'done'
      ? 'border-transparent bg-[var(--ok)] text-[var(--paper)]'
      : state === 'here'
        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)] journey-next'
        : 'border-[var(--rule-strong)] bg-[var(--glass-strong)] text-[var(--ink-soft)] group-hover:border-[var(--accent)] group-hover:text-[var(--accent-ink)]';
  const aria = (s: MapPart['sessions'][number]) => `${labels.session} ${s.n}: ${s.title}, ${stateWord[s.state]}`;

  return (
    <nav aria-label={labels.title} className="journey-map">
      {/* Wide screens: one path, A to D. */}
      <ol className="m-0 hidden list-none gap-0 p-0 lg:flex">
        {parts.map((p, pi) => {
          const doneN = p.sessions.filter((s) => s.state === 'done').length;
          return (
            <li key={p.id} className="min-w-0" style={{ flex: `${Math.max(p.sessions.length, 1.6)} 1 0` }}>
              <p className="sans mb-3 flex items-baseline gap-2 pr-3 text-small">
                <span className="mono text-micro font-semibold text-[var(--accent-ink)]">{p.id}</span>
                <span className="truncate text-[var(--ink-soft)]">{p.title}</span>
                <span className="mono ml-auto shrink-0 text-micro text-[var(--faint)]">{doneN}/{p.sessions.length}</span>
              </p>
              <ol className="m-0 flex list-none items-center p-0">
                {p.sessions.map((s, i) => {
                  const last = pi === parts.length - 1 && i === p.sessions.length - 1;
                  return (
                    <li key={s.n} className={`relative flex items-center ${last ? '' : 'flex-1'}`} data-session={s.n} data-state={s.state}>
                      <Link href={lhref(lang, `/course/${s.n}`)} aria-label={aria(s)} aria-current={s.state === 'here' ? 'step' : undefined} title={s.title} className="group relative z-[1] grid h-11 w-11 shrink-0 place-items-center rounded-full">
                        <span className={`sans grid h-10 w-10 place-items-center rounded-full border-2 text-micro font-semibold transition-transform duration-300 group-hover:scale-110 group-focus-visible:scale-110 ${nodeClass(s.state)}`}>
                          {s.state === 'done' ? <Check size={16} strokeWidth={3} aria-hidden="true" /> : pad(s.n)}
                        </span>
                      </Link>
                      {!last && <span aria-hidden="true" className={`mx-0.5 h-[3px] min-w-2 flex-1 rounded-full ${s.state === 'done' ? 'bg-[var(--ok)]' : 'bg-[var(--rule-strong)]'}`} />}
                    </li>
                  );
                })}
              </ol>
            </li>
          );
        })}
      </ol>

      {/* Phones and tablets: a vertical rail with each session's title. Two columns on tablets. */}
      <ol className="m-0 grid list-none gap-x-10 gap-y-6 p-0 md:grid-cols-2 lg:hidden">
        {parts.map((p) => {
          const doneN = p.sessions.filter((s) => s.state === 'done').length;
          return (
            <li key={p.id} className="min-w-0">
              <p className="sans mb-1 flex items-baseline gap-2 text-small">
                <span className="mono text-micro font-semibold text-[var(--accent-ink)]">{p.id}</span>
                <span className="truncate font-medium text-[var(--ink)]">{p.title}</span>
                <span className="mono ml-auto shrink-0 text-micro text-[var(--faint)]">{doneN}/{p.sessions.length}</span>
              </p>
              <ol className="journey-rail relative m-0 list-none p-0">
                {p.sessions.map((s) => (
                  <li key={s.n} data-session={s.n} data-state={s.state}>
                    <Link href={lhref(lang, `/course/${s.n}`)} aria-label={aria(s)} aria-current={s.state === 'here' ? 'step' : undefined} className="group relative flex min-h-11 items-center gap-3 py-1 text-[var(--ink)]">
                      <span className={`sans relative z-[1] grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-[11px] font-semibold ${nodeClass(s.state)}`}>
                        {s.state === 'done' ? <Check size={13} strokeWidth={3} aria-hidden="true" /> : pad(s.n)}
                      </span>
                      <span className={`min-w-0 flex-1 truncate text-ui leading-snug ${s.state === 'here' ? 'font-semibold' : s.state === 'done' ? 'text-[var(--ink-soft)]' : ''} group-hover:text-[var(--accent-ink)]`}>{s.title}</span>
                      {s.state === 'here' && <span aria-hidden="true" className="pill pill-accent shrink-0 !py-0.5 !text-micro max-sm:!hidden">{labels.here}</span>}
                    </Link>
                  </li>
                ))}
              </ol>
            </li>
          );
        })}
      </ol>

      {/* Wide screens: name the session you're on, and say what the colours mean. */}
      <div className="mt-5 hidden flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-[var(--rule)] pt-4 lg:flex">
        {here ? (
          <Link href={lhref(lang, `/course/${here.n}`)} className="hit group flex min-w-0 items-baseline gap-2 text-[var(--ink)]">
            <span className="kicker kicker-accent shrink-0">{labels.youAreHere}</span>
            <span className="mono text-micro text-[var(--faint)]">{pad(here.n)}</span>
            <span className="truncate font-medium group-hover:text-[var(--accent-ink)]">{here.title}</span>
          </Link>
        ) : <span />}
        <ul className="sans m-0 flex list-none items-center gap-5 p-0 text-micro text-[var(--ink-soft)]" aria-hidden="true">
          <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[var(--ok)]" /> {labels.done}</li>
          <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[var(--accent)]" /> {labels.here}</li>
          <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-2 border-[var(--rule-strong)]" /> {labels.ahead}</li>
        </ul>
      </div>
    </nav>
  );
}
