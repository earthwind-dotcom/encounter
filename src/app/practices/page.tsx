import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Clock } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { pick } from '@/lib/i18n';
import { getPractices, PRACTICE_KINDS } from '@/lib/practices';
import { PageHeader } from '@/components/ui';
import { P } from './copy';
import { seo } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const title = pick(P.name, lang);
  const description = pick(P.dek, lang);
  return { title, description, ...seo('/practices', lang, { title, description }) };
}

export default async function PracticesPage() {
  const lang = await getLang();
  const practices = getPractices(lang);

  return (
    <div className="shell">
      <PageHeader kicker={pick(P.name, lang)} title={pick(P.title, lang)} dek={pick(P.dek, lang)}>
        <p className="sans mt-5 text-small text-[var(--ink-soft)]">
          <Link href="/practices/walk-back">{pick(P.start, lang)}</Link>
        </p>
      </PageHeader>

      <ul className="ruled m-0 mt-10 list-none p-0">
        {practices.map((p, i) => (
          <li key={p.slug}>
            <Link href={`/practices/${p.slug}`} className="ruled-row group grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 py-5 text-[var(--ink)] sm:grid-cols-[2.4rem_minmax(0,1fr)_auto] sm:px-2 sm:py-6">
              <span className="mono hidden pt-1.5 text-micro text-[var(--accent-ink)] sm:block">{String(i + 1).padStart(2, '0')}</span>
              <span className="min-w-0">
                <span className="sans block text-micro font-medium text-[var(--faint)]">{pick(PRACTICE_KINDS[p.kind], lang)}</span>
                <span className="mt-1 block text-body font-medium leading-snug group-hover:text-[var(--accent)]">{p.title}</span>
                <span className="mt-1.5 block max-w-[68ch] text-ui leading-normal text-[var(--ink-soft)]">{p.short}</span>
                <span className="sans mt-2 inline-flex items-center gap-1.5 text-small text-[var(--faint)]">
                  <Clock size={13} aria-hidden="true" /> {p.time}
                </span>
              </span>
              <span className="mt-1.5 flex items-center">
                <ArrowRight size={18} aria-hidden="true" className="text-[var(--faint)] transition-all group-hover:translate-x-1 group-hover:text-[var(--accent)]" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
