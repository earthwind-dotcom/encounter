import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import type { PathState, Ring } from '@/lib/learner-home';
import { ProgressRing } from '@/components/home/progress-ring';
import { lhref } from '@/lib/lang-url';
import type { Lang } from '@/lib/i18n';

export interface TrackPart {
  id: string;
  title: string;
  items: { n: number; state: PathState }[];
}

/**
 * One course on /you: the ring (finished out of the total), then each part as a short bar of
 * segments with its own count, then the one next thing (or the finish page once it's all done).
 * Only finished sessions and lessons are counted, never anything about faith (ROADMAP P3).
 */
export function TrackCard({
  lang = 'en',
  id,
  name,
  href,
  ring,
  unit,
  of,
  tone,
  parts,
  next,
  finished,
}: {
  lang?: Lang;
  id: string;
  name: string;
  href: string;
  ring: Ring;
  unit: string;
  of: string;
  tone: 'accent' | 'ok';
  parts: TrackPart[];
  next: { href: string; kicker: string; title: string } | null;
  finished: { href: string; label: string } | null;
}) {
  return (
    <section className="paper you-track flex min-w-0 flex-col p-5 sm:p-6" aria-labelledby={`${id}-h`} data-track={id}>
      <h3 id={`${id}-h`} className="sr-only">{name}</h3>
      <ProgressRing ring={ring} name={name} unit={unit} of={of} href={lhref(lang, href)} tone={tone} />
      <ol className="m-0 mt-4 grid list-none gap-2.5 border-t border-[var(--rule)] p-0 pt-4">
        {parts.map((p) => {
          const d = p.items.filter((i) => i.state === 'done').length;
          return (
            <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
              <span className="sans truncate text-small text-[var(--ink)]">{p.title}</span>
              <span className="mono text-micro text-[var(--ink-soft)]">
                {d}/{p.items.length}
                <span className="sr-only"> {of} {p.items.length}</span>
              </span>
              <span className="col-span-2 flex gap-1" aria-hidden="true">
                {p.items.map((i) => (
                  <span
                    key={i.n}
                    className={`you-seg h-1.5 min-w-0 flex-1 rounded-full ${
                      i.state === 'done' ? (tone === 'ok' ? 'bg-[var(--ok)]' : 'bg-[var(--accent)]') : i.state === 'here' ? 'is-here bg-[var(--gold)]' : 'bg-[var(--rule-strong)]'
                    }`}
                  />
                ))}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mt-auto pt-5">
        {finished ? (
          <Link href={lhref(lang, finished.href)} className="group flex min-h-11 items-center gap-3 rounded-control border border-[var(--rule)] px-3.5 py-2.5 text-[var(--ink)] hover:border-[var(--rule-strong)]">
            <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--ok)] text-[var(--paper)]"><Check size={14} strokeWidth={3} /></span>
            <span className="sans flex-1 text-small font-medium group-hover:text-[var(--accent-ink)]">{finished.label}</span>
            <ArrowRight size={15} aria-hidden="true" className="text-[var(--accent)] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
          </Link>
        ) : next ? (
          <Link href={lhref(lang, next.href)} className="group flex min-h-11 items-center gap-3 rounded-control border border-[var(--rule)] px-3.5 py-2.5 text-[var(--ink)] hover:border-[var(--rule-strong)]">
            <span className="min-w-0 flex-1">
              <span className="sans block text-micro text-[var(--ink-soft)]">{next.kicker}</span>
              <span className="block truncate text-ui font-medium leading-snug group-hover:text-[var(--accent-ink)]">{next.title}</span>
            </span>
            <ArrowRight size={15} aria-hidden="true" className="shrink-0 text-[var(--accent)] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
          </Link>
        ) : null}
      </div>
    </section>
  );
}
