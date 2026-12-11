import { getCurrentUser } from '@/lib/session';
import { JoinPanel, LockMark } from '@/components/member-gate';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLang } from '@/lib/lang';
import { getLibrary, LIBRARY_SECTIONS, libraryAudience, libraryExcerpt, libraryMinutes, type LibraryArticle, type LibraryKey } from '@/lib/content';
import { indexMember } from '@/lib/indexes';
import { pick, t, type Lang } from '@/lib/i18n';
import { ArrowRight, BookmarkCheck, Clock, Feather, ScrollText, Sprout } from 'lucide-react';
import { IconTile, PageHeader } from '@/components/ui';
import { CatalogFilter } from '@/components/indexes/catalog-filter';
import { catalogLabels, IX } from '@/components/indexes/copy';
import { seo } from '@/lib/seo';
import { lhref } from '@/lib/lang-url';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const title = pick({ en: 'Library', es: 'Biblioteca', pt: 'Biblioteca' }, lang);
  const description = pick({ en: 'Sermons with their research shown, word studies, and studies of where the biblical texts came from.', es: 'Sermones con su investigación a la vista, estudios de palabras y estudios de dónde vienen los textos bíblicos.', pt: 'Sermões com a pesquisa à mostra, estudos de palavras e estudos de onde vieram os textos bíblicos.' }, lang);
  return { title, description, ...seo('/library', lang, { title, description }) };
}

const C = {
  shelf: { en: 'Shelf', es: 'Estante', pt: 'Estante' },
  entries: { en: 'entries', es: 'entradas', pt: 'entradas' },
  howWorks: { en: 'How this shelf works', es: 'Cómo funciona este estante', pt: 'Como funciona esta estante' },
  wholeShelf: { en: 'The whole shelf', es: 'Todo el estante', pt: 'A estante inteira' },
  pickUp: { en: 'Pick up where you left off', es: 'Sigue donde te quedaste', pt: 'Continue de onde parou' },
  startWith: { en: 'Start with', es: 'Empieza por', pt: 'Comece por' },
  lastOpened: { en: 'Last opened', es: 'Lo último que abriste', pt: 'O último que você abriu' },
  open: { en: 'Open the article', es: 'Abrir el artículo', pt: 'Abrir o artigo' },
  continue: { en: 'Continue reading', es: 'Seguir leyendo', pt: 'Continuar lendo' },
} as const;

const ICONS: Record<LibraryKey, React.ReactNode> = { reflections: <Feather size={20} />, roots: <Sprout size={20} />, provenance: <ScrollText size={20} /> };

function Spine({ a, shelf, lang, signedIn, last }: { a: LibraryArticle; shelf: LibraryKey; lang: Lang; signedIn: boolean; last: boolean }) {
  const href = `/library/${shelf}/${a.slug}`;
  const own = lang === 'en' || a.langs.includes(lang) ? undefined : 'en';
  return (
    <li data-item="" data-href={href} data-group={shelf} className="entry">
      <div className="spine">
        <p className="mono m-0 text-micro font-medium tracking-[.02em] text-[var(--shelf)]">{a.ref}</p>
        <h3 className="mt-2 text-body font-medium leading-snug" lang={own}>
          <Link href={lhref(lang, href)} className="entry-link entry-title text-[var(--ink)]">{pick(a.title, lang)}</Link>
        </h3>
        <p className="entry-clamp mt-2 text-small leading-relaxed text-[var(--ink-soft)]" lang={own}>{libraryExcerpt(a, lang, 150)}</p>
        <div className="sans mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 pt-4 text-small text-[var(--faint)]">
          <span className="inline-flex items-center gap-1.5"><Clock size={13} aria-hidden="true" /> {libraryMinutes(a, lang)} {pick(IX.minRead, lang)}</span>
          {lang !== 'en' && !a.langs.includes(lang) && <span className="pill !px-2 !py-[.2rem]">{t('inEnglish', lang)}</span>}
          {last && <span className="pill pill-accent"><BookmarkCheck size={12} aria-hidden="true" /> {pick(C.lastOpened, lang)}</span>}
          <span className="ml-auto inline-flex items-center gap-2">
            {!signedIn && <LockMark label={t('freeAccountNeeded', lang)} />}
            <ArrowRight size={16} aria-hidden="true" className="entry-arrow" />
          </span>
        </div>
      </div>
    </li>
  );
}

export default async function LibraryPage() {
  // The index is open to anyone; the articles themselves need a free account.
  const [user, lang] = await Promise.all([getCurrentUser(), getLang()]);
  const member = user ? await indexMember(user.id, lang) : null;
  const lib = getLibrary();
  const keys = Object.keys(LIBRARY_SECTIONS) as LibraryKey[];
  // Each shelf's "about" entry explains its method; it heads the shelf instead of sitting on it.
  const shelves = keys.map((key) => ({ key, about: lib[key].articles.find((a) => a.slug === 'about'), books: lib[key].articles.filter((a) => a.slug !== 'about') }));
  const total = shelves.reduce((n, s) => n + s.books.length, 0);

  // Featured: the member's last Library article, else the first entry of the first shelf.
  const lastKey = member?.lastLibrary?.itemKey.match(/^library:([a-z0-9-]+)\/([a-z0-9-]+)$/);
  const lastShelf = lastKey && keys.includes(lastKey[1] as LibraryKey) ? (lastKey[1] as LibraryKey) : null;
  const lastBook = lastShelf ? shelves.find((s) => s.key === lastShelf)?.books.find((a) => a.slug === lastKey![2]) : undefined;
  const feature = lastBook && lastShelf ? { shelf: lastShelf, a: lastBook, resume: true } : { shelf: shelves[0].key, a: shelves[0].books[0], resume: false };
  const featureLang = !feature.a || lang === 'en' || feature.a.langs.includes(lang) ? undefined : 'en';

  const labels = catalogLabels(lang, {
    where: { en: 'the Library', es: 'la biblioteca', pt: 'a biblioteca' },
    placeholder: { en: 'Search the Library', es: 'Busca en la biblioteca', pt: 'Busque na biblioteca' },
    noun: { en: 'entries', es: 'entradas', pt: 'entradas' },
  });

  return (
    <div className="shell pb-16">
      <PageHeader
        kicker={t('navLibrary', lang)}
        title={pick({ en: 'The working, shown.', es: 'El trabajo, a la vista.', pt: 'O trabalho, à mostra.' }, lang)}
        dek={pick(
          {
            en: 'The research underneath everything else here. Every entry shows its sources and how confident the scholarship is, claim by claim. Originally published as Marginalia.',
            es: 'La investigación que sostiene todo lo demás. Cada entrada muestra sus fuentes y qué tan segura es la investigación, afirmación por afirmación. Publicado originalmente como Marginalia.',
            pt: 'A pesquisa por trás de todo o resto. Cada entrada mostra suas fontes e o grau de certeza da pesquisa, afirmação por afirmação. Publicado originalmente como Marginalia.',
          },
          lang,
        )}
      >
        <dl className="sans rise rise-1 mt-6 flex flex-wrap gap-x-8 gap-y-3 text-small text-[var(--ink-soft)]">
          {shelves.map((s) => (
            <div key={s.key} className={`shelf-${s.key} flex items-center gap-2`}>
              <span aria-hidden="true" className="h-3 w-1 rounded-full bg-[var(--shelf)]" />
              <dt className="font-semibold text-[var(--ink)]">{LIBRARY_SECTIONS[s.key].name}</dt>
              <dd className="m-0">{s.books.length} {pick(C.entries, lang)}</dd>
            </div>
          ))}
        </dl>
      </PageHeader>

      {!user && (
        <JoinPanel
          lang={lang}
          next="/library"
          className="mt-10"
          title={pick({ en: 'The Library is free. You just need an account.', es: 'La biblioteca es gratis. Solo necesitas una cuenta.', pt: 'A biblioteca é grátis. Você só precisa de uma conta.' }, lang)}
          body={pick({ en: 'Browse everything here. A free account opens each article, keeps your place and holds private notes. No mailing list.', es: 'Mira todo lo que hay. Una cuenta gratis abre cada artículo, guarda dónde vas y tus notas privadas. Sin listas de correo.', pt: 'Veja tudo o que há. Uma conta grátis abre cada artigo, guarda onde você está e suas notas privadas. Sem lista de e-mails.' }, lang)}
        />
      )}

      <CatalogFilter
        scope="/library/"
        total={total}
        groups={shelves.map((s) => ({ id: s.key, label: LIBRARY_SECTIONS[s.key].name, count: s.books.length }))}
        labels={labels}
      >
        {feature.a && (
          <section data-feature="" aria-labelledby="lib-featured" className={`shelf-${feature.shelf} mt-10`}>
            <article className="entry feature-card grid gap-5 p-6 sm:p-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
              <div className="min-w-0">
                <p id="lib-featured" className="kicker kicker-accent">{feature.resume ? pick(C.pickUp, lang) : `${pick(C.startWith, lang)} · ${LIBRARY_SECTIONS[feature.shelf].name}`}</p>
                <p className="mono mt-4 text-small text-[var(--shelf)]">{feature.a.ref}</p>
                <h2 className="mt-1 text-heading font-medium leading-[1.12] tracking-[-.012em]" lang={featureLang}>
                  <Link href={lhref(lang, `/library/${feature.shelf}/${feature.a.slug}`)} className="entry-link entry-title text-[var(--ink)]">{pick(feature.a.title, lang)}</Link>
                </h2>
                <p className="mt-3 max-w-[62ch] text-body leading-relaxed text-[var(--ink-soft)]" lang={featureLang}>{libraryExcerpt(feature.a, lang, 260)}</p>
              </div>
              <div className="sans flex flex-wrap items-center gap-3 text-small text-[var(--faint)] md:flex-col md:items-end">
                <span className="btn btn-sm" aria-hidden="true">{feature.resume ? pick(C.continue, lang) : pick(C.open, lang)} <ArrowRight size={14} /></span>
                <span className="inline-flex items-center gap-1.5"><Clock size={13} aria-hidden="true" /> {libraryMinutes(feature.a, lang)} {pick(IX.minRead, lang)}</span>
                {featureLang && <span className="pill !px-2 !py-[.2rem]">{t('inEnglish', lang)}</span>}
              </div>
            </article>
          </section>
        )}

        {shelves.map((s) => (
          <section key={s.key} data-section="" className={`shelf-${s.key} mt-12`} aria-labelledby={`lib-${s.key}`}>
            <header className="mb-5 grid gap-x-6 gap-y-3 border-b border-[var(--rule-strong)] pb-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
              <div className="flex min-w-0 items-start gap-4">
                <IconTile className="!border-transparent !bg-[color-mix(in_srgb,var(--shelf)_12%,transparent)] !text-[var(--shelf)]">{ICONS[s.key]}</IconTile>
                <div className="min-w-0">
                  <p className="kicker">{pick(C.shelf, lang)} · {s.books.length} {pick(C.entries, lang)}</p>
                  <h2 id={`lib-${s.key}`} className="mt-1 text-heading font-medium leading-tight tracking-[-.012em]">{LIBRARY_SECTIONS[s.key].name}</h2>
                  <p className="mt-1 text-ui italic leading-snug text-[var(--ink-soft)]">{pick(LIBRARY_SECTIONS[s.key].blurb, lang)}</p>
                  {libraryAudience(s.key, lang) && <p className="sans mt-2 max-w-[60ch] text-small leading-snug text-[var(--faint)]">{libraryAudience(s.key, lang)}</p>}
                </div>
              </div>
              <div className="sans flex flex-wrap items-center gap-x-5 gap-y-1 text-small font-medium md:justify-end">
                {s.about && <Link href={lhref(lang, `/library/${s.key}/about`)} className="inline-flex min-h-11 items-center">{pick(C.howWorks, lang)}</Link>}
                <Link href={lhref(lang, `/library/${s.key}`)} className="group inline-flex min-h-11 items-center gap-1.5">
                  {pick(C.wholeShelf, lang)} <ArrowRight size={14} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </header>
            <ul className="shelf-row scrollbar-none m-0 list-none" aria-label={LIBRARY_SECTIONS[s.key].name}>
              {s.books.map((a) => (
                <Spine key={a.slug} a={a} shelf={s.key} lang={lang} signedIn={!!user} last={!!lastBook && lastShelf === s.key && lastBook.slug === a.slug} />
              ))}
            </ul>
          </section>
        ))}
      </CatalogFilter>
    </div>
  );
}
