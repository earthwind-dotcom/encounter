'use client';

import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, Languages, Loader2, NotebookPen, ScrollText, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { appendNotebookEntry } from '@/app/actions';
import { NOTEBOOK_APPEND, type NotebookAppend } from '@/components/notebook/notebook-fields';
import type { ReaderVerse, ReaderWord } from '@/lib/word-study';
import { formatGloss, origAttrs } from '@/lib/word-segments';
import '@/app/orig-fonts.css';
import { BOOK_CODES, BOOK_NAMES, bookName } from '@/lib/bible-books';
import { onTabListKey } from '@/lib/tab-keys';
import { isLang, CONF_PREFIX, CONFIDENCE, type Lang } from '@/lib/i18n';
import { AORIST_TIP, describeParsing } from '@/lib/parsing-labels';
import { NOTE_KIND_HINT, NOTE_KINDS, type LexiconNote } from '@/lib/lexicon-note-copy';
import { BookChart } from './book-chart';
import { lhref } from '@/lib/lang-url';

export interface WordReaderPassage {
  label: string;
  /** USFM book code of the passage, for "how does this book use it?". */
  book: string;
  bookName: string;
  /** The reader's language, for the book names in the verse list. */
  lang?: string;
  /** The plain reading text (World English Bible). */
  read: { chapter: number; verse: number; text: string }[];
  /** The same passage in the BSB, cut into tappable words. */
  words: ReaderVerse[];
}

export interface WordReaderLabels {
  title: string;
  read: string;
  study: string;
  readTranslation: string;
  studyTranslation: string;
  hint: string;
  readAll: string;
  fold: string;
  close: string;
  original: string;
  meaning: string;
  fullEntry: string;
  family: string;
  shorter: string;
  /** Templates: {n} is replaced with the count, {book} with the book's name. */
  inPassage: string;
  usedIn: string;
  all: string;
  inBook: string;
  more: string;
  save: string;
  saved: string;
  saveFailed: string;
  startNotebook: string;
  loading: string;
  failed: string;
  credit: string;
  creditStep: string;
  basicMeaning: string;
  /** For keyboard and screen-reader users: how to move between the words. */
  keysHint?: string;
  note?: string;
  /** The BSB's notes on the verse: heading, where they come from, and the abbreviation key. */
  noteTitle: string;
  noteFrom: string;
  noteKey: string;
  /** Abbreviation → what it stands for, in the reader's language. */
  abbr: Record<string, string>;
  aramaic: string;
  aramaicNote: string;
  /** Templates: {head}, {gloss}, {tense}, {n}. */
  formOf: string;
  forms: string;
  tenses: { aorist: string; future: string };
  lookUp: string;
  backTo: string;
  /** Template: {index}, {lemma}. */
  indexLemma: string;
  homonym: string;
  homonymNote: string;
  /** Plain-language parsing (F23): the heading of the plain line and the fold with the grammar terms. */
  plainGrammar: string;
  grammar: string;
  /** A lexicon note (F25): heading and "See it in {verse}". */
  watchOut: string;
  noteVerse: string;
  /** The per-book chart (F26). */
  chartTitle: string;
  chartSummary: string;
  chartBook: string;
  chartVerses: string;
  chartAll: string;
  chartHere: string;
}

/** Below this width the panel is a modal bottom sheet; at and above it, a side panel beside the text. */
const SHEET_QUERY = '(max-width: 1023.98px)';
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

interface VerbForm { strong: string; lemma: string; gloss: string; tense: 'aorist' | 'future' }
interface Entry {
  strong: string; lang: 'greek' | 'hebrew'; lemma: string; translit: string; gloss: string; senses?: string[]; def: string; verses: number;
  homonyms?: { gloss: string; senses?: string[] }[]; indexLemma?: string; formOf?: VerbForm; forms?: VerbForm[]; combined?: number;
}
interface Use { label: string; book: string; chapter: number; verse: number; text: string; marks: [number, number][] }
interface Lookup { entry: Entry; total: number; all: number; uses: Use[]; offset: number; family?: string | null; books?: [string, number][]; note?: LexiconNote | null }

interface Pick { verse: number; seg: number }

/**
 * The passage, two ways. "Read" is the plain text. "Word study" shows the Berean Standard Bible with
 * every word tappable: the panel gives the Hebrew or Greek word behind it, its range of meaning,
 * and every verse that uses it, with the English that renders it marked. Repeats of the word in
 * the passage light up, so "bed" and "mat" turn out to be one word.
 */
export function WordReader({
  passages,
  labels,
  defaultMode = 'read',
  studyId = null,
  startHref = '/study',
  textLang = 'en',
}: {
  passages: WordReaderPassage[];
  labels: WordReaderLabels;
  defaultMode?: 'read' | 'study';
  studyId?: number | null;
  startHref?: string;
  textLang?: string;
}) {
  const [tab, setTab] = useState(0);
  const [mode, setMode] = useState(defaultMode);
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<Pick | null>(null);
  const [wordIx, setWordIx] = useState(0);
  const id = useId();
  const lastButton = useRef<HTMLElement | null>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  // Roving tabindex: the passage is one tab stop, and the arrow keys move between its words.
  const [stop, setStop] = useState<string | null>(null);
  const p = passages[Math.min(tab, passages.length - 1)];

  const selected = pick && p ? p.words[pick.verse] : null;
  const run = selected && pick ? selected.segments[pick.seg] : null;
  const runWords = useMemo(() => (run?.w ?? []).map((i) => selected!.words[i]).filter((w) => w.strong), [run, selected]);
  const word: ReaderWord | undefined = runWords[Math.min(wordIx, runWords.length - 1)];

  // Every run in the passage that renders the selected word.
  const same = useMemo(() => {
    const hits = new Set<string>();
    if (!word?.strong || !p) return hits;
    p.words.forEach((v, vi) => v.segments.forEach((s, si) => s.w?.some((i) => v.words[i].strong === word.strong) && hits.add(`${vi}:${si}`)));
    return hits;
  }, [word, p]);

  const close = useCallback(() => {
    setPick(null);
    requestAnimationFrame(() => lastButton.current?.focus());
  }, []);

  const choose = (el: HTMLElement, vi: number, si: number) => {
    lastButton.current = el;
    setStop(`${vi}:${si}`);
    setOpen(true);
    setWordIx(0);
    const closing = pick?.verse === vi && pick.seg === si;
    setPick(closing ? null : { verse: vi, seg: si });
    // On a phone the sheet covers the lower half: bring the tapped verse into the top part first.
    if (!closing && matchMedia(SHEET_QUERY).matches) {
      const r = el.getBoundingClientRect();
      if (r.top < 90 || r.bottom > innerHeight * 0.42) scrollBy({ top: r.top - innerHeight * 0.24, behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
  };

  const move = (e: React.KeyboardEvent<HTMLElement>) => {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
    if (!keys.includes(e.key)) return false;
    const all = [...(textRef.current?.querySelectorAll<HTMLElement>('.ws-word') ?? [])];
    const at = all.indexOf(e.currentTarget);
    if (at < 0 || !all.length) return false;
    e.preventDefault();
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? Math.min(all.length - 1, at + 1) : Math.max(0, at - 1);
    if (!open) setOpen(true);
    setStop(all[to].dataset.k ?? null);
    all[to].focus();
    return true;
  };

  if (!p) return null;
  let firstKey: string | null = null;
  p.words.some((v, vi) => v.segments.some((s, si) => s.w?.some((i) => v.words[i].strong) && (firstKey = `${vi}:${si}`)));
  const tabStop = stop ?? firstKey;
  const verses = mode === 'study' ? p.words : p.read;
  const long = verses.length > 8;
  const multiChapter = verses.some((v) => v.chapter !== verses[0].chapter);
  const chapterMark = (i: number, ch: number) =>
    multiChapter && (i === 0 || ch !== verses[i - 1].chapter) ? <span className="sans mr-1 text-micro font-semibold text-[var(--accent)]">{ch}</span> : null;

  return (
    <section className="paper passage !rounded-surface" aria-labelledby={`${id}-h`}>
      {/* On phones the Read / Word study switch shares the title's row (the icon steps aside to make
          room), so the switch no longer takes a row of its own above the text. */}
      <header className="flex flex-wrap items-center gap-x-2 gap-y-3 border-b border-[var(--rule)] px-5 py-2 sm:gap-x-3 sm:px-7 sm:py-4">
        <BookOpen size={16} aria-hidden="true" className="hidden text-[var(--accent)] sm:block" />
        <h2 id={`${id}-h`} className="kicker kicker-accent m-0">{labels.title}</h2>
        <div role="group" aria-label={labels.title} className="ws-switch ws-switch-head ml-auto">
          <button type="button" aria-pressed={mode === 'read'} onClick={() => { setMode('read'); setPick(null); }}>{labels.read}</button>
          <button type="button" aria-pressed={mode === 'study'} onClick={() => setMode('study')}>
            <Languages size={13} aria-hidden="true" /> {labels.study}
          </button>
        </div>
      </header>

      {passages.length > 1 && (
        <div role="tablist" aria-label={labels.title} onKeyDown={(e) => onTabListKey(e, (i) => { setTab(i); setOpen(false); setPick(null); })} className="scrollbar-none flex gap-1.5 overflow-x-auto px-5 pt-3 sm:px-7 sm:pt-4">
          {passages.map((x, i) => (
            <button
              key={x.label}
              role="tab"
              type="button"
              aria-selected={i === tab}
              tabIndex={i === tab ? 0 : -1}
              aria-controls={`${id}-panel`}
              onClick={() => { setTab(i); setOpen(false); setPick(null); }}
              className={`sans min-h-11 shrink-0 rounded-full px-3.5 py-2 text-micro font-medium transition-colors ${i === tab ? 'bg-[var(--ink)] text-[var(--paper)]' : 'bg-[var(--glass-inner-2)] text-[var(--ink-soft)] hover:text-[var(--ink)]'}`}
            >
              {x.label}
            </button>
          ))}
        </div>
      )}

      <div id={`${id}-panel`} role={passages.length > 1 ? 'tabpanel' : undefined} className="px-5 pb-5 pt-4 sm:px-7 sm:pb-7">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="m-0 text-ui font-medium">{p.label}</p>
          <span className="sans text-micro text-[var(--faint)]">{mode === 'study' ? labels.studyTranslation : labels.readTranslation}</span>
        </div>
        {mode === 'study' && (
          <p id={`${id}-hint`} className="sans mb-4 mt-0 flex items-center gap-2 text-small text-[var(--ink-soft)]">
            <span aria-hidden="true" className="ws-hint-dot" />{labels.hint}
            {labels.keysHint && <span className="sr-only"> {labels.keysHint}</span>}
          </p>
        )}

        <div className={`relative ${long && !open ? 'max-h-[260px] overflow-hidden' : ''}`}>
          <p ref={textRef} lang={mode === 'study' ? 'en' : textLang} className={`passage-text m-0 max-w-[var(--measure)] text-body leading-[1.85] ${mode === 'study' ? 'ws-text' : ''}`}>
            {mode === 'read'
              ? p.read.map((v, i) => (
                  <span key={`${v.chapter}:${v.verse}`}>
                    {chapterMark(i, v.chapter)}
                    <sup className="sans mr-0.5 text-micro font-medium text-[var(--faint)]">{v.verse}</sup>
                    {v.text}{' '}
                  </span>
                ))
              : p.words.map((v, vi) => (
                  <span key={`${v.chapter}:${v.verse}`}>
                    {chapterMark(vi, v.chapter)}
                    <sup className="sans mr-0.5 text-micro font-medium text-[var(--faint)]">{v.verse}</sup>
                    {v.segments.map((s, si) =>
                      s.w && s.w.some((i) => v.words[i].strong) ? (
                        // A span, not a <button>: buttons are always inline-block, so a phrase couldn't
                        // wrap and a comma after it could fall to the next line on its own.
                        <span
                          key={si}
                          role="button"
                          tabIndex={tabStop === `${vi}:${si}` ? 0 : -1}
                          data-k={`${vi}:${si}`}
                          aria-describedby={tabStop === `${vi}:${si}` ? `${id}-hint` : undefined}
                          className="ws-word"
                          data-on={pick?.verse === vi && pick.seg === si ? '' : undefined}
                          data-same={!(pick?.verse === vi && pick.seg === si) && same.has(`${vi}:${si}`) ? '' : undefined}
                          aria-haspopup="dialog"
                          aria-expanded={pick?.verse === vi && pick.seg === si}
                          onClick={(e) => choose(e.currentTarget, vi, si)}
                          onKeyDown={(e) => {
                            if (move(e)) return;
                            if (e.key !== 'Enter' && e.key !== ' ') return;
                            e.preventDefault();
                            choose(e.currentTarget, vi, si);
                          }}
                        >
                          {s.t}
                        </span>
                      ) : (
                        <Fragment key={si}>{s.t}</Fragment>
                      ),
                    )}{' '}
                  </span>
                ))}
          </p>
          {long && !open && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[var(--paper-2)] to-transparent" />}
        </div>
        {long && (
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="btn btn-ghost btn-sm mt-4">
            {open ? labels.fold : `${labels.readAll} (${verses.length})`} <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        )}
        {mode === 'study' ? (
          <p className="sans mt-4 text-micro leading-relaxed text-[var(--faint)]">
            {labels.credit} <a href="https://www.stepbible.org" target="_blank" rel="noopener noreferrer" className="underline decoration-[var(--rule-strong)] underline-offset-2 hover:text-[var(--accent)]">{labels.creditStep}</a>.
          </p>
        ) : (
          labels.note && <p className="sans mt-4 text-micro text-[var(--faint)]">{labels.note}</p>
        )}
      </div>

      {pick && selected && run && word && (
        <WordPanel
          key={`${tab}:${pick.verse}:${pick.seg}`}
          passage={p}
          verse={selected}
          english={run.t}
          words={runWords}
          wordIx={Math.min(wordIx, runWords.length - 1)}
          setWordIx={setWordIx}
          repeats={same.size}
          studyId={studyId}
          startHref={startHref}
          labels={labels}
          onClose={close}
        />
      )}
    </section>
  );
}

function WordPanel({
  passage, verse, english, words, wordIx, setWordIx, repeats, studyId, startHref, labels, onClose,
}: {
  passage: WordReaderPassage;
  verse: ReaderVerse;
  english: string;
  words: ReaderWord[];
  wordIx: number;
  setWordIx: (i: number) => void;
  repeats: number;
  studyId: number | null;
  startHref: string;
  labels: WordReaderLabels;
  onClose: () => void;
}) {
  const word = words[wordIx];
  const headingId = useId();
  const dlg = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const sheet = useRef(false);
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);
  const ref = `${passage.bookName} ${verse.chapter}:${verse.verse}`;

  // A short exit (slide and fade) before unmounting; instant under reduced motion.
  const requestClose = useCallback(() => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(onClose, reducedMotion() ? 0 : 170);
  }, [closing, onClose]);

  // Phones: a modal sheet (native <dialog>, so focus stays inside and the page behind is inert).
  // Wide screens: a non-modal side panel beside the text you're reading.
  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    sheet.current = matchMedia(SHEET_QUERY).matches;
    try {
      if (sheet.current) d.showModal();
      else d.show();
    } catch {}
    d.focus();
    return () => {
      if (d.open) d.close();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && requestClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [requestClose]);

  // Drag the handle: down past a third (or a quick flick) dismisses, up opens to full height.
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!sheet.current || (e.target as HTMLElement).closest('button, a')) return;
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (dlg.current) dlg.current.style.transition = 'none';
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    const d = dlg.current;
    if (!g || !d) return;
    g.dy = e.clientY - g.y;
    // Follows the finger down; resists going up (a rubber band), which expands it on release.
    d.style.transform = `translateY(${g.dy > 0 ? g.dy : g.dy / 4}px)`;
  };
  const onPointerUp = () => {
    const g = drag.current;
    const d = dlg.current;
    drag.current = null;
    if (!g || !d) return;
    const speed = g.dy / Math.max(1, performance.now() - g.t);
    d.style.transition = '';
    if (g.dy > d.offsetHeight * 0.3 || (g.dy > 24 && speed > 0.6)) {
      d.style.transform = 'translateY(100%)';
      d.style.opacity = '0';
      window.setTimeout(onClose, reducedMotion() ? 0 : 200);
      return;
    }
    d.style.transform = '';
    if (Math.abs(g.dy) < 4) setExpanded((x) => !x);
    else if (g.dy < -30) setExpanded(true);
    else if (g.dy > 30) setExpanded(false);
  };

  // Portaled to <body>: the passage card's backdrop blur would otherwise trap position: fixed.
  return createPortal(
    <dialog
      ref={dlg}
      aria-labelledby={headingId}
      tabIndex={-1}
      className="ws-panel glass-strong"
      data-closing={closing || undefined}
      data-expanded={expanded || undefined}
      onCancel={(e) => e.preventDefault()}
      onClick={(e) => {
        // A tap on the dimmed page around the sheet closes it.
        if (e.target !== dlg.current) return;
        const r = dlg.current.getBoundingClientRect();
        if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) requestClose();
      }}
    >
      <div className="ws-grab" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
        <div aria-hidden="true" className="ws-handle" />
        <div className="flex items-start gap-3 border-b border-[var(--rule)] px-5 pb-3.5 pt-3 sm:px-6 lg:pt-4">
          <div className="min-w-0 flex-1">
            <p className="kicker kicker-accent m-0">{ref}</p>
            <h3 id={headingId} className="m-0 mt-1 text-title font-medium leading-tight lg:text-title">“{english}”</h3>
          </div>
          <button type="button" onClick={requestClose} className="ws-icon-btn" aria-label={labels.close}><X size={18} /></button>
        </div>
      </div>
      <WordBody
        key={word.strong}
        passage={passage}
        verse={verse}
        english={english}
        refLabel={ref}
        words={words}
        wordIx={wordIx}
        setWordIx={setWordIx}
        repeats={repeats}
        studyId={studyId}
        startHref={startHref}
        labels={labels}
      />
    </dialog>,
    document.body,
  );
}

function WordBody({
  passage, verse, english, refLabel, words, wordIx, setWordIx, repeats, studyId, startHref, labels,
}: {
  passage: WordReaderPassage;
  verse: ReaderVerse;
  english: string;
  refLabel: string;
  words: ReaderWord[];
  wordIx: number;
  setWordIx: (i: number) => void;
  repeats: number;
  studyId: number | null;
  startHref: string;
  labels: WordReaderLabels;
}) {
  const word = words[wordIx];
  const lang: Lang = isLang(passage.lang) ? passage.lang : 'en';
  const grammar = word.parsing ? describeParsing(word.parsing, lang, { aramaic: word.aramaic }) : null;
  const [scope, setScope] = useState<'all' | 'book'>('all');
  const hebrew = !!word.strong?.startsWith('H');
  // "Look up λέγω" swaps the entry in place; the tapped word stays on the card above.
  const [alt, setAlt] = useState<{ strong: string; from: string } | null>(null);
  const strong = alt?.strong ?? word.strong;
  // Results are kept with the request they answer, so loading is simply "no answer for this one yet".
  const reqKey = `${strong}|${scope}`;
  const [result, setResult] = useState<{ key: string; data: Lookup | null; extra: Use[] } | null>(null);
  const current = result?.key === reqKey ? result : null;
  const data = current?.data ?? null;
  const extra = current?.extra ?? [];
  const state: 'loading' | 'ok' | 'error' = !current ? 'loading' : data ? 'ok' : 'error';
  const [more, setMore] = useState(false);
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  useEffect(() => {
    if (!strong) return;
    // Requests are shared and cached, so a stale one is ignored rather than cancelled.
    let live = true;
    const key = `${strong}|${scope}`;
    fetchLookup(strong, scope === 'book' ? passage.book : undefined, 0)
      .then((d) => live && setResult({ key, data: d, extra: [] }))
      .catch(() => live && setResult({ key, data: null, extra: [] }));
    return () => {
      live = false;
    };
  }, [strong, scope, passage.book]);

  async function loadMore() {
    if (!data || !strong) return;
    setMore(true);
    const d = await fetchLookup(strong, scope === 'book' ? passage.book : undefined, data.uses.length + extra.length).catch(() => null);
    if (d) setResult((r) => (r && r.key === reqKey ? { ...r, extra: [...r.extra, ...d.uses] } : r));
    setMore(false);
  }

  async function save() {
    if (!studyId || !data) return;
    const e = data.entry;
    const text = `${refLabel}, “${english}”: ${e.lemma} (${e.translit}, ${e.strong}), here ${word.original}. ${labels.basicMeaning}: ${formatGloss(e.gloss, e.senses)}.`;
    const detail: NotebookAppend = { studyId, field: 'word-short', text };
    window.dispatchEvent(new CustomEvent(NOTEBOOK_APPEND, { detail }));
    if (detail.handled) return setSaved('saved');
    setSaved('saving');
    setSaved((await appendNotebookEntry(studyId, 'word-short', text).catch(() => false)) ? 'saved' : 'error');
  }

  const uses = data ? [...data.uses, ...extra] : [];
  const def = data?.entry.def ?? '';

  return (
    <div className="ws-panel-body space-y-5 px-5 py-4 sm:px-6 lg:space-y-6 lg:py-5">
      {words.length > 1 && (
        <div role="tablist" aria-label={labels.original} onKeyDown={(e) => onTabListKey(e, setWordIx)} className="flex flex-wrap gap-1.5">
          {words.map((w, i) => (
            <button key={`${w.strong}:${i}`} role="tab" type="button" aria-selected={i === wordIx} tabIndex={i === wordIx ? 0 : -1} onClick={() => setWordIx(i)} className={`ws-chip ${i === wordIx ? 'ws-chip-on' : ''}`}>
              <span {...origAttrs(!!w.strong?.startsWith('H'))} className="orig">{w.original}</span>
            </button>
          ))}
        </div>
      )}

      {/* 1. The original word. */}
      <div className="ws-word-card">
        <p className="kicker m-0">{labels.original}</p>
        <div className={`mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 ${hebrew ? 'flex-row-reverse justify-end' : ''}`}>
          <p {...origAttrs(hebrew)} className="orig m-0 text-heading leading-tight lg:text-heading">{word.original}</p>
          <p className="m-0 text-ui italic text-[var(--ink-soft)]">{word.translit}</p>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="pill pill-accent mono !text-micro">{word.strong}</span>
          {word.aramaic && <span className="pill !text-micro">{labels.aramaic}</span>}
        </div>
        {grammar && (
          <div className="mt-2.5">
            <p className="sans m-0 text-small leading-snug text-[var(--ink)]">
              <span className="sr-only">{labels.plainGrammar}: </span>
              {grammar.plain}
            </p>
            <details className="group mt-1">
              <summary className="sans inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-micro font-medium text-[var(--accent-ink)]">
                <ChevronDown size={13} aria-hidden="true" className="transition-transform group-open:rotate-180 motion-reduce:transition-none" /> {labels.grammar}
              </summary>
              <p className="sans m-0 text-micro leading-relaxed text-[var(--ink-soft)]">{grammar.technical}</p>
              {grammar.aorist && <p className="sans m-0 mt-1.5 text-micro leading-relaxed text-[var(--ink-soft)]">{AORIST_TIP[lang]}</p>}
            </details>
          </div>
        )}
        {word.aramaic && <p className="sans m-0 mt-2.5 text-micro leading-relaxed text-[var(--ink-soft)]">{labels.aramaicNote}</p>}
      </div>

      {/* The BSB's own note on this verse: where translations or manuscripts differ. */}
      {verse.notes && verse.notes.length > 0 && <VerseNotes notes={verse.notes} labels={labels} />}

      {state === 'loading' && <p className="sans flex items-center gap-2 text-small text-[var(--ink-soft)]"><Loader2 size={14} className="animate-spin motion-reduce:animate-none" /> {labels.loading}</p>}
      {state === 'error' && <p className="sans text-small text-[var(--danger)]">{labels.failed}</p>}

      {state === 'ok' && data && (
        <>
          {/* 2. The plain gloss. */}
          <section aria-label={labels.basicMeaning}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="kicker m-0">{labels.basicMeaning}</p>
              {alt && (
                <button type="button" onClick={() => setAlt(null)} className="sans inline-flex min-h-11 items-center gap-1 text-small font-medium text-[var(--accent-ink)] underline decoration-[var(--rule-strong)] underline-offset-2 hover:text-[var(--accent)]">
                  <ArrowLeft size={14} aria-hidden="true" /> {labels.backTo.replace('{lemma}', '')}<span {...origAttrs(hebrew)} className="orig">{alt.from}</span>
                </button>
              )}
            </div>
            <p className="m-0 mt-1.5 text-body leading-snug">
              <span {...origAttrs(data.entry.lang)} className="orig">{data.entry.lemma}</span>{' '}
              <span className="italic text-[var(--ink-soft)]">{data.entry.translit}</span>
              <span className="text-[var(--faint)]"> · </span>
              <strong className="font-semibold">{formatGloss(data.entry.gloss, data.entry.senses)}</strong>
            </p>
            {data.entry.indexLemma && (
              <p className="sans m-0 mt-2 text-small leading-relaxed text-[var(--ink-soft)]">
                <Template text={labels.indexLemma} parts={{ index: <span lang="grc" className="orig">{data.entry.indexLemma}</span>, lemma: <span lang="grc" className="orig">{data.entry.lemma}</span> }} />
              </p>
            )}
            {data.entry.formOf && (
              <p className="sans m-0 mt-2 text-small leading-relaxed text-[var(--ink-soft)]">
                <Template
                  text={labels.formOf}
                  parts={{
                    head: <span lang="grc" className="orig text-[var(--ink)]">{data.entry.formOf.lemma}</span>,
                    gloss: data.entry.formOf.gloss,
                    tense: labels.tenses[data.entry.formOf.tense],
                    n: (data.entry.combined ?? 0).toLocaleString(),
                  }}
                />{' '}
                <LookUp form={data.entry.formOf} label={labels.lookUp} onPick={() => setAlt({ strong: data.entry.formOf!.strong, from: data.entry.lemma })} />
              </p>
            )}
            {data.entry.forms && data.entry.forms.length > 0 && (
              <div className="sans m-0 mt-2 text-small leading-relaxed text-[var(--ink-soft)]">
                <p className="m-0">{labels.forms.replace('{n}', (data.entry.combined ?? 0).toLocaleString())}</p>
                <ul className="m-0 mt-1 flex list-none flex-wrap gap-x-4 gap-y-0 p-0">
                  {data.entry.forms.map((f) => (
                    <li key={f.strong}>
                      <LookUp form={f} label={`${labels.tenses[f.tense]}:`} onPick={() => setAlt({ strong: f.strong, from: data.entry.lemma })} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* A common misreading of this word, named and answered (F25). */}
          {data.note && (
            <aside className="ws-caution" aria-label={`${labels.watchOut}: ${NOTE_KINDS[data.note.kind][lang]}`}>
              <p className="kicker m-0 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>{labels.watchOut} · {NOTE_KINDS[data.note.kind][lang]}</span>
                <span className="conf" data-conf={data.note.label}><span className="sr-only">{CONF_PREFIX[lang]}</span>{CONFIDENCE[data.note.label][lang]}<span className="sr-only">. </span></span>
              </p>
              <p className="sans m-0 mt-1 text-micro leading-relaxed text-[var(--ink-soft)]">{NOTE_KIND_HINT[data.note.kind][lang]}</p>
              <p className="m-0 mt-2 text-ui leading-snug">{data.note.text[lang]}</p>
              <p className="sans m-0 mt-1.5 text-micro text-[var(--ink-soft)]">{labels.noteVerse} {localRef(data.note.verse, lang)}</p>
            </aside>
          )}

          {data.family && (
            <a href={lhref(lang, `/study/families/${data.family}`)} className="sans inline-flex min-h-11 items-center gap-1.5 text-small font-medium text-[var(--accent-ink)] underline decoration-[var(--rule-strong)] underline-offset-2 hover:text-[var(--accent)]">
              {labels.family} <ArrowRight size={14} aria-hidden="true" />
            </a>
          )}

          {/* 3. Save, and how often it comes up here. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {studyId ? (
              <button type="button" onClick={() => saved !== 'saving' && saved !== 'saved' && save()} aria-disabled={saved === 'saving' || saved === 'saved' || undefined} className="btn btn-sm min-h-11">
                {saved === 'saved' ? <Check size={14} /> : saved === 'saving' ? <Loader2 size={14} className="animate-spin motion-reduce:animate-none" /> : <NotebookPen size={14} />}
                {saved === 'saved' ? labels.saved : labels.save}
              </button>
            ) : (
              <a href={lhref(lang, startHref)} className="btn btn-ghost btn-sm min-h-11"><NotebookPen size={14} /> {labels.startNotebook}</a>
            )}
            {/* Focus stays on the button (aria-disabled, not disabled); the result is announced here. */}
            <span role="status" className={saved === 'error' ? 'sans text-micro text-[var(--danger)]' : 'sr-only'}>
              {saved === 'saved' ? labels.saved : saved === 'error' ? labels.saveFailed : ''}
            </span>
            {repeats > 1 && <span className="sans text-small text-[var(--ink-soft)]"><span aria-hidden="true" className="ws-same-swatch" /> {fill(labels.inPassage, repeats)}</span>}
          </div>

          {/* 4. Where it's used, book by book (F26), then the verses. */}
          {data.books && data.books.length > 1 && (
            <section aria-label={labels.chartTitle}>
              <p className="kicker m-0 mb-2">{labels.chartTitle}</p>
              <BookChart
                rows={data.books}
                lang={lang}
                here={passage.book}
                labels={{ title: labels.chartTitle, summary: labels.chartSummary, book: labels.chartBook, verses: labels.chartVerses, all: labels.chartAll, here: labels.chartHere }}
              />
            </section>
          )}

          {/* The word in use. */}
          <section aria-label={fill(labels.usedIn, data.all)}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="kicker m-0">{fill(labels.usedIn, data.all)}</p>
              <div role="group" className="ws-switch ws-switch-sm">
                <button type="button" aria-pressed={scope === 'all'} onClick={() => setScope('all')}>{labels.all}</button>
                <button type="button" aria-pressed={scope === 'book'} onClick={() => setScope('book')}>{labels.inBook.replace('{book}', passage.bookName)}</button>
              </div>
            </div>
            <ol className="ws-uses m-0 mt-3 list-none space-y-2 p-0">
              {uses.map((u) => (
                <li key={`${u.book}:${u.chapter}:${u.verse}`} className={u.book === passage.book && u.chapter === verse.chapter && u.verse === verse.verse ? 'ws-use-here' : ''}>
                  <p className="sans m-0 text-micro font-semibold text-[var(--accent-ink)]">{passage.lang ? `${bookName(u.book, passage.lang)} ${u.chapter}:${u.verse}` : u.label}</p>
                  <p className="m-0 mt-0.5 text-ui leading-snug"><Marked text={u.text} marks={u.marks} /></p>
                </li>
              ))}
            </ol>
            {uses.length < data.total && (
              <button type="button" onClick={() => !more && loadMore()} aria-disabled={more || undefined} className="btn btn-ghost btn-sm mt-3 min-h-11">
                {more && <Loader2 size={14} className="animate-spin motion-reduce:animate-none" />} {labels.more} ({data.total - uses.length})
              </button>
            )}
          </section>

          {/* 5. The raw dictionary entry, folded away. */}
          {(def || data.entry.homonyms) && (
            <details className="ws-entry group">
              <summary className="sans flex min-h-11 cursor-pointer list-none items-center gap-2 text-small font-medium text-[var(--accent-ink)]">
                <ChevronDown size={15} aria-hidden="true" className="transition-transform group-open:rotate-180" /> {labels.fullEntry}
              </summary>
              <div className="ws-def mt-2"><RichText text={def} /></div>
              {data.entry.homonyms && data.entry.homonyms.length > 0 && (
                <div className="mt-4 border-t border-[var(--rule)] pt-3">
                  <p className="kicker m-0">{labels.homonym}</p>
                  <p className="m-0 mt-1.5 text-ui leading-snug">{data.entry.homonyms.map((h) => formatGloss(h.gloss, h.senses)).join('; ')}</p>
                  <p className="sans m-0 mt-1 text-micro leading-relaxed text-[var(--ink-soft)]">{labels.homonymNote}</p>
                </div>
              )}
            </details>
          )}
        </>
      )}

      <p className="sans m-0 border-t border-[var(--rule)] pt-4 text-micro leading-relaxed text-[var(--ink-soft)]">
        {labels.credit} <a href="https://www.stepbible.org" target="_blank" rel="noopener noreferrer" className="underline decoration-[var(--rule-strong)] underline-offset-2 hover:text-[var(--accent)]">{labels.creditStep}</a>.
      </p>
    </div>
  );
}

const fill = (tpl: string, n: number) => tpl.replace('{n}', n.toLocaleString());

const BOOK_BY_NAME = new Map<string, string>(BOOK_NAMES.map((n, i) => [n, BOOK_CODES[i]]));
/** A note's verse ("John 1:29") with the book named in the reader's language. */
const localRef = (ref: string, lang: Lang) => {
  const m = ref.match(/^(.+?) (\d+:\d+)$/);
  const code = m ? BOOK_BY_NAME.get(m[1]) : undefined;
  return m && code ? `${bookName(code, lang)} ${m[2]}` : ref;
};

/** Fills {name} slots in a translated sentence with text or elements. */
function Template({ text, parts }: { text: string; parts: Record<string, React.ReactNode> }) {
  return <>{text.split(/(\{\w+\})/g).map((bit, i) => { const k = /^\{(\w+)\}$/.exec(bit)?.[1]; return <Fragment key={i}>{k && k in parts ? parts[k] : bit}</Fragment>; })}</>;
}

function LookUp({ form, label, onPick }: { form: { lemma: string; strong: string }; label: string; onPick: () => void }) {
  return (
    <button type="button" onClick={onPick} className="sans inline-flex min-h-11 items-center gap-1 align-middle font-medium text-[var(--accent-ink)] underline decoration-[var(--rule-strong)] underline-offset-2 hover:text-[var(--accent)]">
      {label.replace('{lemma}', '')}<span lang="grc" className="orig">{form.lemma}</span> <span className="mono text-micro text-[var(--faint)]">{form.strong}</span>
    </button>
  );
}

/** The abbreviations in the key that these notes actually use (SBL, MT, LXX...), as whole words. */
const abbrIn = (notes: string[], abbr: Record<string, string>) => Object.keys(abbr).filter((a) => notes.some((n) => new RegExp(`\\b${a}\\b`).test(n)));

function VerseNotes({ notes, labels }: { notes: string[]; labels: WordReaderLabels }) {
  const used = abbrIn(notes, labels.abbr);
  return (
    <section aria-label={labels.noteTitle} className="ws-note">
      <p className="kicker m-0 flex items-center gap-1.5"><ScrollText size={13} aria-hidden="true" /> {labels.noteTitle}</p>
      <ul className="m-0 mt-1.5 list-none space-y-1 p-0" lang="en">
        {notes.map((n, i) => <li key={i} className="text-small leading-snug"><RichText text={n} /></li>)}
      </ul>
      <p className="sans m-0 mt-2 text-micro leading-relaxed text-[var(--ink-soft)]">{labels.noteFrom}</p>
      {used.length > 0 && (
        <dl className="sans m-0 mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 gap-y-1 text-micro leading-snug text-[var(--ink-soft)]" aria-label={labels.noteKey}>
          {used.map((a) => (
            <Fragment key={a}>
              <dt className="mono font-medium text-[var(--ink)]">{a}</dt>
              <dd className="m-0">{labels.abbr[a]}</dd>
            </Fragment>
          ))}
        </dl>
      )}
    </section>
  );
}

const lookups = new Map<string, Promise<Lookup>>();
function fetchLookup(strong: string, book: string | undefined, offset: number): Promise<Lookup> {
  const key = `${strong}|${book ?? ''}|${offset}`;
  if (!lookups.has(key)) {
    const q = new URLSearchParams({ strong, offset: String(offset), ...(book ? { book } : {}) });
    const req = fetch(`/api/words?${q}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
    req.catch(() => lookups.delete(key));
    lookups.set(key, req);
  }
  return lookups.get(key)!;
}

function Marked({ text, marks }: { text: string; marks: [number, number][] }) {
  const sorted = [...marks].sort((a, b) => a[0] - b[0]);
  const out: React.ReactNode[] = [];
  let at = 0;
  sorted.forEach(([s, e], i) => {
    if (s < at) return;
    out.push(text.slice(at, s), <mark key={i}>{text.slice(s, e)}</mark>);
    at = e;
  });
  out.push(text.slice(at));
  return <>{out}</>;
}

/** Lexicon text: line breaks, **bold** and *italic*, nothing else. Never injected as HTML. */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, i) => (
        <p key={i} className="m-0 mt-1.5 first:mt-0">
          {line.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g).map((part, j) =>
            part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={j}>{part.slice(2, -2)}</strong>
            : part.startsWith('*') && part.endsWith('*') && part.length > 2 ? <em key={j}>{part.slice(1, -1)}</em>
            : part,
          )}
        </p>
      ))}
    </>
  );
}
