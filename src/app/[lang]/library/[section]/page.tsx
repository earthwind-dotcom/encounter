import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { getCurrentUser } from '@/lib/session';
import { getLang } from '@/lib/lang';
import { getLibrary, isLibraryKey, LIBRARY_SECTIONS, libraryAudience, libraryExcerpt } from '@/lib/content';
import { pick, t } from '@/lib/i18n';
import { PageHeader } from '@/components/ui';
import { FreeAccountTag, JoinPanel } from '@/components/member-gate';
import { seo } from '@/lib/seo';
import { KNOWN, LIBRARY_ROUTE_SECTIONS } from '@/lib/known-paths';
import { lhref } from '@/lib/lang-url';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

const SECTIONS = LIBRARY_ROUTE_SECTIONS;

export function generateStaticParams() {
  return KNOWN.librarySection.params();
}

// Only the pages that exist. These routes read the language cookie, so they render per request and
// Next applies this only if they become static; the real 404 comes from notFound(), which runs
// before anything streams now that the root loading.tsx is gone (tests/seo.test.ts).
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ section: string }> }): Promise<Metadata> {
  const { section } = await params;
  const lang = await getLang();
  if (!isLibraryKey(section)) return {};
  const title = `${LIBRARY_SECTIONS[section].name} · ${t('navLibrary', lang)}`;
  const description = pick(LIBRARY_SECTIONS[section].blurb, lang);
  return { title, description, ...seo(`/library/${section}`, lang, { title, description }) };
}

/** A section's contents: open to anyone, with each article marked when it needs a free account. */
export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!(SECTIONS as readonly string[]).includes(section)) notFound();
  const [user, lang] = await Promise.all([getCurrentUser(), getLang()]);
  const articles = getLibrary()[section]?.articles ?? [];
  if (!articles.length) notFound();
  const name = isLibraryKey(section) ? LIBRARY_SECTIONS[section].name : 'Wonder';
  const blurb = isLibraryKey(section) ? pick(LIBRARY_SECTIONS[section].blurb, lang) : undefined;

  return (
    <div className="shell max-w-4xl">
      <PageHeader crumb={{ href: lhref(lang, '/library'), label: t('navLibrary', lang) }} kicker={`${articles.length} ${pick({ en: 'entries', es: 'entradas', pt: 'entradas' }, lang)}`} title={name} dek={blurb}>
        {libraryAudience(section, lang) && <p className="audience-note rise rise-1 mt-5">{libraryAudience(section, lang)}</p>}
      </PageHeader>

      {!user && (
        <JoinPanel
          lang={lang}
          next={`/library/${section}`}
          className="mt-10"
          title={pick({ en: 'The Library is free. You just need an account.', es: 'La biblioteca es gratis. Solo necesitas una cuenta.', pt: 'A biblioteca é grátis. Você só precisa de uma conta.' }, lang)}
          body={pick({ en: 'A free account opens every article, keeps your place and holds private notes. No mailing list.', es: 'Una cuenta gratis abre cada artículo, guarda dónde vas y tus notas privadas. Sin listas de correo.', pt: 'Uma conta grátis abre cada artigo, guarda onde você está e suas notas privadas. Sem lista de e-mails.' }, lang)}
        />
      )}

      <ol className="ruled rise rise-2 mt-8 list-none p-0">
        {articles.map((a) => (
          <li key={a.slug}>
            <Link href={lhref(lang, `/library/${section}/${a.slug}`)} className="ruled-row group grid grid-cols-[2.4rem_minmax(0,1fr)_auto] items-start gap-3 px-1 py-5 text-[var(--ink)] sm:px-2">
              <span className="mono pt-1 text-micro text-[var(--accent)]">{a.n}</span>
              <span className="min-w-0">
                <span className="block text-body font-medium leading-snug group-hover:text-[var(--accent)]">{pick(a.title, lang)}</span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[var(--faint)]">
                  <span className="mono text-micro">{a.ref}</span>
                  {!user && <><span aria-hidden="true">·</span><FreeAccountTag lang={lang} /></>}
                  {lang !== 'en' && !a.langs.includes(lang) && <span className="pill !px-2 !py-[.2rem]">{t('inEnglish', lang)}</span>}
                </span>
                <span className="mt-1.5 line-clamp-2 block text-ui leading-normal text-[var(--ink-soft)]">{libraryExcerpt(a, lang)}</span>
              </span>
              <ArrowRight size={16} className="mt-1 text-[var(--faint)] transition-all group-hover:translate-x-1 group-hover:text-[var(--accent)]" />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
