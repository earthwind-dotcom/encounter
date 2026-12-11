import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { CONF_PREFIX, CONFIDENCE, pick, type Confidence, type Lang } from '@/lib/i18n';
import { confKey, evidenceCounts } from '@/lib/evidence';

/** What each confidence label means, from docs/EDITORIAL.md. */
export const CONFIDENCE_MEANING: Record<Confidence, Record<Lang, string>> = {
  consensus: { en: 'Nearly all specialists, believing or not, agree.', es: 'Casi todos los especialistas, creyentes o no, coinciden.', pt: 'Quase todos os especialistas, crentes ou não, concordam.' },
  'strong majority': { en: 'Most agree; a real minority dissents.', es: 'La mayoría coincide; una minoría real disiente.', pt: 'A maioria concorda; uma minoria real discorda.' },
  debated: { en: 'The field is genuinely split.', es: 'El campo está realmente dividido.', pt: 'O campo está realmente dividido.' },
  'our read': { en: 'Our judgment, offered as ours.', es: 'Nuestro juicio, presentado como nuestro.', pt: 'Nosso julgamento, apresentado como nosso.' },
  rejected: { en: 'A popular claim the evidence doesn’t support.', es: 'Una idea popular que la evidencia no respalda.', pt: 'Uma ideia popular que a evidência não sustenta.' },
};

export { confKey } from '@/lib/evidence';

const CONF_VAR: Record<Confidence, string> = {
  consensus: 'var(--c-consensus)',
  'strong majority': 'var(--c-majority)',
  debated: 'var(--c-debated)',
  'our read': 'var(--c-ours)',
  rejected: 'var(--c-rejected)',
};

/** A row of small dots, one per labelled claim: how sure the evidence is, at a glance. */
export function ConfDots({ labels, lang }: { labels: string[]; lang: Lang }) {
  const keys = labels.map(confKey).filter((k): k is Confidence => !!k);
  if (!keys.length) return <span />;
  return (
    <span className="flex gap-1" role="img" aria-label={keys.map((k) => CONFIDENCE[k][lang]).join(', ')}>
      {keys.map((k, i) => (
        <span key={i} className="h-2 w-2 rounded-full" style={{ background: CONF_VAR[k] }} />
      ))}
    </span>
  );
}

/**
 * The evidence bar: one segment per labelled claim, in the five labels' fixed colors, with the
 * counts written out beside it ("3 Consensus · 1 Debated"), so the colors never have to be decoded.
 */
export function EvidenceBar({ labels, lang, className = '', caption }: { labels: string[]; lang: Lang; className?: string; caption?: string }) {
  const counts = evidenceCounts(labels);
  if (!counts.length) return null;
  return (
    <span className={`evidence ${className}`}>
      {caption && <span className="kicker block">{caption}</span>}
      <span className="evidence-bar" aria-hidden="true">
        {counts.map(({ key, n }) => (
          <span key={key} style={{ flexGrow: n, background: CONF_VAR[key] }} />
        ))}
      </span>
      <span className="evidence-counts">
        {counts.map(({ key, n }) => (
          <span key={key} className="conf" data-conf={key} data-weight="quiet">
            <span className="sr-only">{CONF_PREFIX[lang]}</span>
            <b>{n}</b> {CONFIDENCE[key][lang]}
            <span className="sr-only">. </span>
          </span>
        ))}
      </span>
    </span>
  );
}

/** The five labels in one line, each with its color: the key to every evidence bar on the page. */
export function EvidenceKey({ lang, title }: { lang: Lang; title: string }) {
  return (
    <details className="evidence-key group border-y border-[var(--rule-strong)] py-2">
      <summary className="sans flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2 text-small text-[var(--ink-soft)]">
        <span className="font-semibold text-[var(--ink)]">{title}</span>
        {(Object.keys(CONFIDENCE) as Confidence[]).map((k) => (
          <span key={k} className="conf" data-conf={k} data-weight="quiet"><ConfSr lang={lang}>{CONFIDENCE[k][lang]}</ConfSr></span>
        ))}
        <ArrowRight size={14} aria-hidden="true" className="ml-auto rotate-90 text-[var(--accent)] transition-transform group-open:-rotate-90" />
      </summary>
      <ConfidenceLegend lang={lang} className="mt-3" />
    </details>
  );
}

/** A label's words with the hidden "Confidence: " before and a full stop after, for screen readers (F177). */
export function ConfSr({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return (
    <>
      <span className="sr-only">{CONF_PREFIX[lang]}</span>
      {children}
      <span className="sr-only">. </span>
    </>
  );
}

export function ConfBadge({ k, lang }: { k: Confidence; lang: Lang }) {
  return <span className="conf" data-conf={k}><ConfSr lang={lang}>{CONFIDENCE[k][lang]}</ConfSr></span>;
}

/** The five labels with their meanings: the trust engine, explained. */
export function ConfidenceLegend({ lang, className = '' }: { lang: Lang; className?: string }) {
  return (
    <ul className={`ruled m-0 list-none p-0 ${className}`}>
      {(Object.keys(CONFIDENCE) as Confidence[]).map((k) => (
        <li key={k} className="grid items-center gap-x-4 gap-y-1.5 py-3.5 sm:grid-cols-[10.5rem_minmax(0,1fr)]">
          <span><ConfBadge k={k} lang={lang} /></span>
          <span className="sans text-small leading-snug text-[var(--ink-soft)]">{pick(CONFIDENCE_MEANING[k], lang)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Kicker, title and dek at the top of a page. */
export function PageHeader({
  kicker,
  title,
  dek,
  crumb,
  children,
  className = '',
}: {
  kicker?: React.ReactNode;
  title: React.ReactNode;
  dek?: React.ReactNode;
  crumb?: { href: string; label: string };
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={`rise pt-12 sm:pt-16 ${className}`}>
      <p className="kicker flex flex-wrap items-center gap-2">
        {crumb && (
          <>
            <Link href={crumb.href} className="kicker kicker-accent hover:text-[var(--ink)]">{crumb.label}</Link>
            <span aria-hidden="true" className="text-[var(--rule-strong)]">/</span>
          </>
        )}
        {kicker && <span className={crumb ? '' : 'kicker-accent'}>{kicker}</span>}
      </p>
      <h1 className="page-title mt-4 max-w-[22ch]">{title}</h1>
      {dek && <p className="dek mt-5">{dek}</p>}
      {children}
    </header>
  );
}

/** A section's heading row: a label, an optional title, and a link on the right. */
export function SectionHead({ id, kicker, title, href, linkLabel }: { id?: string; kicker: string; title?: string; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="kicker kicker-accent">{kicker}</p>
        {title && <h2 id={id} className="mt-2 text-heading font-medium leading-tight tracking-[-.012em]">{title}</h2>}
      </div>
      {href && linkLabel && (
        <Link href={href} className="hit sans group inline-flex items-center gap-1.5 text-small font-medium">
          {linkLabel} <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

/** A circular progress meter with the count in the middle. */
export function ProgressRing({ value, total, size = 92, label }: { value: number; total: number; size?: number; label?: string }) {
  const r = (size - 10) / 2;
  const c = 2 * Math.PI * r;
  const pct = total ? value / total : 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label ?? `${value} / ${total}`}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="ring-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--accent)" />
            <stop offset="1" stopColor="var(--gold)" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--rule)" strokeWidth="7" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#ring-g)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: 'stroke-dashoffset 1s cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <span className="sans absolute inset-0 grid place-items-center text-center leading-none">
        <span>
          <span className="block text-title font-semibold text-[var(--ink)]">{value}</span>
          <span className="block text-micro text-[var(--faint)]">/ {total}</span>
        </span>
      </span>
    </div>
  );
}

/** A rounded icon tile, tinted with the accent. */
export function IconTile({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-control border border-[color-mix(in_srgb,var(--accent)_18%,transparent)] bg-[var(--accent-soft)] text-[var(--accent)] ${className}`}>
      {children}
    </span>
  );
}

/** A big number with a label, for dashboards. */
export function Stat({ label, value, hint, icon }: { label: string; value: React.ReactNode; hint?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="paper flex items-start gap-4 p-5">
      {icon && <IconTile>{icon}</IconTile>}
      <div className="min-w-0">
        <p className="sans text-micro font-medium text-[var(--ink-soft)]">{label}</p>
        <p className="sans mt-1 text-heading font-semibold leading-none tracking-[-.02em] text-[var(--ink)]">{value}</p>
        {hint && <p className="sans mt-2 text-micro text-[var(--faint)]">{hint}</p>}
      </div>
    </div>
  );
}
