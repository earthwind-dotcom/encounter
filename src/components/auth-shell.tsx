import Link from 'next/link';
import { ArrowLeft, Check } from 'lucide-react';
import { Mark } from './site-header';

function Points({ points, className = '' }: { points: string[]; className?: string }) {
  return (
    <ul className={`sans list-none space-y-3 p-0 ${className}`}>
      {points.map((p) => (
        <li key={p} className="flex items-start gap-3 text-[.95rem] text-[var(--ink-soft)]">
          <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--ok-soft)] text-[var(--ok)]"><Check size={12} strokeWidth={3} /></span>
          {p}
        </li>
      ))}
    </ul>
  );
}

/**
 * Sign-in, sign-up and reset: a frosted card beside a short, honest reason to have an account.
 * `context` names the exact page the visitor was trying to open; `back` returns them to it.
 * On phones the reasons sit under the form, so they are never hidden.
 */
export function AuthShell({
  title,
  intro,
  points,
  context,
  back,
  children,
}: {
  title: string;
  intro?: React.ReactNode;
  points?: string[];
  context?: string;
  back?: { href: string; label: string };
  children: React.ReactNode;
}) {
  const backLink = back && (
    <Link href={back.href} className="sans inline-flex items-center gap-1.5 text-[.9rem] font-medium">
      <ArrowLeft size={15} aria-hidden="true" /> {back.label}
    </Link>
  );
  return (
    <div className="shell grid items-center gap-10 pt-12 sm:pt-16 lg:grid-cols-[1fr_minmax(0,460px)] lg:gap-16">
      <div className="rise hidden lg:block">
        {backLink ? <p className="mb-8">{backLink}</p> : null}
        <Mark size={52} />
        {context && <p className="kicker kicker-accent mt-8">{context}</p>}
        <h1 className={`page-title max-w-[16ch] ${context ? 'mt-3' : 'mt-8'}`}>{title}</h1>
        {intro && <p className="dek mt-5 max-w-[44ch]">{intro}</p>}
        {points && <Points points={points} className="mt-8" />}
      </div>
      <div className="min-w-0">
        {backLink ? <p className="mb-4 lg:hidden">{backLink}</p> : null}
        <div className="glass-strong rise rise-1 rounded-[28px] p-6 sm:p-9">
          <div className="lg:hidden">
            <Mark size={40} />
            {context && <p className="kicker kicker-accent mt-5">{context}</p>}
            <h1 className={`${context ? 'mt-2' : 'mt-5'} text-[2rem] font-medium leading-tight tracking-[-.015em]`}>{title}</h1>
            {intro && <p className="mt-3 text-[1rem] text-[var(--ink-soft)]">{intro}</p>}
          </div>
          {children}
        </div>
        {points && <Points points={points} className="mt-6 px-2 lg:hidden" />}
      </div>
    </div>
  );
}
