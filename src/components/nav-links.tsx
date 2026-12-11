'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isCurrentPath } from '@/lib/nav-path';

export const isCurrent = isCurrentPath;

/**
 * The main sections as pills; the one you're in sits on a raised glass chip. `match` widens what
 * counts as "in this section" (Bible covers the word families as well as the reader).
 */
export function NavLinks({ links }: { links: { href: string; label: string; match?: string[] }[] }) {
  const path = usePathname();
  return links.map((l) => {
    const current = (l.match ?? [l.href]).some((h) => isCurrent(path, h));
    return (
      <Link
        key={l.href}
        href={l.href}
        aria-current={current ? 'page' : undefined}
        className={`nav-pill sans whitespace-nowrap rounded-full px-3 py-1.5 text-small font-medium ${current ? 'nav-pill-on' : ''}`}
      >
        {l.label}
      </Link>
    );
  });
}
