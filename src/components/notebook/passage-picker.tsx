'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, BookOpen } from 'lucide-react';
import { startStudyAction } from '@/app/actions';

/**
 * Choose the passage your notebook will follow through the whole course: one of the suggested
 * scenes from Mark, or any passage up to 60 verses.
 */
export function PassagePicker({
  suggestions,
  labels,
  compact = false,
}: {
  suggestions: { ref: string; title: string }[];
  labels: { suggested: string; other: string; placeholder: string; start: string; invalid: string; recommended: string };
  compact?: boolean;
}) {
  const [choice, setChoice] = useState(suggestions[0]?.ref ?? '');
  const [custom, setCustom] = useState('');
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const router = useRouter();
  const passage = choice === '__other' ? custom : choice;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError('');
        start(async () => {
          const id = await startStudyAction(passage);
          if (id) router.refresh();
          else setError(labels.invalid);
        });
      }}
    >
      <fieldset>
        <legend className="kicker mb-3">{labels.suggested}</legend>
        <div className={`grid gap-2 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-4'}`}>
          {suggestions.map((s, i) => (
            <label key={s.ref} className={`passage-option ${choice === s.ref ? 'is-on' : ''}`}>
              <input type="radio" name="passage" value={s.ref} checked={choice === s.ref} onChange={() => setChoice(s.ref)} className="sr-only" />
              <span className="mono text-[.75rem] text-[var(--faint)]">{s.ref}</span>
              <span className="mt-0.5 block text-[.98rem] font-medium leading-snug">{s.title}</span>
              {i === 0 && <span className="pill pill-accent mt-2 !text-[.75rem]">{labels.recommended}</span>}
            </label>
          ))}
          <label className={`passage-option ${choice === '__other' ? 'is-on' : ''}`}>
            <input type="radio" name="passage" value="__other" checked={choice === '__other'} onChange={() => setChoice('__other')} className="sr-only" />
            <span className="mono text-[.75rem] text-[var(--faint)]"><BookOpen size={11} className="inline -translate-y-px" /></span>
            <span className="mt-0.5 block text-[.98rem] font-medium leading-snug">{labels.other}</span>
          </label>
        </div>
      </fieldset>
      {choice === '__other' && (
        <input
          className="input mt-3 max-w-sm"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder={labels.placeholder}
          aria-label={labels.other}
          autoFocus
        />
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" className="btn" disabled={pending || !passage.trim()}>
          {labels.start} <ArrowRight size={16} />
        </button>
        {error && <p role="alert" className="sans m-0 text-[.86rem] text-[var(--accent)]">{error}</p>}
      </div>
    </form>
  );
}
