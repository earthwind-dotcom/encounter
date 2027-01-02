'use client';

/**
 * The first screen of the member home (2027-01-01): the course as one morning that you hold. The sun is a slider over the sessions
 * (hand.ts moves it and the glass); here the words follow it: the large session name, the card, and the session's steps as drops on
 * a strand. On the session you're on, the card and steps are the ones the server wrote, so nothing waits for a script.
 */
import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type { NodeState } from '@/lib/learner-home';
import { lhref } from '@/lib/lang-url';
import type { Lang } from '@/lib/i18n';
import { Strand } from './parts';

export interface MorningStep { id: string; text: string; state: 'done' | 'here' | 'todo' }
export interface MorningItem { n: number; title: string; question: string; where: string; state: NodeState; steps: MorningStep[]; textLang: Lang }
export interface MorningLabels {
  title: string; session: string; all: string; done: string; here: string; ahead: string; open: string; steps: string; back: string; backAll: string; line: Record<'done' | 'ahead', string>; stepDone: string; stepHere: string;
}

export function Morning({ items, start, startBase, startCard, startSteps, startLang, greeting, progress, finished, side, credit, labels, lang }: {
  items: MorningItem[]; start: number; startBase: string; startCard: ReactNode; startSteps: MorningStep[]; startLang: Lang;
  greeting: string; progress: ReactNode; finished: boolean; side: ReactNode; credit: ReactNode; labels: MorningLabels; lang: Lang;
}) {
  const root = useRef<HTMLElement>(null);
  const [at, setAt] = useState(start);
  useEffect(() => {
    const el = root.current!;
    const heard = (e: Event) => setAt((e as CustomEvent<number>).detail);
    el.addEventListener('sunpick', heard);
    return () => el.removeEventListener('sunpick', heard);
  }, []);
  const word = { done: labels.done, here: labels.here, ahead: labels.ahead } as const;
  const place = (i: number): CSSProperties => {
    const a = Math.PI * (1 - (i + 0.5) / items.length);
    return { left: `${50 + 50 * Math.cos(a)}%`, top: `${100 - 100 * Math.sin(a)}%` };
  };
  const it = items[at];
  const first = at === start;
  const steps = first ? startSteps : it.steps;
  const base = first ? startBase : `/course/${it.n}`;
  return (
    <section ref={root} data-scene="arbel" data-pool="hand" data-hand={start} className="ld-on ld-first shell">
      <canvas aria-hidden="true" className="pool-c" />
      <div className="ld-arc">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 100A50 100 0 0 1 100 100" /></svg>
        <div className="ld-horizon" data-horizon="" aria-hidden="true" />
        <i className="ld-glow" style={place(start)} aria-hidden="true" />
        <div className="ld-arc-in">
          <h1>{greeting}</h1>
          <p className="ld-now" aria-hidden="true">{finished && first ? labels.all : <>{labels.session} <b>{it.n}</b></>}</p>
          <p className="ld-state">{it.state === 'here' || first ? progress : labels.line[it.state]}</p>
        </div>
        <div
          className="ld-bead" style={place(start)} role="slider" tabIndex={0} aria-label={labels.title} aria-valuemin={1} aria-valuemax={items.length} aria-valuenow={at + 1}
          aria-valuetext={`${labels.session} ${it.n}: ${it.title}, ${word[it.state]}`}
        >
          <span aria-hidden="true">{it.n}</span>
        </div>
      </div>

      <div className="ld-deck">
        <div className="drop ld-card" data-drop="" data-r="32">
          <div hidden={!first}>{startCard}</div>
          {!first && (
            <div>
              <p className="ld-label">{labels.session} {it.n}, {word[it.state]}</p>
              <h2 className="ld-h2" lang={it.textLang}>{it.title}</h2>
              <p className="ld-ask" lang={it.textLang}>{it.question}</p>
              <p className="ld-where">{it.where}</p>
              <div className="ld-acts">
                <Link href={lhref(lang, `/course/${it.n}`)} className="btn">{labels.open} {labels.session.toLowerCase()} {it.n} <ArrowRight size={16} aria-hidden="true" /></Link>
                <button type="button" className="btn btn-ghost" onClick={() => root.current?.dispatchEvent(new CustomEvent('sungo', { detail: start }))}>
                  {finished ? labels.backAll : labels.back.replace('{n}', String(items[start].n))}
                </button>
              </div>
            </div>
          )}
        </div>
        {side}
      </div>

      {steps.length > 0 && (
        <nav className="ld-steps" aria-labelledby="steps-h">
          <p id="steps-h" className="ld-label">{labels.steps}</p>
          <Strand className="ld-walk">
            {steps.map((s) => (
              <Link key={s.id} href={lhref(lang, `${base}#${s.id}`)} prefetch={false} data-drop="" data-r="26" data-state={s.state} data-signal={s.state === 'here' ? 0.42 : s.state === 'done' ? 0.16 : 0} className="drop" aria-current={s.state === 'here' ? 'step' : undefined}>
                {s.state === 'done' && <Check size={15} strokeWidth={2.6} aria-hidden="true" />}
                <span lang={first ? startLang : it.textLang}>{s.text}</span>
                {s.state !== 'todo' && <span className="sr-only">, {s.state === 'done' ? labels.stepDone : labels.stepHere}</span>}
              </Link>
            ))}
          </Strand>
        </nav>
      )}
      {/* The numbers on the arc. Last in the page: the sun, the card and the steps are the quicker way with a keyboard. */}
      <nav aria-label={labels.title} className="ld-marks">
        <ol>
          {items.map((s, i) => (
            <li key={s.n} data-session={s.n} data-state={s.state} data-at={i === at ? '' : undefined} style={place(i)}>
              <Link href={lhref(lang, `/course/${s.n}`)} prefetch={false} aria-label={`${labels.session} ${s.n}: ${s.title}, ${word[s.state]}`} aria-current={s.state === 'here' ? 'step' : undefined} title={s.title}>
                <span>{s.n}</span>
              </Link>
            </li>
          ))}
        </ol>
      </nav>
      {credit}
    </section>
  );
}
