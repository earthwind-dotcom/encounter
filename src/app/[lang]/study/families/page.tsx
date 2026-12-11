import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { pick } from '@/lib/i18n';
import { familyWords, getFamilies } from '@/lib/word-families';
import { PageHeader } from '@/components/ui';
import { F } from './copy';
import { origAttrs } from '@/lib/word-segments';
import '@/app/orig-fonts.css';
import { breadcrumbLd, collectionLd, ldGraph, seo } from '@/lib/seo';
import { JsonLd } from '@/components/json-ld';
import { lhref } from '@/lib/lang-url';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const title = pick(F.name, lang);
  const description = pick(F.dek, lang);
  return { title, description, ...seo('/study/families', lang, { title, description }) };
}

/** Word families: open to anyone. */
export default async function FamiliesPage() {
  const lang = await getLang();
  const families = getFamilies(lang);
  const ld = ldGraph(
    collectionLd({ path: '/study/families', name: pick(F.name, lang), description: pick(F.dek, lang), lang, items: families.map((f) => ({ name: f.title, path: `/study/families/${f.slug}` })) }),
    breadcrumbLd([{ name: 'Encounter', path: '/' }, { name: pick({ en: 'Reading the Bible Well', es: 'Leer bien la Biblia', pt: 'Ler bem a Bíblia' }, lang), path: '/study' }, { name: pick(F.name, lang), path: '/study/families' }], lang),
  );
  return (
    <div className="shell">
      <JsonLd data={ld} />
      <PageHeader crumb={{ href: lhref(lang, '/study'), label: pick({ en: 'Reading the Bible Well', es: 'Leer bien la Biblia', pt: 'Ler bem a Bíblia' }, lang) }} kicker={pick(F.name, lang)} title={pick(F.title, lang)} dek={pick(F.dek, lang)} />
      <ul className="ruled m-0 mt-10 list-none p-0">
        {families.map((f) => {
          const words = familyWords(f);
          return (
            <li key={f.slug}>
              <Link href={lhref(lang, `/study/families/${f.slug}`)} className="ruled-row group grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 py-6 text-[var(--ink)] sm:grid-cols-[11.5rem_minmax(0,1fr)_auto] sm:px-2">
                <span className="orig hidden min-w-0 pt-0.5 text-title leading-tight break-words text-[var(--accent-ink)] sm:block" {...origAttrs(words[0]?.entry.lang ?? 'greek')}>{words[0]?.entry.lemma}</span>
                <span className="min-w-0">
                  <span className="sans block text-micro font-medium text-[var(--faint)]">{[...new Set(words.map((w) => w.entry.translit))].join(' · ')}</span>
                  <span className="mt-1 block text-body font-medium leading-snug group-hover:text-[var(--accent)]">{f.title}</span>
                  <span className="mt-1.5 block max-w-[68ch] text-ui leading-normal text-[var(--ink-soft)]">{f.short}</span>
                </span>
                <span className="mt-1.5 flex items-center">
                  <ArrowRight size={18} aria-hidden="true" className="text-[var(--faint)] transition-all group-hover:translate-x-1 group-hover:text-[var(--accent)]" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
