'use client';

import { useState } from 'react';
import { Check, ChevronDown, Gauge, RotateCcw } from 'lucide-react';

export type CheckLabelKey = 'consensus' | 'strong majority' | 'debated' | 'our read' | 'rejected';

export interface ConfidenceCheckLabels {
  kicker: string;
  title: string;
  intro: string;
  yourGuess: string;
  claim: string;
  same: string;
  /** "You picked {label}. Ours:" */
  differs: string;
  why: string;
  again: string;
  labelsHelp: string;
  /** Hidden before each label for screen readers: "Confidence: " (F177). */
  confPrefix: string;
  /** The five labels' names and one-line meanings, in the reader's language. */
  names: Record<CheckLabelKey, string>;
  meanings: Record<CheckLabelKey, string>;
}

const ORDER: CheckLabelKey[] = ['consensus', 'strong majority', 'debated', 'our read', 'rejected'];

/**
 * "How sure are historians?" (critic panel F101): a few claims from the session; the learner taps
 * the label they think fits, then sees the course's label and why. Ungraded by design: no score,
 * no total, and nothing leaves the page. The guesses live in this component's state only.
 */
export function ConfidenceCheck({
  id,
  claims,
  labels,
  textLang,
}: {
  id: string;
  claims: { claim: string; label: CheckLabelKey; why: string }[];
  labels: ConfidenceCheckLabels;
  /** The language the claims are written in, when it isn't the page's. */
  textLang?: string;
}) {
  const [guess, setGuess] = useState<(CheckLabelKey | null)[]>(() => claims.map(() => null));
  const pick = (i: number, k: CheckLabelKey) => setGuess((g) => g.map((x, j) => (j === i ? k : x)));
  const any = guess.some(Boolean);

  return (
    <section id={id} className="depth-card check-card scroll-mt-36" aria-labelledby={`${id}-h`} data-check="">
      <p className="kicker kicker-accent flex items-center gap-2"><Gauge size={14} aria-hidden="true" /> {labels.kicker}</p>
      <h3 id={`${id}-h`} className="depth-title">{labels.title}</h3>
      <p className="sans depth-intro">{labels.intro}</p>

      <ol className="check-list">
        {claims.map((c, i) => {
          const g = guess[i];
          const qid = `${id}-c${i + 1}`;
          return (
            <li key={i} className="check-claim" data-revealed={g ? '' : undefined}>
              <p id={qid} className="check-text" lang={textLang}>
                <span className="sr-only">{labels.claim} {i + 1}: </span>
                <span dangerouslySetInnerHTML={{ __html: c.claim }} />
              </p>
              <div role="group" aria-labelledby={qid} aria-describedby={`${qid}-hint`} className="check-opts">
                <span id={`${qid}-hint`} className="sr-only">{labels.yourGuess}</span>
                {ORDER.map((k) => (
                  <button key={k} type="button" className="check-opt" data-conf={k} aria-pressed={g === k} onClick={() => pick(i, k)} title={labels.meanings[k]}>
                    <span aria-hidden="true" className="check-dot" />
                    {labels.names[k]}
                  </button>
                ))}
              </div>
              <div aria-live="polite" className="check-reveal-wrap">
                {g && (
                  <div className="check-reveal" data-match={g === c.label ? 'same' : 'differs'}>
                    <p className="sans m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-small">
                      {g === c.label ? (
                        <>
                          <Check size={14} strokeWidth={3} aria-hidden="true" className="text-[var(--ok)]" />
                          <span className="font-medium text-[var(--ink)]">{labels.same}</span>
                          <span className="conf" data-conf={c.label}><span className="sr-only">{labels.confPrefix}</span>{labels.names[c.label]}<span className="sr-only">. </span></span>
                        </>
                      ) : (
                        <>
                          <span className="text-[var(--ink-soft)]">{labels.differs.replace('{label}', labels.names[g])}</span>
                          <span className="conf" data-conf={c.label}><span className="sr-only">{labels.confPrefix}</span>{labels.names[c.label]}<span className="sr-only">. </span></span>
                        </>
                      )}
                    </p>
                    <p className="check-why" lang={textLang}>
                      <span className="sr-only">{labels.why}: </span>
                      <span dangerouslySetInnerHTML={{ __html: c.why }} />
                    </p>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="sans mt-4 flex flex-wrap items-center justify-between gap-3">
        <details className="check-help group">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-small font-medium text-[var(--accent-ink)]">
            {labels.labelsHelp} <ChevronDown size={14} aria-hidden="true" className="transition-transform group-open:rotate-180" />
          </summary>
          <dl className="check-defs">
            {ORDER.map((k) => (
              <div key={k}>
                <dt><span className="conf" data-conf={k}><span className="sr-only">{labels.confPrefix}</span>{labels.names[k]}<span className="sr-only">. </span></span></dt>
                <dd>{labels.meanings[k]}</dd>
              </div>
            ))}
          </dl>
        </details>
        {any && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setGuess(claims.map(() => null))}>
            <RotateCcw size={14} aria-hidden="true" /> {labels.again}
          </button>
        )}
      </div>
    </section>
  );
}
