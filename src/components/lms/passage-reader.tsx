'use client';

import { useId, useState } from 'react';
import { BookOpen, ChevronDown } from 'lucide-react';
import { onTabListKey } from '@/lib/tab-keys';

export interface ReaderPassage {
  label: string;
  verses: { chapter: number; verse: number; text: string }[];
}

/**
 * The lesson's primary text, read in place. One tab per passage; long passages open folded with
 * a fade and a "read all" button. Verse numbers are small and skippable.
 */
export function PassageReader({
  passages,
  labels,
  textLang = 'en',
  inset = false,
  headingLevel = 2,
}: {
  passages: ReaderPassage[];
  labels: { title: string; translation: string; readAll: string; fold: string; note?: string };
  textLang?: string;
  /** Sits inside another surface (a "Behind this" box): no paper of its own, tighter padding. */
  inset?: boolean;
  /** 3 or 4 when the reader sits under other headings, so the page outline stays right. */
  headingLevel?: 2 | 3 | 4;
}) {
  const [tab, setTab] = useState(0);
  const [open, setOpen] = useState(false);
  const id = useId();
  if (!passages.length) return null;
  const cur = Math.min(tab, passages.length - 1);
  const p = passages[cur];
  const long = p.verses.length > 8;
  const multiChapter = p.verses.some((v) => v.chapter !== p.verses[0].chapter);
  const Heading = (['h2', 'h3', 'h4'] as const)[headingLevel - 2];
  const pad = inset ? 'px-4 sm:px-5' : 'px-5 sm:px-7';
  const tabs = passages.length > 1;

  return (
    <section className={inset ? 'passage passage-inset rounded-control' : 'paper passage !rounded-surface'} aria-labelledby={`${id}-h`}>
      <header className={`flex flex-wrap items-center gap-3 border-b border-[var(--rule)] ${pad} ${inset ? 'py-3' : 'py-3 sm:py-4'}`}>
        <BookOpen size={16} className="text-[var(--accent)]" />
        <Heading id={`${id}-h`} className="kicker kicker-accent m-0">{labels.title}</Heading>
        <span className="sans ml-auto text-micro text-[var(--faint)]">{labels.translation}</span>
      </header>
      {tabs && (
        <div role="tablist" aria-label={labels.title} onKeyDown={(e) => onTabListKey(e, (i) => { setTab(i); setOpen(false); })} className={`scrollbar-none flex gap-1.5 overflow-x-auto pt-3 sm:pt-4 ${pad}`}>
          {passages.map((x, i) => (
            <button
              key={x.label}
              id={`${id}-tab-${i}`}
              role="tab"
              type="button"
              aria-selected={i === tab}
              tabIndex={i === tab ? 0 : -1}
              aria-controls={`${id}-panel`}
              onClick={() => {
                setTab(i);
                setOpen(false);
              }}
              className={`sans min-h-11 shrink-0 rounded-full px-3.5 py-2 text-micro font-medium transition-colors ${i === tab ? 'bg-[var(--ink)] text-[var(--paper)]' : 'bg-[var(--glass-inner-2)] text-[var(--ink-soft)] hover:text-[var(--ink)]'}`}
            >
              {x.label}
            </button>
          ))}
        </div>
      )}
      {/* With tabs, the selected tab names the passage (and labels the panel), so no second label:
          on a phone that line is what kept the text below the first screen (e2e:reader). */}
      <div id={`${id}-panel`} role={tabs ? 'tabpanel' : undefined} aria-labelledby={tabs ? `${id}-tab-${cur}` : undefined} className={`pt-4 ${pad} ${inset ? 'pb-4 sm:pb-5' : 'pb-5 sm:pb-7'}`}>
        {!tabs && <p className="mb-3 text-ui font-medium">{p.label}</p>}
        <div className={`relative ${long && !open ? 'max-h-[260px] overflow-hidden' : ''}`}>
          <p lang={textLang} className="passage-text m-0 max-w-[var(--measure)] text-body leading-[1.85]">
            {p.verses.map((v, i) => (
              <span key={`${v.chapter}:${v.verse}`}>
                {multiChapter && (i === 0 || v.chapter !== p.verses[i - 1].chapter) && <span className="sans mr-1 text-micro font-semibold text-[var(--accent)]">{v.chapter}</span>}
                <sup className="sans mr-0.5 text-micro font-medium text-[var(--faint)]">{v.verse}</sup>
                {v.text}{' '}
              </span>
            ))}
          </p>
          {long && !open && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[var(--paper-2)] to-transparent" />}
        </div>
        {long && (
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="btn btn-ghost btn-sm mt-4">
            {open ? labels.fold : `${labels.readAll} (${p.verses.length})`} <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        )}
        {labels.note && <p className="sans mt-4 text-micro text-[var(--faint)]">{labels.note}</p>}
      </div>
    </section>
  );
}
