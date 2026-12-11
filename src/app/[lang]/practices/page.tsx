import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen, Check, Clock, Hand, Hourglass, Moon, PenLine, Users, Wind } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { pick, t, type Lang } from '@/lib/i18n';
import { getSessions } from '@/lib/content';
import { getCurrentUser } from '@/lib/session';
import { indexMember } from '@/lib/indexes';
import { fill } from '@/lib/index-filter';
import { getPractices, goesBadly, PRACTICE_KINDS, practiceKey, type Practice, type PracticeKind } from '@/lib/practices';
import { PageHeader } from '@/components/ui';
import { CatalogFilter } from '@/components/indexes/catalog-filter';
import { catalogLabels, IX } from '@/components/indexes/copy';
import { P } from './copy';
import { seo } from '@/lib/seo';
import { lhref } from '@/lib/lang-url';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const title = pick(P.name, lang);
  const description = pick(P.dek, lang);
  return { title, description, ...seo('/practices', lang, { title, description }) };
}

/** Seven kinds is too many chips for eight practices; the filter groups them in three. */
const GROUPS: { id: string; kinds: PracticeKind[]; name: Record<Lang, string>; lead: Record<Lang, string> }[] = [
  {
    id: 'words',
    kinds: ['words', 'reading'],
    name: { en: 'Words and reading', es: 'Palabras y lectura', pt: 'Palavras e leitura' },
    lead: { en: 'Writing it down, or reading slowly enough to notice.', es: 'Escribirlo, o leer lo bastante despacio para notar.', pt: 'Escrever, ou ler devagar o bastante para perceber.' },
  },
  {
    id: 'stillness',
    kinds: ['body', 'quiet', 'rest'],
    name: { en: 'Stillness and rest', es: 'Quietud y descanso', pt: 'Quietude e descanso' },
    lead: { en: 'Breath, silence and stopping, for when words run out.', es: 'Respiración, silencio y pausa, para cuando se acaban las palabras.', pt: 'Respiração, silêncio e pausa, para quando as palavras acabam.' },
  },
  {
    id: 'together',
    kinds: ['hands', 'people'],
    name: { en: 'Hands and people', es: 'Manos y personas', pt: 'Mãos e pessoas' },
    lead: { en: 'Making something, or saying it out loud to someone you trust.', es: 'Hacer algo, o decirlo en voz alta a alguien de confianza.', pt: 'Fazer algo, ou dizer em voz alta a alguém de confiança.' },
  },
];
const groupOf = (k: PracticeKind) => GROUPS.find((g) => g.kinds.includes(k))?.id ?? 'stillness';

const KIND_ICON: Record<PracticeKind, React.ReactNode> = {
  words: <PenLine size={15} aria-hidden="true" />,
  reading: <BookOpen size={15} aria-hidden="true" />,
  body: <Wind size={15} aria-hidden="true" />,
  quiet: <Moon size={15} aria-hidden="true" />,
  rest: <Hourglass size={15} aria-hidden="true" />,
  hands: <Hand size={15} aria-hidden="true" />,
  people: <Users size={15} aria-hidden="true" />,
};

const C = {
  goesBadly: { en: 'If it goes badly', es: 'Si sale mal', pt: 'Se der errado' },
  tryOn: P.passage,
  tried: { en: 'Tried', es: 'Probada', pt: 'Experimentada' },
  days: { en: 'Checked in {n} days', es: 'Registrada {n} días', pt: 'Registrada {n} dias' },
  day: { en: 'Checked in once', es: 'Registrada una vez', pt: 'Registrada uma vez' },
  thisWeek: { en: 'This week’s practice · Session {n}', es: 'La práctica de esta semana · Sesión {n}', pt: 'A prática desta semana · Sessão {n}' },
  startHere: { en: 'Not sure where to start?', es: '¿No sabes por dónde empezar?', pt: 'Não sabe por onde começar?' },
  open: { en: 'Open the practice', es: 'Abrir la práctica', pt: 'Abrir a prática' },
} as const;

function Meta({ p, lang, tried, days }: { p: Practice; lang: Lang; tried: boolean; days: number }) {
  return (
    <div className="sans flex flex-wrap items-center gap-x-3 gap-y-2 text-small text-[var(--faint)]">
      <span className="time-badge"><Clock size={13} aria-hidden="true" /> {p.time}</span>
      {p.passage && <span>{pick(C.tryOn, lang)} {p.passage}</span>}
      {lang !== 'en' && !p.translated && <span className="pill !px-2 !py-[.2rem]">{t('inEnglish', lang)}</span>}
      {(tried || days > 0) && (
        <span className="pill pill-ok">
          <Check size={12} aria-hidden="true" /> {days > 1 ? fill(pick(C.days, lang), { n: days }) : days === 1 ? pick(C.day, lang) : pick(C.tried, lang)}
        </span>
      )}
    </div>
  );
}

export default async function PracticesPage() {
  const lang = await getLang();
  const practices = getPractices(lang);
  const user = await getCurrentUser();
  const member = user ? await indexMember(user.id, lang) : null;
  const session = member?.session ?? null;
  const sessionPractice = session !== null ? getSessions(lang).find((s) => s.n === session)?.practiceSlug : undefined;
  const isMine = (p: Practice) => !!sessionPractice && p.slug === sessionPractice;
  const tried = (p: Practice) => !!member?.done.has(practiceKey(p.slug));
  const days = (p: Practice) => member?.practiceDays.get(p.slug) ?? 0;

  const featured = practices.find(isMine) ?? practices.find((p) => p.slug === 'walk-back') ?? practices[0];
  const featureKicker = featured && isMine(featured) ? fill(pick(C.thisWeek, lang), { n: session ?? '' }) : pick(C.startHere, lang);
  const mineCount = practices.filter(isMine).length;

  const labels = catalogLabels(lang, {
    where: P.name,
    placeholder: { en: 'Search the practices', es: 'Busca en las prácticas', pt: 'Busque nas práticas' },
    noun: { en: 'practices', es: 'prácticas', pt: 'práticas' },
  });

  return (
    <div className="shell pb-16">
      <PageHeader kicker={pick(P.name, lang)} title={pick(P.title, lang)} dek={pick(P.dek, lang)} />

      <CatalogFilter
        scope="/practices/"
        total={practices.length}
        groups={GROUPS.map((g) => ({ id: g.id, label: pick(g.name, lang), count: practices.filter((p) => groupOf(p.kind) === g.id).length })).filter((g) => g.count > 0)}
        mine={member && session !== null && mineCount > 0 ? { label: fill(pick(IX.forSession, lang), { n: session }), count: mineCount } : null}
        labels={labels}
      >
        {featured && (
          <section data-feature="" aria-labelledby="p-featured" className="mt-10">
            <article className="entry feature-card grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-10">
              <div className="min-w-0">
                <p id="p-featured" className="kicker kicker-accent">{featureKicker}</p>
                <p className="sans mt-4 inline-flex items-center gap-2 text-small font-medium text-[var(--ink-soft)]">{KIND_ICON[featured.kind]} {pick(PRACTICE_KINDS[featured.kind], lang)}</p>
                <h2 className="mt-2 text-heading font-medium leading-[1.12] tracking-[-.012em]" lang={featured.lang}>
                  <Link href={lhref(lang, `/practices/${featured.slug}`)} className="entry-link entry-title text-[var(--ink)]">{featured.title}</Link>
                </h2>
                <p className="mt-3 max-w-[56ch] text-body leading-relaxed text-[var(--ink-soft)]" lang={featured.lang}>{featured.short}</p>
                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <span className="btn btn-sm" aria-hidden="true">{pick(C.open, lang)} <ArrowRight size={14} /></span>
                  <Meta p={featured} lang={lang} tried={tried(featured)} days={days(featured)} />
                </div>
              </div>
              <aside className="goes-badly !mt-0 self-start p-5" aria-label={pick(C.goesBadly, lang)}>
                <p className="kicker">{pick(C.goesBadly, lang)}</p>
                <p className="mt-2 text-ui italic leading-relaxed text-[var(--ink-soft)]" lang={featured.lang}>{goesBadly(featured, 320)}</p>
              </aside>
            </article>
          </section>
        )}

        {GROUPS.map((g) => {
          const items = practices.filter((p) => groupOf(p.kind) === g.id);
          if (!items.length) return null;
          return (
            <section key={g.id} data-section="" className="mt-12" aria-labelledby={`pg-${g.id}`}>
              <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-[var(--rule-strong)] pb-3">
                <h2 id={`pg-${g.id}`} className="text-heading font-medium leading-tight tracking-[-.012em]">{pick(g.name, lang)}</h2>
                <p className="m-0 text-ui italic text-[var(--ink-soft)]">{pick(g.lead, lang)}</p>
              </div>
              <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-2">
                {items.map((p) => (
                  <li key={p.slug} data-item="" data-href={`/practices/${p.slug}`} data-group={g.id} data-mine={isMine(p) ? '1' : undefined} className="entry">
                    <div className="practice-tile">
                      <p className="sans m-0 inline-flex items-center gap-2 text-small font-medium text-[var(--ink-soft)]">{KIND_ICON[p.kind]} {pick(PRACTICE_KINDS[p.kind], lang)}</p>
                      <h3 className="mt-2 text-title font-medium leading-snug" lang={p.lang}>
                        <Link href={lhref(lang, `/practices/${p.slug}`)} className="entry-link entry-title text-[var(--ink)]">{p.title}</Link>
                      </h3>
                      <p className="mt-2 text-ui leading-normal text-[var(--ink-soft)]" lang={p.lang}>{p.short}</p>
                      <div className="goes-badly">
                        <p className="kicker !text-[.68rem]">{pick(C.goesBadly, lang)}</p>
                        <p className="entry-clamp mt-1 text-small italic leading-relaxed text-[var(--ink-soft)]" lang={p.lang}>{goesBadly(p)}</p>
                      </div>
                      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
                        <Meta p={p} lang={lang} tried={tried(p)} days={days(p)} />
                        <ArrowRight size={18} aria-hidden="true" className="entry-arrow mb-1 shrink-0 text-[var(--faint)]" />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </CatalogFilter>
    </div>
  );
}
