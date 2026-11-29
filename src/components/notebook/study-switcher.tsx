'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { deleteStudyAction, resumeStudyAction } from '@/app/actions';

/**
 * A person's notebooks. Opening one brings it to the front, so the lessons write into it.
 * Deleting asks inline (no browser dialog) and can't be undone.
 */
export function StudySwitcher({
  studies,
  currentId,
  labels,
}: {
  studies: { id: number; passage: string; filled: number }[];
  currentId: number;
  labels: { open: string; current: string; remove: string; confirm: string; yes: string; no: string; answer: string; answers: string };
}) {
  const [confirming, setConfirming] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  return (
    <ul className="mt-3 list-none space-y-1.5 p-0">
      {studies.map((s) => (
        <li key={s.id} className={`rounded-xl p-2.5 ${s.id === currentId ? 'bg-[var(--accent-soft)]' : ''}`}>
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[.98rem] font-medium">{s.passage}</span>
              <span className="mono block text-[.75rem] text-[var(--faint)]">{s.filled} {s.filled === 1 ? labels.answer : labels.answers}</span>
            </span>
            {s.id === currentId ? (
              <span className="pill pill-accent !text-[.75rem]">{labels.current}</span>
            ) : (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={pending}
                onClick={() => start(async () => { if (await resumeStudyAction(s.id)) router.push('/study/notebook'); })}
              >
                {labels.open}
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-sm !px-2" aria-label={`${labels.remove}: ${s.passage}`} disabled={pending} onClick={() => setConfirming(s.id)}>
              <Trash2 size={14} />
            </button>
          </div>
          {confirming === s.id && (
            <div className="sans mt-2 flex flex-wrap items-center gap-2 text-[.82rem]" role="group" aria-label={labels.confirm}>
              <span className="text-[var(--ink-soft)]">{labels.confirm}</span>
              <button
                type="button"
                className="btn btn-sm"
                disabled={pending}
                onClick={() => start(async () => { await deleteStudyAction(s.id); setConfirming(null); router.push('/study/notebook'); })}
              >
                {labels.yes}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(null)}>{labels.no}</button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
