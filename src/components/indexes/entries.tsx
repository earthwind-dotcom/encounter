import Link from 'next/link';
import { ArrowRight, Check, Clock } from 'lucide-react';
import { EvidenceBar } from '@/components/ui';
import { pick, t, type Lang } from '@/lib/i18n';
import { IX } from './copy';
import { lhref } from '@/lib/lang-url';

/** The session tags under an entry: each opens that session; the member's current one is lit. */
export function SessionTags({ sessions, current, lang }: { sessions: number[]; current: number | null; lang: Lang }) {
  if (!sessions.length) return null;
  return (
    <span className="entry-over flex flex-wrap items-center gap-1.5">
      {sessions.map((n) => (
        <Link key={n} href={lhref(lang, `/course/${n}`)} className="session-tag" data-current={n === current ? '' : undefined} aria-label={`${pick(IX.session, lang)} ${n}${n === current ? ` (${pick({ en: 'your session', es: 'tu sesión', pt: 'sua sessão' }, lang)})` : ''}`}>
          {pick(IX.session, lang)} {n}
        </Link>
      ))}
    </span>
  );
}

export interface QuestionEntry {
  slug: string;
  title: string;
  short: string;
  theme: string;
  labels: string[];
  minutes: number;
  sessions: number[];
  number: number;
  done: boolean;
  mine: boolean;
  inEnglish?: string;
}

/** One Hard Question in the index: number, title, the question in a line, the evidence, time and sessions. */
export function QuestionRow({ q, member, current, lang, showUnread = true }: { q: QuestionEntry; member: boolean; current: number | null; lang: Lang; showUnread?: boolean }) {
  const href = `/questions/${q.slug}`;
  return (
    <li data-item="" data-href={href} data-group={q.theme} data-mine={q.mine ? '1' : undefined} data-done={q.done ? '1' : undefined} className="entry ruled-row grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 py-5 sm:grid-cols-[2.4rem_minmax(0,1fr)_auto] sm:px-2 sm:py-6">
      <span className="mono hidden pt-1 text-micro text-[var(--accent-ink)] sm:block" aria-hidden="true">{String(q.number).padStart(2, '0')}</span>
      <div className="min-w-0">
        <h3 className="m-0 text-body font-medium leading-snug" lang={q.inEnglish ? 'en' : undefined}>
          <Link href={lhref(lang, href)} className="entry-link entry-title text-[var(--ink)]">{q.title}</Link>
        </h3>
        <p lang={q.inEnglish ? 'en' : undefined} className="entry-clamp mt-1.5 max-w-[68ch] text-ui leading-normal text-[var(--ink-soft)]">{q.short}</p>
        <EvidenceBar labels={q.labels} lang={lang} className="mt-3" />
        <div className="sans mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-small text-[var(--faint)]">
          <span className="inline-flex items-center gap-1.5"><Clock size={13} aria-hidden="true" /> {q.minutes} {pick(IX.minRead, lang)}</span>
          {q.inEnglish && <span className="pill !px-2 !py-[.2rem]">{q.inEnglish}</span>}
          <SessionTags sessions={q.sessions} current={current} lang={lang} />
        </div>
      </div>
      <div className="flex flex-col items-end gap-3 pt-0.5">
        {member && (q.done ? (
          <span className="pill pill-ok"><Check size={12} aria-hidden="true" /> {pick(IX.read, lang)}</span>
        ) : showUnread && (
          <span className="inline-flex items-center gap-1.5 pt-1" title={pick(IX.notYet, lang)}>
            <span className="unread-dot" aria-hidden="true" />
            <span className="sr-only">{pick(IX.notYet, lang)}</span>
          </span>
        ))}
        <ArrowRight size={18} aria-hidden="true" className="entry-arrow mt-auto text-[var(--faint)] sm:mt-1" />
      </div>
    </li>
  );
}

/** The large featured question: the one linked to the member's session, or a good place to start. */
export function FeatureQuestion({ q, kicker, current, lang, member }: { q: QuestionEntry; kicker: string; current: number | null; lang: Lang; member: boolean }) {
  const href = `/questions/${q.slug}`;
  return (
    <article className="entry feature-card flex h-full flex-col p-6 sm:p-8">
      <p className="kicker kicker-accent">{kicker}</p>
      <h3 className="mt-3 text-heading font-medium leading-[1.12] tracking-[-.012em]">
        <Link href={lhref(lang, href)} className="entry-link entry-title text-[var(--ink)]">{q.title}</Link>
      </h3>
      <p className="feature-clamp mt-3 max-w-[56ch] text-body leading-relaxed text-[var(--ink-soft)]">{q.short}</p>
      <EvidenceBar labels={q.labels} lang={lang} className="mt-5" caption={pick({ en: 'How sure the evidence is', es: 'Qué tan segura es la evidencia', pt: 'Quão segura é a evidência' }, lang)} />
      <div className="sans mt-auto flex flex-wrap items-center gap-x-4 gap-y-3 pt-6 text-small text-[var(--faint)]">
        <span className="btn btn-sm" aria-hidden="true">{pick({ en: 'Read the answer', es: 'Leer la respuesta', pt: 'Ler a resposta' }, lang)} <ArrowRight size={14} /></span>
        <span className="inline-flex items-center gap-1.5"><Clock size={13} aria-hidden="true" /> {q.minutes} {pick(IX.minRead, lang)}</span>
        {member && q.done && <span className="pill pill-ok"><Check size={12} aria-hidden="true" /> {t('done', lang)}</span>}
        <SessionTags sessions={q.sessions} current={current} lang={lang} />
      </div>
    </article>
  );
}

/** A smaller featured question, beside the large one. */
export function FeatureSmall({ q, lang, member }: { q: QuestionEntry; lang: Lang; member: boolean }) {
  const href = `/questions/${q.slug}`;
  return (
    <article className="entry paper lift flex h-full flex-col p-5">
      <h3 className="m-0 text-body font-medium leading-snug" lang={q.inEnglish ? 'en' : undefined}>
        <Link href={lhref(lang, href)} className="entry-link entry-title text-[var(--ink)]">{q.title}</Link>
      </h3>
      <p className="entry-clamp mt-1.5 hidden text-ui leading-normal text-[var(--ink-soft)] sm:block">{q.short}</p>
      <div className="sans mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 pt-3 sm:pt-4 text-small text-[var(--faint)]">
        <span className="inline-flex items-center gap-1.5"><Clock size={13} aria-hidden="true" /> {q.minutes} {pick(IX.minRead, lang)}</span>
        {member && q.done && <span className="pill pill-ok"><Check size={12} aria-hidden="true" /> {pick(IX.read, lang)}</span>}
        <ArrowRight size={16} aria-hidden="true" className="entry-arrow ml-auto text-[var(--faint)]" />
      </div>
    </article>
  );
}
