import Link from 'next/link';
import { ArrowRight, Compass, HelpCircle, Sprout } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { UNITS, type Question, type Session } from '@/lib/content';
import type { Practice } from '@/lib/practices';
import { canOpen } from '@/lib/access';
import { FreeAccountTag } from './member-gate';
import { IconTile } from './ui';
import { lhref } from '@/lib/lang-url';

/**
 * The links that stop sessions, Hard Questions and Practices being four islands: a session lists
 * the questions it raises, a question lists the sessions it comes up in, and a session's practice
 * card opens the full guided practice it is drawn from.
 */
const C = {
  raises: { en: 'Hard questions', es: 'Preguntas difíciles', pt: 'Perguntas difíceis' },
  raisesTitle: { en: 'Questions this session raises', es: 'Preguntas que abre esta sesión', pt: 'Perguntas que esta sessão levanta' },
  raisesBody: {
    en: 'Each one answered on its own page, with how sure the evidence is.',
    es: 'Cada una respondida en su propia página, con qué tan firme es la evidencia.',
    pt: 'Cada uma respondida em sua própria página, com o quanto a evidência é firme.',
  },
  question: { en: 'Question', es: 'Pregunta', pt: 'Pergunta' },
  comesUp: { en: 'Where this comes up', es: 'Dónde aparece esto', pt: 'Onde isso aparece' },
  comesUpBody: {
    en: 'The course takes this question up in its own time, with a text to read and a practice to try.',
    es: 'El curso retoma esta pregunta a su tiempo, con un texto para leer y una práctica para probar.',
    pt: 'O curso retoma esta pergunta no seu tempo, com um texto para ler e uma prática para experimentar.',
  },
  session: { en: 'Session', es: 'Sesión', pt: 'Sessão' },
  part: { en: 'Part', es: 'Parte', pt: 'Parte' },
  fullGuide: { en: 'Full guide', es: 'Guía completa', pt: 'Guia completo' },
};

/** On /course/[n]: the Hard Questions whose `sessions:` include this session. */
export function SessionQuestions({ questions, lang }: { questions: Question[]; lang: Lang }) {
  if (!questions.length) return null;
  return (
    <section className="paper relative overflow-hidden !rounded-surface p-6 sm:p-8" aria-labelledby="raises-h">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className="kicker kicker-accent flex items-center gap-2"><HelpCircle size={14} aria-hidden="true" /> {pick(C.raises, lang)}</p>
          <h2 id="raises-h" className="mt-2 text-title font-medium leading-tight">{pick(C.raisesTitle, lang)}</h2>
        </div>
        <p className="sans m-0 max-w-[36ch] text-small leading-relaxed text-[var(--ink-soft)]">{pick(C.raisesBody, lang)}</p>
      </div>
      <ul className="m-0 mt-5 list-none border-t border-[var(--rule-strong)] p-0">
        {questions.map((q) => (
          <li key={q.slug} className="border-b border-[var(--rule)] last:border-b-0">
            <Link
              href={lhref(lang, `/questions/${q.slug}`)}
              lang={q.lang}
              className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-4 py-4 text-[var(--ink)] sm:gap-x-5"
            >
              <span className="mono pt-1 text-micro font-medium tracking-[.14em] text-[var(--accent-ink)]" aria-hidden="true">
                {String(q.order).padStart(2, '0')}
              </span>
              <span className="min-w-0">
                <span className="sr-only">{pick(C.question, lang)} {q.order}: </span>
                <span className="block text-body font-medium leading-snug transition-colors group-hover:text-[var(--accent-ink)]">{q.title}</span>
                <span className="sans mt-1 line-clamp-2 text-small leading-relaxed text-[var(--ink-soft)]">{q.short}</span>
              </span>
              <ArrowRight size={16} aria-hidden="true" className="mt-1 text-[var(--faint)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent)] motion-reduce:transition-none" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** On /questions/[slug]: the course sessions this question comes up in. */
export function QuestionSessions({ sessions, lang, signedIn }: { sessions: Session[]; lang: Lang; signedIn: boolean }) {
  if (!sessions.length) return null;
  return (
    <section className="no-print mt-14" aria-labelledby="comes-up">
      <h2 id="comes-up" className="margin-kicker flex items-center gap-2"><Compass size={13} aria-hidden="true" /> {pick(C.comesUp, lang)}</h2>
      <p className="sans m-0 max-w-[52ch] text-small leading-relaxed text-[var(--ink-soft)]">{pick(C.comesUpBody, lang)}</p>
      <ul className={`m-0 mt-5 grid list-none gap-3 p-0 ${sessions.length > 1 ? 'sm:grid-cols-2' : ''}`}>
        {sessions.map((s) => {
          const href = `/course/${s.n}`;
          return (
            <li key={s.n}>
              <Link href={lhref(lang, href)} className="paper lift group flex h-full items-start gap-4 !rounded-surface p-5 text-[var(--ink)]">
                <span aria-hidden="true" className="lesson-numeral shrink-0 !text-[2.6rem]">{String(s.n).padStart(2, '0')}</span>
                <span className="min-w-0 flex-1">
                  <span className="kicker block">{pick(C.session, lang)} {s.n}</span>
                  <span className="mt-1.5 block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)]">{s.title}</span>
                  <span className="sans mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-micro text-[var(--ink-soft)]">
                    <span>{pick(C.part, lang)} {s.unit} · {pick(UNITS[s.unit], lang)}</span>
                    {!canOpen(href, signedIn) && <FreeAccountTag lang={lang} />}
                  </span>
                </span>
                <ArrowRight size={16} aria-hidden="true" className="mt-1 shrink-0 text-[var(--accent)] transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** At the foot of a session's practice card: the full guided practice it comes from. */
export function PracticeGuideLink({ practice, lang }: { practice: Practice; lang: Lang }) {
  return (
    <Link
      href={lhref(lang, `/practices/${practice.slug}`)}
      lang={practice.lang}
      className="group relative mt-5 flex items-center gap-3 border-t border-[var(--rule)] pt-4 text-[var(--ink)]"
    >
      <IconTile className="!h-9 !w-9"><Sprout size={16} aria-hidden="true" /></IconTile>
      <span className="min-w-0 flex-1">
        <span className="sans block text-micro font-medium text-[var(--ink-soft)]">
          {pick(C.fullGuide, lang)}
          {practice.time && <> · {practice.time}</>}
        </span>
        <span className="block text-ui font-medium leading-snug group-hover:text-[var(--accent-ink)]">{practice.title}</span>
      </span>
      <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-[var(--accent)] transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
    </Link>
  );
}
