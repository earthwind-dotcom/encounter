import { LifeBuoy, Phone } from 'lucide-react';
import { CRISIS } from '@/lib/crisis';
import type { Lang } from '@/lib/i18n';

/** Shown above the Talk form so nobody has to write their story before they see where help is. */
export function CrisisHelp({ lang }: { lang: Lang }) {
  const c = CRISIS[lang];
  return (
    <aside aria-labelledby="crisis-help" className="sans rounded-control border border-[var(--rule)] bg-[var(--accent-soft)] p-4 sm:p-5" data-crisis-help>
      <h2 id="crisis-help" className="flex items-center gap-2 text-ui font-semibold text-[var(--ink)]">
        <LifeBuoy size={17} className="shrink-0 text-[var(--accent)]" aria-hidden="true" /> {c.title}
      </h2>
      <p className="mt-1.5 text-small leading-relaxed text-[var(--ink-soft)]">{c.lead}</p>
      <ul className="mt-2 list-none space-y-0 p-0">
        {c.lines.map((l) => (
          <li key={l.label + l.number} className="flex flex-wrap items-center gap-x-2 text-small leading-snug">
            <a href={`tel:${l.tel}`} className="inline-flex min-h-11 min-w-11 items-center gap-1.5 font-semibold">
              <Phone size={13} aria-hidden="true" /> {l.number}
            </a>
            <span className="text-[var(--ink-soft)]">{l.label}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-small text-[var(--ink-soft)]">{c.elsewhere}</p>
    </aside>
  );
}
