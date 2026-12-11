import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen, Clock, Compass, HandHeart, HelpCircle, Moon, Sprout, Sunrise } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { CONFIDENCE, pick, type Lang } from '@/lib/i18n';
import { ConfSr } from '@/components/ui';
import { PHOTOS } from '@/lib/photos';
import { seo } from '@/lib/seo';
import { getQuestions } from '@/lib/content';
import { getPractices, PRACTICE_KINDS, type Practice } from '@/lib/practices';
import { followNote } from '@/lib/follow';
import { FOLLOW, FOLLOW_HREF, OPEN_QUESTIONS, PIECE, RHYTHM, RHYTHM_HREF, RHYTHM_READ, RHYTHM_REST, SERVE_KEY, STAGE_NAMES, THRESHOLD_HREF } from '@/lib/follow-copy';
import { FollowNotebook, FollowSpread } from '@/components/follow/follow-parts';
import { lhref } from '@/lib/lang-url';

type T = Record<Lang, string>;

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const title = pick(STAGE_NAMES.rhythm, lang);
  const description = pick(RHYTHM.dek, lang);
  return { title, description, ...seo(RHYTHM_HREF, lang, { title, description }) };
}

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI'];

/** One practice as a ruled row: its kind, title, one line, and how long it takes. */
function PracticeRow({ p, lang }: { p: Practice; lang: Lang }) {
  return (
    <li>
      <Link href={lhref(lang, `/practices/${p.slug}`)} className="ruled-row group grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 py-4 text-[var(--ink)] sm:px-2" data-practice={p.slug}>
        <span className="min-w-0">
          <span className="sans block text-micro font-medium text-[var(--faint)]">{pick(PRACTICE_KINDS[p.kind], lang)}</span>
          <span className="mt-1 block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)]" lang={p.lang}>{p.title}</span>
          <span className="sans mt-1.5 inline-flex items-center gap-1.5 text-small text-[var(--faint)]"><Clock size={13} aria-hidden="true" /> {p.time}</span>
        </span>
        <ArrowRight size={17} aria-hidden="true" className="mt-6 text-[var(--faint)] transition-transform group-hover:translate-x-1 group-hover:text-[var(--accent)]" />
      </Link>
    </li>
  );
}

/**
 * Stage 2: Rhythm, for someone on their own (F40). A hub, not a course: six movements built from
 * what already exists (the practices with their check-ins, the passage reader, the Hard Questions,
 * the notebook and the private stage picker). Any order, no graduation, nothing counted but the
 * practice days the reader chooses to log on each practice's own page.
 */
export default async function RhythmPage() {
  const lang = await getLang();
  const p = (r: T) => pick(r, lang);
  const practices = getPractices(lang);
  const bySlug = new Map(practices.map((x) => [x.slug, x]));
  const read = bySlug.get(RHYTHM_READ);
  const rest = RHYTHM_REST.map((s) => bySlug.get(s)).filter((x): x is Practice => !!x);
  const keep = practices.filter((x) => x.slug !== RHYTHM_READ && !(RHYTHM_REST as readonly string[]).includes(x.slug));
  const questions = getQuestions(lang);
  const open = OPEN_QUESTIONS.map((s) => questions.find((q) => q.slug === s)).filter((q) => !!q);
  const { userId, note } = await followNote(SERVE_KEY);

  const movements: { id: string; icon: React.ReactNode; title: string; body: string; aside?: React.ReactNode; children?: React.ReactNode }[] = [
    {
      id: 'read',
      icon: <BookOpen size={16} aria-hidden="true" />,
      title: p(RHYTHM.readTitle),
      body: p(RHYTHM.readBody),
      children: read && <ul className="ruled m-0 mt-6 list-none p-0"><PracticeRow p={read} lang={lang} /></ul>,
      aside: (
        <Link href={lhref(lang, '/study/words?ref=Mark%201')} className="sans inline-flex min-h-11 items-center gap-1.5 text-small font-medium">
          {p(RHYTHM.readOpen)} <ArrowRight size={14} aria-hidden="true" />
        </Link>
      ),
    },
    {
      id: 'practice',
      icon: <Sprout size={16} aria-hidden="true" />,
      title: p(RHYTHM.practiceTitle),
      body: p(RHYTHM.practiceBody),
      aside: <p className="sans m-0 text-small leading-relaxed text-[var(--ink-soft)]">{p(RHYTHM.practiceAside)}</p>,
      children: <ul className="ruled m-0 mt-6 list-none p-0">{keep.map((x) => <PracticeRow key={x.slug} p={x} lang={lang} />)}</ul>,
    },
    {
      id: 'rest',
      icon: <Moon size={16} aria-hidden="true" />,
      title: p(RHYTHM.restTitle),
      body: p(RHYTHM.restBody),
      children: <ul className="ruled m-0 mt-6 list-none p-0">{rest.map((x) => <PracticeRow key={x.slug} p={x} lang={lang} />)}</ul>,
    },
    {
      id: 'serve',
      icon: <HandHeart size={16} aria-hidden="true" />,
      title: p(RHYTHM.serveTitle),
      body: p(RHYTHM.serveBody),
      children: (
        <div className="mt-6">
          <FollowNotebook
            lang={lang}
            userId={userId}
            itemKey={SERVE_KEY}
            initial={note}
            label={p(RHYTHM.serveLabel)}
            hint={p(RHYTHM.serveHint)}
            placeholder={p(RHYTHM.servePlaceholder)}
            next={`${RHYTHM_HREF}#serve`}
            joinBody={p(PIECE.joinBody)}
          />
        </div>
      ),
    },
    {
      id: 'questions',
      icon: <HelpCircle size={16} aria-hidden="true" />,
      title: p(RHYTHM.questionsTitle),
      body: p(RHYTHM.questionsBody),
      aside: (
        <p className="sans m-0 text-small leading-relaxed text-[var(--ink-soft)]">
          {p(RHYTHM.questionsAside)}{' '}
          {(Object.keys(CONFIDENCE) as (keyof typeof CONFIDENCE)[]).map((k, i, all) => (
            <span key={k}><span className="conf" data-conf={k}><ConfSr lang={lang}>{p(CONFIDENCE[k])}</ConfSr></span>{i < all.length - 1 ? ' ' : ''}</span>
          ))}
        </p>
      ),
      children: (
        <ul className="ruled m-0 mt-6 list-none p-0">
          {open.map((q) => (
            <li key={q.slug}>
              <Link href={lhref(lang, `/questions/${q.slug}`)} className="ruled-row group flex items-center justify-between gap-4 py-3.5 text-[var(--ink)] sm:px-2">
                <span className="text-body leading-snug group-hover:text-[var(--accent-ink)]" lang={q.lang}>{q.title}</span>
                <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-[var(--faint)] transition-transform group-hover:translate-x-1 group-hover:text-[var(--accent)]" />
              </Link>
            </li>
          ))}
        </ul>
      ),
    },
    {
      id: 'where',
      icon: <Compass size={16} aria-hidden="true" />,
      title: p(RHYTHM.whereTitle),
      body: p(RHYTHM.whereBody),
      aside: <p className="sans m-0 text-small leading-relaxed text-[var(--ink-soft)]">{p(RHYTHM.whereAside)}</p>,
      children: (
        <Link href={lhref(lang, '/you#stage')} className="btn btn-ghost btn-sm mt-5">{p(RHYTHM.whereLink)} <ArrowRight size={14} aria-hidden="true" /></Link>
      ),
    },
  ];

  return (
    <div className="shell pb-16">
      <FollowSpread
        lang={lang}
        crumb={{ href: lhref(lang, FOLLOW_HREF), label: p(FOLLOW.name) }}
        kicker={p(STAGE_NAMES.rhythm)}
        title={p(RHYTHM.title)}
        dek={<p className="m-0">{p(RHYTHM.dek)}</p>}
        photo={PHOTOS.course}
        position="50% 55%"
      >
        <nav aria-label={p(RHYTHM.movement)} className="sans mt-7 flex flex-wrap gap-2 text-small">
          {movements.map((m, i) => (
            <a key={m.id} href={`#${m.id}`} className="follow-chip">
              <span aria-hidden="true" className="mono text-micro text-[var(--faint)]">{NUMERALS[i]}</span> {m.title}
            </a>
          ))}
        </nav>
      </FollowSpread>

      <div className="annotated mt-14 sm:mt-20">
        <div className="annot-main">
          <ol className="m-0 list-none p-0">
            {movements.map((m, i) => (
              <li key={m.id} id={m.id} className="follow-movement scroll-mt-28">
                <div className="annot-row">
                  <div className="min-w-0">
                    <p className="margin-kicker flex items-center gap-2">{m.icon} {p(RHYTHM.movement)} {NUMERALS[i]}</p>
                    <h2 id={`${m.id}-h`} className="text-heading font-medium leading-tight tracking-[-.012em]">{m.title}</h2>
                    <p className="mt-3 max-w-[60ch] text-body leading-relaxed text-[var(--ink-soft)]">{m.body}</p>
                  </div>
                  {m.aside ? <div className="annot-m">{m.aside}</div> : <div aria-hidden="true" />}
                </div>
                {m.children}
              </li>
            ))}
          </ol>

          <section className="follow-end mt-16 border-t border-[var(--rule-strong)] pt-8" aria-labelledby="end-h">
            <h2 id="end-h" className="flex items-center gap-2 text-title font-medium leading-snug"><Sunrise size={18} aria-hidden="true" className="text-[var(--accent-ink)]" /> {p(RHYTHM.endTitle)}</h2>
            <p className="mt-3 max-w-[60ch] text-ui leading-relaxed text-[var(--ink-soft)]">{p(RHYTHM.endBody)}</p>
            <p className="sans mt-4 flex flex-wrap gap-x-6 gap-y-1 text-small font-medium">
              <Link href={lhref(lang, THRESHOLD_HREF)} className="inline-flex min-h-11 items-center gap-1.5">{p(RHYTHM.thresholdLink)} <ArrowRight size={14} aria-hidden="true" /></Link>
              <Link href={lhref(lang, FOLLOW_HREF)} className="inline-flex min-h-11 items-center gap-1.5">{p(PIECE.back)} <ArrowRight size={14} aria-hidden="true" /></Link>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
