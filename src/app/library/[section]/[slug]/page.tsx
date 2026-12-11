import { pageAccess } from '@/lib/session';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLang } from '@/lib/lang';
import { getLibrary, getLibraryArticle, isLibraryKey, LIBRARY_SECTIONS, libraryExcerpt } from '@/lib/content';
import { pick, t } from '@/lib/i18n';
import { PageHeader } from '@/components/ui';
import { JoinPanel } from '@/components/member-gate';
import { LegacyArticle } from '@/components/legacy-article';
import { noteVisit } from '@/lib/learner';
import { seo } from '@/lib/seo';
import { isGatedView } from '@/lib/seo-server';

// Wonder (children's) is reachable but not listed, as on Marginalia, until its research pass is done.
const SECTIONS = ['reflections', 'roots', 'provenance', 'wonder'] as const;

export function generateStaticParams() {
  const lib = getLibrary();
  return SECTIONS.flatMap((section) => lib[section].articles.map((a) => ({ section, slug: a.slug })));
}

// Only the pages that exist. These routes read the language cookie, so they render per request and
// Next applies this only if they become static; the real 404 comes from notFound(), which runs
// before anything streams now that the root loading.tsx is gone (tests/seo.test.ts).
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ section: string; slug: string }> }): Promise<Metadata> {
  const { section, slug } = await params;
  const lang = await getLang();
  const a = getLibraryArticle(section, slug);
  if (!a) return {};
  const path = `/library/${section}/${slug}`;
  const title = pick(a.title, lang);
  const description = a.text.slice(0, 160);
  return { title, description, ...seo(path, lang, { title, description, type: 'article', gated: await isGatedView(path) }) };
}

export default async function LibraryArticlePage({ params }: { params: Promise<{ section: string; slug: string }> }) {
  const { section, slug } = await params;
  if (!(SECTIONS as readonly string[]).includes(section)) notFound();
  const lang = await getLang();
  const label = isLibraryKey(section) ? LIBRARY_SECTIONS[section].name : 'Wonder';
  const { user, locked } = await pageAccess(`/library/${section}/${slug}`);
  if (locked) {
    // Signed out: the title, the reference and the opening lines, then the free-account card.
    const a = getLibraryArticle(section, slug);
    if (!a) notFound();
    return (
      <div className="shell max-w-4xl">
        <PageHeader crumb={{ href: `/library/${section}`, label: `${t('navLibrary', lang)} · ${label}` }} kicker={`${label} ${a.n}`} title={pick(a.title, lang)} dek={a.ref} />
        <div className="paper rise rise-1 relative mt-10 overflow-hidden !rounded-surface p-6 sm:p-10">
          <p className="max-w-[var(--measure)] text-body leading-relaxed text-[var(--ink-soft)]">{libraryExcerpt(a, lang, 480)}</p>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[var(--glass-strong)] to-transparent" />
        </div>
        <JoinPanel
          lang={lang}
          next={`/library/${section}/${slug}`}
          className="mt-6"
          title={pick({ en: 'The Library is free with an account', es: 'La biblioteca es gratis con una cuenta', pt: 'A biblioteca é grátis com uma conta' }, lang)}
          body={pick({ en: 'A free account opens this article and every other one, with its sources shown, and keeps private notes. No mailing list.', es: 'Una cuenta gratis abre este artículo y todos los demás, con sus fuentes a la vista, y guarda notas privadas. Sin listas de correo.', pt: 'Uma conta grátis abre este artigo e todos os outros, com as fontes à mostra, e guarda notas privadas. Sem lista de e-mails.' }, lang)}
        />
      </div>
    );
  }
  // Remembered for the member home's Explore row (only articles that exist).
  if (user && section !== 'wonder' && getLibraryArticle(section, slug)) await noteVisit(user.id, `library:${section}/${slug}`);
  return (
    <LegacyArticle
      section={section}
      base={`/library/${section}`}
      slug={slug}
      label={label}
      parent={{ href: '/library', label: t('navLibrary', lang) }}
      lang={lang}
      track={section !== 'wonder'}
    />
  );
}
