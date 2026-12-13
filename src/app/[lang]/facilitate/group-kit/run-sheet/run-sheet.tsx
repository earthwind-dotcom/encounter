'use client';

import { useId, useState } from 'react';
import { PrintButton } from '@/components/lms/print-button';
import type { Lang } from '@/lib/i18n';

export interface SheetPart { name: string; what: string; mins: number }
export interface SheetSession {
  n: number;
  title: string;
  passage: string;
  practice: string;
  nextStep: string;
  question: string;
  tableQuestions: string[];
  /** This session's own run of show, from its leader's guide (F119). */
  parts: SheetPart[];
  note: string;
}

export interface SheetCopy {
  intro: string;
  print: string;
  session: string;
  date: string;
  place: string;
  start: string;
  question: string;
  tableQs: string;
  total: string;
  finish: string;
  roles: string[];
  rolesTitle: string;
  nightTitle: string;
  passage: string;
  practice: string;
  nextStep: string;
  checklistTitle: string;
  checklist: string[];
  followTitle: string;
  followHint: string;
  min: string;
}

const LOCALE: Record<Lang, string> = { en: 'en-US', es: 'es-MX', pt: 'pt-BR' };

/** "19:00" plus minutes, as a clock time in the page's language (the same on the server and in the browser). */
function addMinutes(start: string, mins: number, lang: Lang): string {
  const [h, m] = start.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return '';
  const d = new Date(Date.UTC(2000, 0, 1, h, m + mins));
  return d.toLocaleTimeString(LOCALE[lang], { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
}

/** A date-only 'YYYY-MM-DD' written out for the sheet. */
const longDate = (d: string, lang: Lang) =>
  new Intl.DateTimeFormat(LOCALE[lang], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));

/**
 * One printable page for a group night: pick the session and the start time, write in who does
 * what, and print. The parts and clock times are the session's own run of show, so Session 9's
 * ten-minute invitation and Session 12's long practice are on the sheet. A group's Tonight card
 * opens it preset to its session, date, time and place.
 */
export function RunSheet({
  sessions,
  copy,
  preset = {},
  lang,
}: {
  sessions: SheetSession[];
  copy: SheetCopy;
  preset?: { n?: number; date?: string; start?: string; place?: string };
  lang: Lang;
}) {
  const id = useId();
  const [n, setN] = useState(preset.n ?? sessions[0]?.n ?? 1);
  const [start, setStart] = useState(preset.start ?? '19:00');
  const s = sessions.find((x) => x.n === n) ?? sessions[0];
  // Minutes from the start at which each part begins, plus the finish.
  const offsets = s.parts.reduce<number[]>((acc, part) => [...acc, acc[acc.length - 1] + part.mins], [0]);
  const total = offsets[offsets.length - 1];

  return (
    <div className="run-sheet">
      <p className="no-print m-0 max-w-[var(--measure)] text-body text-[var(--ink-soft)]">{copy.intro}</p>

      <div className="no-print mt-6 flex flex-wrap items-end gap-4">
        <label className="sans flex flex-col gap-1.5 text-small font-medium">
          {copy.session}
          <select value={n} onChange={(e) => setN(Number(e.target.value))} className="input min-h-11 max-w-[22rem]">
            {sessions.map((x) => <option key={x.n} value={x.n}>{x.n}. {x.title}</option>)}
          </select>
        </label>
        <label className="sans flex flex-col gap-1.5 text-small font-medium">
          {copy.start}
          <input type="time" value={start} onChange={(e) => setStart(e.target.value)} className="input min-h-11 w-[9rem]" />
        </label>
        <PrintButton label={copy.print} />
      </div>

      <article className="paper mt-8 rounded-surface p-6 sm:p-10" aria-labelledby={`${id}-title`}>
        <p className="kicker m-0">{copy.nightTitle}</p>
        <h2 id={`${id}-title`} className="m-0 mt-2 text-heading leading-tight">{s.n}. {s.title}</h2>

        <dl className="sans mt-5 grid gap-x-6 gap-y-3 text-small sm:grid-cols-3">
          <div><dt className="kicker">{copy.date}</dt><dd className="m-0 mt-1"><input aria-label={copy.date} className="sheet-line" defaultValue={preset.date ? longDate(preset.date, lang) : ''} /></dd></div>
          <div><dt className="kicker">{copy.place}</dt><dd className="m-0 mt-1"><input aria-label={copy.place} className="sheet-line" defaultValue={preset.place ?? ''} /></dd></div>
          <div><dt className="kicker">{copy.passage}</dt><dd className="m-0 mt-1 text-body">{s.passage}</dd></div>
        </dl>

        <div className="mt-6">
          <h3 className="kicker m-0">{copy.question}</h3>
          <p className="m-0 mt-1.5 text-title italic leading-snug">{s.question}</p>
        </div>

        <table className="sheet-table mt-7 w-full" data-total={total}>
          <caption className="sans pb-2 text-left text-micro text-[var(--ink-soft)]">
            {total} {copy.min} {copy.total}{s.note ? ` · ${s.note}` : ''}
          </caption>
          <tbody>
            {s.parts.map((p, i) => {
              const at = addMinutes(start, offsets[i], lang);
              return (
                <tr key={`${p.name}-${i}`}>
                  <th scope="row" className="align-top">
                    <span className="mono block text-small text-[var(--accent-ink)]">{at}</span>
                    <span className="block text-body font-semibold">{p.name}</span>
                    <span className="sans block text-micro text-[var(--ink-soft)]">{p.mins} {copy.min}</span>
                  </th>
                  <td className="align-top text-ui leading-relaxed">{p.what}</td>
                </tr>
              );
            })}
            <tr>
              <th scope="row" className="align-top"><span className="mono block text-small text-[var(--accent-ink)]">{addMinutes(start, total, lang)}</span></th>
              <td className="align-top text-ui font-semibold">{copy.finish}</td>
            </tr>
          </tbody>
        </table>

        {s.tableQuestions.length > 0 && (
          <section className="mt-7">
            <h3 className="kicker m-0">{copy.tableQs}</h3>
            <ol className="sheet-questions m-0 mt-2 list-decimal pl-5 text-ui leading-relaxed">
              {s.tableQuestions.map((q) => <li key={q}>{q}</li>)}
            </ol>
          </section>
        )}

        <div className="mt-7 grid gap-6 sm:grid-cols-2">
          <section>
            <h3 className="kicker m-0">{copy.practice}</h3>
            <p className="m-0 mt-1.5 text-ui leading-relaxed">{s.practice}</p>
            <h3 className="kicker m-0 mt-4">{copy.nextStep}</h3>
            <p className="m-0 mt-1.5 text-ui leading-relaxed">{s.nextStep}</p>
          </section>
          <section>
            <h3 className="kicker m-0">{copy.rolesTitle}</h3>
            <ul className="m-0 mt-2 list-none space-y-2.5 p-0">
              {copy.roles.map((r) => (
                <li key={r} className="sans flex items-baseline gap-3 text-small">
                  <span className="w-[9.5rem] shrink-0 font-medium">{r}</span>
                  <input aria-label={r} className="sheet-line" />
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="mt-7">
          <h3 className="kicker m-0">{copy.checklistTitle}</h3>
          <ul className="m-0 mt-2 grid list-none gap-x-6 gap-y-2 p-0 sm:grid-cols-2">
            {copy.checklist.map((c) => (
              <li key={c} className="sans flex items-start gap-2.5 text-small leading-snug">
                <input type="checkbox" aria-label={c} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]" />
                <span>{c}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-7">
          <h3 className="kicker m-0">{copy.followTitle}</h3>
          <p className="sans m-0 mt-1 text-micro text-[var(--ink-soft)]">{copy.followHint}</p>
          <div className="sheet-box mt-2" />
        </section>
      </article>
    </div>
  );
}
