'use client';

import { Printer } from 'lucide-react';

/** Prints the lesson as a handout (the print stylesheet strips the chrome). */
const QUIET = 'sans inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 py-1.5 text-small text-[var(--faint)] transition-colors hover:bg-[var(--glass-inner-hover)] hover:text-[var(--accent)]';

export function PrintButton({ label, className = QUIET }: { label: string; className?: string }) {
  return (
    <button type="button" onClick={() => print()} className={className}>
      <Printer size={14} /> {label}
    </button>
  );
}
