/**
 * Small, calm charts for the measures desk. Plain HTML and SVG (no chart library, so the CSP stays
 * as it is), drawn with the site's tokens so light and dark both work. Every chart carries a text
 * equivalent for screen readers.
 */

const nf = (n: number) => n.toLocaleString('en-US');

/** A weekly column chart: one column per week, the latest one in the accent. */
export function WeekBars({ values, labels, caption, summary }: { values: number[]; labels: string[]; caption: string; summary: string }) {
  const max = Math.max(1, ...values);
  return (
    <figure className="m-0">
      <figcaption className="sans text-micro font-medium text-[var(--ink-soft)]">{caption}</figcaption>
      <div role="img" aria-label={summary} className="mt-4 flex h-32 items-end gap-1.5 sm:gap-2">
        {values.map((v, i) => (
          <div key={i} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${labels[i]}: ${nf(v)}`}>
            <span className="sans mb-1 block text-center text-[0.68rem] tabular-nums text-[var(--faint)]">{v > 0 ? nf(v) : ''}</span>
            <span
              className={`measure-bar block w-full rounded-t-[5px] ${i === values.length - 1 ? 'bg-[var(--accent)]' : 'bg-[color-mix(in_srgb,var(--accent)_32%,transparent)]'}`}
              style={{ height: `${Math.max(v > 0 ? 3 : 1, (v / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="sans mt-2 flex gap-1.5 border-t border-[var(--rule)] pt-2 text-[0.66rem] text-[var(--faint)] sm:gap-2">
        {labels.map((l, i) => (
          <span key={i} className={`min-w-0 flex-1 whitespace-nowrap text-center ${(labels.length - 1 - i) % 2 ? 'max-sm:invisible' : ''}`}>{l}</span>
        ))}
      </div>
    </figure>
  );
}

/** Two series per week as lines (e.g. sessions done and lessons done). */
export function WeekLines({ series, labels, caption, summary }: { series: { name: string; values: number[]; tone: 'accent' | 'ok' }[]; labels: string[]; caption: string; summary: string }) {
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const n = labels.length;
  const x = (i: number) => (n === 1 ? 50 : (i / (n - 1)) * 100);
  const y = (v: number) => 96 - (v / max) * 88;
  return (
    <figure className="m-0">
      <figcaption className="sans flex flex-wrap items-center gap-x-4 gap-y-1 text-micro font-medium text-[var(--ink-soft)]">
        <span>{caption}</span>
        {series.map((s) => (
          <span key={s.name} className="inline-flex items-center gap-1.5 font-normal">
            <span aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${s.tone === 'ok' ? 'bg-[var(--ok)]' : 'bg-[var(--accent)]'}`} /> {s.name}
          </span>
        ))}
      </figcaption>
      <div role="img" aria-label={summary} className="relative mt-4 h-32">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          {[0.25, 0.5, 0.75].map((g) => (
            <line key={g} x1="0" x2="100" y1={96 - g * 88} y2={96 - g * 88} stroke="var(--rule)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          ))}
          <line x1="0" x2="100" y1="96" y2="96" stroke="var(--rule-strong)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          {series.map((s) => (
            <polyline
              key={s.name}
              points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
              fill="none"
              stroke={s.tone === 'ok' ? 'var(--ok)' : 'var(--accent)'}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        {series.map((s) =>
          s.values.map((v, i) => (
            <span
              key={`${s.name}-${i}`}
              aria-hidden="true"
              title={`${s.name}, ${labels[i]}: ${nf(v)}`}
              className={`absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--paper)] ${s.tone === 'ok' ? 'bg-[var(--ok)]' : 'bg-[var(--accent)]'}`}
              style={{ left: `${x(i)}%`, top: `${y(v)}%` }}
            />
          )),
        )}
      </div>
      <div aria-hidden="true" className="sans mt-2 flex justify-between border-t border-transparent pt-2 text-[0.66rem] text-[var(--faint)]">
        <span>{labels[0]}</span>
        <span>{labels[labels.length - 1]}</span>
      </div>
    </figure>
  );
}

/** A horizontal meter: `value` of `max`, with an optional lighter "behind" value (e.g. started vs done). */
export function Meter({ value, behind, max, tone = 'accent' }: { value: number; behind?: number; max: number; tone?: 'accent' | 'ok' }) {
  const pct = (v: number) => `${max > 0 ? Math.min(100, (v / max) * 100) : 0}%`;
  const solid = tone === 'ok' ? 'bg-[var(--ok)]' : 'bg-[var(--accent)]';
  const soft = tone === 'ok' ? 'bg-[color-mix(in_srgb,var(--ok)_28%,transparent)]' : 'bg-[color-mix(in_srgb,var(--accent)_26%,transparent)]';
  return (
    <span aria-hidden="true" className="relative block h-2.5 w-full overflow-hidden rounded-full bg-[var(--glass-inner-2)]">
      {behind !== undefined && <span className={`measure-bar absolute inset-y-0 left-0 rounded-full ${soft}`} style={{ width: pct(behind) }} />}
      <span className={`measure-bar absolute inset-y-0 left-0 rounded-full ${solid}`} style={{ width: pct(value) }} />
    </span>
  );
}

/** One bar split by share (e.g. EN / ES / PT), with a legend underneath. */
export function ShareBar({ parts, summary }: { parts: { label: string; value: number; className: string }[]; summary: string }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  return (
    <div>
      <div role="img" aria-label={summary} className="flex h-3.5 w-full overflow-hidden rounded-full bg-[var(--glass-inner-2)]">
        {total > 0 && parts.map((p) => (p.value > 0 ? <span key={p.label} className={`measure-bar block h-full ${p.className}`} style={{ width: `${(p.value / total) * 100}%` }} /> : null))}
      </div>
      <ul className="sans mt-3 flex list-none flex-wrap gap-x-5 gap-y-1.5 p-0 text-small">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <span aria-hidden="true" className={`inline-block h-2.5 w-2.5 rounded-full ${p.className}`} />
            <span className="text-[var(--ink-soft)]">{p.label}</span>
            <span className="font-semibold tabular-nums">{total > 0 ? `${Math.round((p.value / total) * 100)}%` : '0%'}</span>
            <span className="text-micro tabular-nums text-[var(--faint)]">({nf(p.value)})</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
