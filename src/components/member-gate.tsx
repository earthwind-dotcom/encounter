import Link from 'next/link';
import { ArrowRight, LockKeyhole } from 'lucide-react';
import { t, type Lang } from '@/lib/i18n';
import { signupHref } from '@/lib/access';
import { lhref } from '@/lib/lang-url';

/**
 * The invitation on a public page, or the gate on a locked one: what a free account opens, and the
 * two doors. `id` lets a locked page point its skip link or heading at it.
 */
export function JoinPanel({ lang, next, title, body, className = '', id }: { lang: Lang; next: string; title: string; body: string; className?: string; id?: string }) {
  return (
    <section id={id} className={`paper relative overflow-hidden !rounded-surface p-6 sm:p-8 ${className}`} aria-label={title}>
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,var(--accent-glow),transparent)] blur-xl" />
      <div className="relative flex flex-wrap items-center gap-5">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]"><LockKeyhole size={20} /></span>
        <div className="min-w-0 flex-1 basis-[280px]">
          <p className="text-title font-medium leading-snug">{title}</p>
          <p className="mt-1 text-ui leading-relaxed text-[var(--ink-soft)]">{body}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href={lhref(lang, signupHref(next))} className="btn">{t('signUp', lang)} <ArrowRight size={16} /></Link>
          <Link href={lhref(lang, `/signin?next=${encodeURIComponent(next)}`)} className="btn btn-ghost">{t('signIn', lang)}</Link>
        </div>
      </div>
    </section>
  );
}

export const LockMark = ({ label }: { label: string }) => (
  <span className="inline-flex items-center text-[var(--faint)]" title={label}>
    <LockKeyhole size={14} aria-hidden="true" />
    <span className="sr-only">{label}</span>
  </span>
);

/** "· free account" after a link that still needs one: visible words, not just an icon. */
export const FreeAccountTag = ({ lang, className = '' }: { lang: Lang; className?: string }) => (
  <span className={`sans inline-flex items-center gap-1 whitespace-nowrap text-micro font-medium text-[var(--faint)] ${className}`}>
    <LockKeyhole size={12} aria-hidden="true" /> {t('freeAccount', lang)}
  </span>
);

/** On a locked lesson: the outline of what's inside, as plain text (no links into a page you can't read). */
export function StepsPreview({ label, steps, textLang }: { label: string; steps: { id: string; text: string }[]; textLang?: string }) {
  if (!steps.length) return null;
  return (
    <section className="rise rise-2 border-t border-[var(--rule-strong)] pt-6" aria-label={label}>
      <p className="kicker">{label}</p>
      <ol lang={textLang} className="mt-4 grid list-none gap-x-8 gap-y-0 p-0 sm:grid-cols-2">
        {steps.map((s, i) => (
          <li key={s.id} className="flex items-baseline gap-3 border-t border-[var(--rule)] py-3 text-ui leading-snug text-[var(--ink-soft)]">
            <span className="mono text-micro text-[var(--accent)]">{String(i + 1).padStart(2, '0')}</span>
            {s.text}
          </li>
        ))}
      </ol>
    </section>
  );
}
