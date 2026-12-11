'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export const isCurrent = (path: string, href: string) => path === href || path.startsWith(href + '/');

/**
 * The main sections as pills; the one you're in sits on a raised glass chip. A link marked
 * `wideOnly` waits for an xl screen, where the bar has room for it (the phone menu, the
 * palette and the footer always have it).
 */
export function NavLinks({ links }: { links: { href: string; label: string; wideOnly?: boolean }[] }) {
  const path = usePathname();
  return links.map((l) => {
    const current = isCurrent(path, l.href);
    return (
      <Link
        key={l.href}
        href={l.href}
        aria-current={current ? 'page' : undefined}
        className={`sans whitespace-nowrap rounded-full ${l.wideOnly && !current ? 'hidden xl:block' : ''} px-3 py-1.5 text-small font-medium transition-colors ${
          current
            ? 'bg-[var(--glass-strong)] text-[var(--ink)] shadow-[var(--shadow-glass)]'
            : 'text-[var(--ink-soft)] hover:bg-[var(--glass-inner-hover)] hover:text-[var(--ink)]'
        }`}
      >
        {l.label}
      </Link>
    );
  });
}
