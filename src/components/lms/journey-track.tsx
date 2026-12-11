import Link from 'next/link';
import { Check, LockKeyhole } from 'lucide-react';
import type { Lang, OutlineModule } from './types';
import { lhref } from '@/lib/lang-url';

/**
 * The whole course as one path: a node per lesson, grouped by module, filled as you go, with
 * the next lesson glowing. One row on wide screens; one row per module on phones.
 */
export function JourneyTrack({
  modules,
  nextId,
  label,
  lockedLabel,
  status,
  lang = 'en',
}: {
  modules: OutlineModule[];
  nextId?: string;
  label: string;
  lockedLabel?: string;
  /** The words a screen reader hears after a node's title: ", done" / ", up next". */
  status: { done: string; next: string };
  lang?: Lang;
}) {
  return (
    <nav aria-label={label} className="journey">
      <ol className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-5 p-0 md:flex md:gap-0">
        {modules.map((m, mi) => {
          const doneCount = m.lessons.filter((l) => l.done).length;
          return (
            <li key={m.id} className="journey-module min-w-0 md:flex-[var(--n)]" // A one-lesson module still gets room for its name.
            style={{ ['--n' as string]: Math.max(m.lessons.length, 1.75) }}>
              <p className="sans mb-3 flex items-baseline gap-2 pr-4 text-micro font-medium uppercase tracking-[.12em] text-[var(--faint)]">
                <span className="text-[var(--accent)]">{m.badge}</span>
                <span className="truncate normal-case tracking-normal text-small text-[var(--ink-soft)]">{m.title}</span>
                <span className="mono ml-auto text-micro md:hidden">{doneCount}/{m.lessons.length}</span>
              </p>
              <ol className="relative m-0 flex list-none items-center p-0">
                {m.lessons.map((l, i) => {
                  const isNext = l.id === nextId;
                  const lastOverall = mi === modules.length - 1 && i === m.lessons.length - 1;
                  // Tips near either end of the track open inward, so they never push the page sideways.
                  const tipAt =
                    mi === modules.length - 1 && i >= m.lessons.length - 2 ? 'right-0' : mi === 0 && i < 2 ? 'left-0' : 'left-1/2 -translate-x-1/2';
                  return (
                    <li key={l.id} className="relative flex flex-1 items-center">
                      <Link
                        href={lhref(lang, l.href)}
                        // Status in words, not only colour: "01 Title, done" / ", up next".
                        aria-label={`${String(l.n).padStart(2, '0')} ${l.title}${l.done ? `, ${status.done}` : isNext ? `, ${status.next}` : ''}${l.locked && lockedLabel ? ` · ${lockedLabel}` : ''}`}
                        aria-current={isNext ? 'step' : undefined}
                        title={l.title}
                        className={`journey-node group relative z-[1] grid h-7 w-7 shrink-0 text-micro min-[360px]:h-9 min-[360px]:w-9 min-[360px]:text-micro sm:h-11 sm:w-11 place-items-center rounded-full border-2 font-semibold transition-transform duration-300 hover:scale-110 focus-visible:scale-110 ${
                          l.done
                            ? 'border-transparent bg-[var(--ok)] text-[var(--paper)]'
                            : isNext
                              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)] journey-next'
                              : 'border-[var(--rule-strong)] bg-[var(--glass-strong)] text-[var(--ink-soft)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
                        }`}
                      >
                        <span className="sans">{l.done ? <Check size={16} strokeWidth={3} /> : String(l.n).padStart(2, '0')}</span>
                        {l.locked && (
                          <span aria-hidden="true" className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full border border-[var(--rule)] bg-[var(--paper)] text-[var(--faint)] sm:h-[18px] sm:w-[18px]">
                            <LockKeyhole size={9} strokeWidth={2.5} />
                          </span>
                        )}
                        <span role="tooltip" className={`journey-tip sans pointer-events-none invisible absolute max-md:hidden group-hover:visible group-focus-visible:visible bottom-[calc(100%+10px)] ${tipAt} w-max max-w-[220px] rounded-control bg-[var(--ink)] px-3 py-2 text-center text-micro font-medium leading-snug text-[var(--paper)] opacity-0 shadow-lg transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100`}>
                          {l.title}
                          {l.locked && lockedLabel && <span className="block text-micro font-normal opacity-75">{lockedLabel}</span>}
                        </span>
                      </Link>
                      {!lastOverall && (
                        <span aria-hidden="true" className={`h-[3px] flex-1 rounded-full ${l.done ? 'bg-[var(--ok)]' : 'bg-[var(--rule-strong)]'} ${i === m.lessons.length - 1 ? 'hidden md:block' : ''}`} />
                      )}
                    </li>
                  );
                })}
              </ol>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
