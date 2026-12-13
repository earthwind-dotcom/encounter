import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check, HeartHandshake, LifeBuoy, Minus, Scale, ShieldCheck, Sprout, X } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { pick, type Lang } from '@/lib/i18n';
import { IconTile, PageHeader } from '@/components/ui';
import { seo } from '@/lib/seo';
import { lhref } from '@/lib/lang-url';
import {
  ACCESS,
  CARE,
  CARE_DOES,
  CARE_DOESNT,
  COLUMNS,
  HARM_STEPS,
  HEAD,
  LEADER,
  LEADERS,
  NOW,
  ON_THIS_PAGE,
  REPORTING,
  SAFEGUARDING_PATH,
  SECTIONS,
  WHO,
  YOUNG,
  accessRows,
  leaderRoutes,
  type Access,
  type Column,
} from '@/lib/safeguarding';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get the signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const title = pick(HEAD.kicker, lang);
  const description = pick(HEAD.dek, lang);
  return { title, description, ...seo(SAFEGUARDING_PATH, lang, { title, description }) };
}

const COLS = Object.keys(COLUMNS) as Column[];
const pad = (n: number) => String(n).padStart(2, '0');

function AccessMark({ a, lang }: { a: Access; lang: Lang }) {
  const Icon = a === 'yes' ? Check : a === 'no' ? X : Minus;
  const tone =
    a === 'yes'
      ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
      : a === 'total'
        ? 'bg-[color-mix(in_srgb,var(--gold)_14%,transparent)] text-[var(--gold)]'
        : 'bg-[var(--glass-inner-2)] text-[var(--faint)]';
  return (
    <span className="sans inline-flex items-center gap-2 text-small">
      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${tone}`} aria-hidden="true"><Icon size={13} strokeWidth={2.5} /></span>
      <span className={a === 'no' ? 'text-[var(--faint)]' : 'text-[var(--ink)]'}>{pick(ACCESS[a], lang)}</span>
    </span>
  );
}

function Section({ id, n, title, children, className = '' }: { id: string; n: number; title: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={`scroll-mt-28 ${className}`}>
      <p className="kicker kicker-accent">{pad(n)}</p>
      <h2 id={`${id}-h`} className="mt-2 text-heading font-medium leading-tight tracking-[-.012em]">{title}</h2>
      {children}
    </section>
  );
}

/** /safeguarding (F122): who can read what, what happens on a disclosure, concerns about leaders, the care person. */
export default async function Safeguarding() {
  const lang = await getLang();
  const p = (r: Record<Lang, string>) => pick(r, lang);
  const rows = accessRows();
  const routes = leaderRoutes();
  const toc: [string, string][] = [
    ['who', p(SECTIONS.who)],
    ['harm', p(SECTIONS.harm)],
    ['leader', p(SECTIONS.leader)],
    ['care', p(SECTIONS.care)],
    ['young', p(SECTIONS.young)],
    ['leaders', p(SECTIONS.leaders)],
  ];

  return (
    <div className="shell">
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_minmax(0,400px)] lg:gap-14">
        <PageHeader kicker={p(HEAD.kicker)} title={p(HEAD.title)} dek={p(HEAD.dek)}>
          <nav aria-label={p(ON_THIS_PAGE)} className="mt-8">
            <p className="kicker">{p(ON_THIS_PAGE)}</p>
            <ul className="sans mt-3 flex list-none flex-wrap gap-2 p-0">
              {toc.map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`} className="pill inline-flex min-h-11 items-center !px-3.5 text-small text-[var(--ink-soft)] no-underline hover:text-[var(--accent-ink)]">{label}</a>
                </li>
              ))}
            </ul>
          </nav>
        </PageHeader>
        <aside aria-labelledby="now-h" className="paper rise rise-1 relative overflow-hidden rounded-surface p-6 sm:p-7 lg:mt-16">
          <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[var(--danger)] to-[var(--accent)]" />
          <span className="grid h-11 w-11 place-items-center rounded-control bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] text-[var(--danger)]"><LifeBuoy size={20} aria-hidden="true" /></span>
          <h2 id="now-h" className="mt-4 text-title font-medium leading-snug">{p(NOW.title)}</h2>
          <p className="mt-2 text-ui leading-relaxed text-[var(--ink-soft)]">{p(NOW.body)}</p>
          <Link href={lhref(lang, '/talk')} className="btn btn-sm mt-5 min-h-11">{p(NOW.link)} <ArrowRight size={15} aria-hidden="true" /></Link>
        </aside>
      </div>

      <div className="mt-16 space-y-16 sm:mt-20 sm:space-y-20">
        <Section id="who" n={1} title={p(SECTIONS.who)}>
          <p className="dek mt-4">{p(WHO.intro)}</p>
          <div className="paper rise rise-2 mt-8 overflow-hidden rounded-surface">
            {/* Desktop: the matrix. */}
            <table className="sans hidden w-full border-collapse text-left md:table">
              <thead>
                <tr className="border-b border-[var(--rule-strong)] text-micro text-[var(--faint)]">
                  <th scope="col" className="w-[30%] px-6 py-4 font-medium">{p(WHO.thing)}</th>
                  {COLS.map((c) => (
                    <th key={c} scope="col" className="px-4 py-4 font-medium">{p(COLUMNS[c])}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key} className="border-t border-[var(--rule)] align-top first:border-t-0">
                    <th scope="row" className="px-6 py-5 font-normal">
                      <span className="block text-ui font-medium text-[var(--ink)]">{p(r.what)}</span>
                      {r.note && <span className="mt-1 block text-small leading-relaxed text-[var(--ink-soft)]">{p(r.note)}</span>}
                    </th>
                    {COLS.map((c) => (
                      <td key={c} className="px-4 py-5"><AccessMark a={r.cells[c]} lang={lang} /></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {/* Phone: one card per thing. */}
            <ul className="list-none p-0 md:hidden">
              {rows.map((r) => (
                <li key={r.key} className="border-t border-[var(--rule)] p-5 first:border-t-0">
                  <p className="text-ui font-medium leading-snug">{p(r.what)}</p>
                  {r.note && <p className="sans mt-1 text-small leading-relaxed text-[var(--ink-soft)]">{p(r.note)}</p>}
                  <dl className="well mt-4 divide-y divide-[var(--rule)] px-3.5">
                    {COLS.map((c) => (
                      <div key={c} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5">
                        <dt className="sans text-small text-[var(--ink-soft)]">{p(COLUMNS[c])}</dt>
                        <dd className="m-0"><AccessMark a={r.cells[c]} lang={lang} /></dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
          </div>
          <p className="sans mt-4 text-small"><Link href={lhref(lang, '/privacy')}>{p(WHO.privacy)}</Link></p>
        </Section>

        <Section id="harm" n={2} title={p(SECTIONS.harm)}>
          <ol className="mt-8 grid list-none gap-x-10 gap-y-0 p-0 md:grid-cols-2">
            {HARM_STEPS.map((s, i) => (
              <li key={i} className="flex gap-5 border-t border-[var(--rule-strong)] py-6">
                <span className="mono pt-1 text-small text-[var(--accent-ink)]" aria-hidden="true">{pad(i + 1)}</span>
                <div>
                  <h3 className="text-body font-medium leading-snug">{p(s.title)}</h3>
                  <p className="mt-1.5 text-ui leading-relaxed text-[var(--ink-soft)]">{p(s.body)}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="well mt-4 flex flex-col gap-4 p-5 sm:flex-row sm:p-6">
            <IconTile><Scale size={19} aria-hidden="true" /></IconTile>
            <div>
              <h3 className="sans text-ui font-semibold">{p(REPORTING.title)}</h3>
              <p className="mt-1.5 max-w-[70ch] text-ui leading-relaxed text-[var(--ink-soft)]">{p(REPORTING.body)}</p>
            </div>
          </div>
        </Section>

        <Section id="leader" n={3} title={p(SECTIONS.leader)}>
          <p className="dek mt-4">{p(LEADER.intro)}</p>
          <ul className="mt-8 grid list-none gap-4 p-0 sm:grid-cols-2">
            {routes.map((r, i) => {
              const body = (
                <>
                  <span className="kicker kicker-accent">{pad(i + 1)}</span>
                  <span className="mt-2 flex items-center gap-2 text-body font-medium leading-snug">
                    {p(r.title)}
                    {r.href && <ArrowRight size={16} aria-hidden="true" className="text-[var(--accent)]" />}
                  </span>
                  <span className="mt-2 block text-ui leading-relaxed text-[var(--ink-soft)]">{p(r.body)}</span>
                </>
              );
              return (
                <li key={i} className="flex">
                  {r.href ? (
                    <Link href={lhref(lang, r.href)} className="paper lift flex w-full flex-col rounded-surface p-6 text-[var(--ink)] no-underline">{body}</Link>
                  ) : (
                    <div className="paper flex w-full flex-col rounded-surface p-6">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Section>

        <Section id="care" n={4} title={p(SECTIONS.care)}>
          <p className="dek mt-4">{p(CARE.intro)}</p>
          <div className="paper mt-8 grid overflow-hidden rounded-surface md:grid-cols-2">
            <div className="p-6 sm:p-8">
              <h3 className="sans flex items-center gap-2.5 text-ui font-semibold"><HeartHandshake size={18} aria-hidden="true" className="text-[var(--ok)]" /> {p(CARE.does)}</h3>
              <ul className="mt-4 list-none space-y-3 p-0">
                {CARE_DOES.map((d, i) => (
                  <li key={i} className="flex gap-3 text-ui leading-relaxed">
                    <Check size={16} aria-hidden="true" className="mt-1 shrink-0 text-[var(--ok)]" /> <span>{p(d)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="border-t border-[var(--rule)] bg-[var(--glass-inner-2)] p-6 sm:p-8 md:border-l md:border-t-0">
              <h3 className="sans flex items-center gap-2.5 text-ui font-semibold"><X size={18} aria-hidden="true" className="text-[var(--faint)]" /> {p(CARE.doesnt)}</h3>
              <ul className="mt-4 list-none space-y-3 p-0">
                {CARE_DOESNT.map((d, i) => (
                  <li key={i} className="flex gap-3 text-ui leading-relaxed text-[var(--ink-soft)]">
                    <Minus size={16} aria-hidden="true" className="mt-1 shrink-0 text-[var(--faint)]" /> <span>{p(d)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="sans mt-4 max-w-[70ch] text-small leading-relaxed text-[var(--ink-soft)]">{p(CARE.status)}</p>
        </Section>

        <div className="grid gap-12 md:grid-cols-2 md:gap-10">
          <Section id="young" n={5} title={p(SECTIONS.young)}>
            <div className="mt-5 flex gap-4">
              <IconTile><Sprout size={19} aria-hidden="true" /></IconTile>
              <p className="text-ui leading-relaxed text-[var(--ink-soft)]">{p(YOUNG.body)}</p>
            </div>
          </Section>
          <Section id="leaders" n={6} title={p(SECTIONS.leaders)}>
            <div className="mt-5 flex gap-4">
              <IconTile><ShieldCheck size={19} aria-hidden="true" /></IconTile>
              <div>
                <p className="text-ui leading-relaxed text-[var(--ink-soft)]">{p(LEADERS.body)}</p>
                <p className="sans mt-3 text-small"><Link href={lhref(lang, '/facilitate/group-kit')}>{p(LEADERS.link)}</Link></p>
              </div>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
