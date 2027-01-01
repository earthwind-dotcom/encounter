import Link from 'next/link';
import { lhref } from '@/lib/lang-url';
import type { Lang } from '@/lib/i18n';
import type { MapLabels, MapPart } from '@/components/home/journey-map';

/**
 * The course as one morning: every session a mark on the sun's way over the lake, and the sun standing at the session you're
 * on. It counts finished sessions and nothing else. On wide screens each mark is a link; on phones the arc is a picture and
 * the sessions are listed further down the page (JourneyMap).
 */
export function SunArc({ parts, labels, lang, children }: { parts: MapPart[]; labels: MapLabels; lang: Lang; children: React.ReactNode }) {
  const all = parts.flatMap((p) => p.sessions);
  const word = { done: labels.done, here: labels.here, ahead: labels.ahead } as const;
  const at = (i: number) => {
    const a = Math.PI * (1 - (i + 0.5) / all.length);
    return { x: 50 + 50 * Math.cos(a), y: 100 - 100 * Math.sin(a) };
  };
  const hereAt = all.findIndex((s) => s.state === 'here');
  const sun = at(hereAt < 0 ? all.length - 1 : hereAt);
  // The sun comes up to its place from the mark before it.
  const mid = at(Math.max(-0.45, (hereAt < 0 ? all.length - 1 : hereAt) - 0.5));
  const from = at(Math.max(-0.5, (hereAt < 0 ? all.length - 1 : hereAt) - 1));
  return (
    <div className="ld-arc" style={{ ['--sx' as string]: `${sun.x}%`, ['--sy' as string]: `${sun.y}%`, ['--mx' as string]: `${mid.x}%`, ['--my' as string]: `${mid.y}%`, ['--fx' as string]: `${from.x}%`, ['--fy' as string]: `${from.y}%` }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 100A50 100 0 0 1 100 100" className="way" />
        <path d={`M0 100A50 100 0 0 1 ${sun.x} ${sun.y}`} className="gone" />
      </svg>
      <div className="ld-horizon" data-horizon="" aria-hidden="true" />
      <div className="ld-sun-way" aria-hidden="true"><i className="ld-sun" data-sun="" /></div>
      <nav aria-label={labels.title} className="ld-marks">
        <ol>
          {all.map((s, i) => {
              const q = at(i);
              return (
                <li key={s.n} data-session={s.n} data-state={s.state} style={{ left: `${q.x}%`, top: `${q.y}%` }}>
                  <Link href={lhref(lang, `/course/${s.n}`)} aria-label={`${labels.session} ${s.n}: ${s.title}, ${word[s.state]}`} aria-current={s.state === 'here' ? 'step' : undefined} title={s.title}>
                    <span>{s.n}</span>
                  </Link>
                </li>
              );
            })}
        </ol>
      </nav>
      <div className="ld-arc-in">{children}</div>
    </div>
  );
}
