import Link from 'next/link';
import type { Ring } from '@/lib/learner-home';

const R = 42;
const C = 2 * Math.PI * R;

/**
 * One track's progress as a ring: finished items out of the total, with the count in the middle
 * and the same thing in words for screen readers. The arc sweeps in once (transform and opacity
 * only; off under reduced motion).
 */
export function ProgressRing({ ring, name, unit, of, href, tone = 'accent' }: { ring: Ring; name: string; unit: string; of: string; href: string; tone?: 'accent' | 'ok' }) {
  const len = ring.fraction * C;
  const gid = `ring-${href.replace(/[^a-z0-9]/gi, '')}`;
  const stroke = tone === 'ok' ? 'var(--ok)' : `url(#${gid})`;
  return (
    <Link href={href} className="ring-link group flex min-w-0 flex-col items-start gap-2.5 rounded-control p-2 text-[var(--ink)] sm:flex-row sm:items-center sm:gap-4 lg:flex-col lg:items-start lg:gap-3">
      <span className="relative block h-[88px] w-[88px] shrink-0 sm:h-[100px] sm:w-[100px]">
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" style={{ stopColor: 'var(--accent)' }} />
              <stop offset="100%" style={{ stopColor: 'var(--gold)' }} />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r={R} fill="none" strokeWidth="7" style={{ stroke: 'var(--rule-strong)', opacity: 0.55 }} />
          {len > 0 && (
            <g transform="rotate(-90 50 50)">
              <circle className="ring-arc" cx="50" cy="50" r={R} fill="none" style={{ stroke }} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${len} ${C}`} />
            </g>
          )}
        </svg>
        <span aria-hidden="true" className="sans absolute inset-0 grid place-items-center">
          <span className="flex items-baseline leading-none">
            <span className="text-title font-semibold tracking-[-.03em]">{ring.done}</span>
            <span className="text-small text-[var(--ink-soft)]">/{ring.total}</span>
          </span>
        </span>
      </span>
      <span className="min-w-0">
        <span className="block text-ui font-medium leading-snug group-hover:text-[var(--accent-ink)]">{name}</span>
        <span className="sans mt-0.5 block text-small text-[var(--ink-soft)]">
          <span className="sr-only">{ring.done} {of} {ring.total} </span>
          <span aria-hidden="true">{ring.percent}% · </span>
          {unit}
        </span>
      </span>
    </Link>
  );
}
