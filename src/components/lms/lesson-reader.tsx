'use client';

import Link from 'next/link';
import { createPortal } from 'react-dom';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowLeft, ArrowRight, BookMarked, BookOpen, Check, ChevronDown, Flag, Gauge, HelpCircle, ListOrdered, LogIn, NotebookPen, PanelRightClose, PenLine, ScrollText, Sprout, Undo2 } from 'lucide-react';
import type { AutosaveLabels } from '@/lib/autosave-copy';
import { AutosaveChip, AutosaveNotice } from '../autosave-status';
import { useAutosave } from '../use-autosave';
import { openSheet, Sheet } from '../app-shell';
import { onStepRequest, publishStep } from './step-signal';
import { onLessonState } from './lesson-state';
import type { Lang, OutlineLesson, ReaderEntry, SaveNote, SaveStep } from './types';
import { lhref, localizeLinks } from '@/lib/lang-url';

export type { ReaderEntry };

export interface ReaderLabels {
  /** The rail's name, e.g. "In this session". */
  rail: string;
  /** "{i} of {n}", for the place in the lesson. */
  of: string;
  /** Opens the steps sheet on a phone. */
  steps: string;
  skip: string;
  /** Spoken after a passed step, the current one and the lesson's own "done". */
  passed: string;
  here: string;
  done: string;
  keys: string;
  next: string;
  prev: string;
  all: string;
  notes: string;
  notesHint: string;
  notesPrivate: string;
  openNotes: string;
  hideNotes: string;
  close: string;
  signInNotes: string;
  signIn: string;
  /** Study lessons: a link from the notes to the lesson's own notebook. */
  notebook?: string;
  autosave: AutosaveLabels;
}

const KIND_ICON = { read: BookOpen, write: PenLine, practice: Sprout, questions: HelpCircle, end: Flag } as const;
const SUB_ICON = { check: Gauge, reflect: NotebookPen, deeper: BookMarked, lookback: Undo2 } as const;

/** Read vs practised (F104): the lesson marked done, and this week's practice tried at least once. */
export interface LessonStates {
  read: boolean;
  /** Undefined when the lesson has no practice. */
  practised?: boolean;
  labels: { read: string; notRead: string; practised: string; notPractised: string };
}
const WIDE = '(min-width: 1280px)';
const PANEL_KEY = 'enc-notes-panel';
const noop = () => () => {};
const onPanelPref = (fn: () => void) => {
  addEventListener(PANEL_KEY, fn);
  addEventListener('storage', fn);
  return () => {
    removeEventListener(PANEL_KEY, fn);
    removeEventListener('storage', fn);
  };
};
const readPanelPref = (): string | null => {
  try {
    return localStorage.getItem(PANEL_KEY);
  } catch {
    return null;
  }
};

function useMedia(query: string): boolean | null {
  return useSyncExternalStore(
    (fn) => {
      const m = matchMedia(query);
      m.addEventListener('change', fn);
      return () => m.removeEventListener('change', fn);
    },
    () => matchMedia(query).matches,
    () => null,
  );
}

const isField = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || !!t.closest('dialog, [role="tablist"], [role="listbox"], [role="menu"], .ws-text'));

/**
 * The lesson reader's frame (L4). Around the page's own content it adds:
 * - a step rail: on desktop a sticky outline of the lesson's sections (the text, the guide's steps
 *   and their "Behind this" boxes, practice, questions, the end), lit by scroll-spy, with passed
 *   steps checked and a progress line; on phones a compact row in the top bar (where you are,
 *   a progress line in segments) that opens the same list in a sheet;
 * - your notes for this lesson, docked: a right-hand panel from 1280px that can fold away, a sheet
 *   below that, saving as you type with the state in view ("Saved");
 * - j / k (or the left and right arrow keys) to move between sections, when focus isn't in a field.
 * The phone's bottom lesson bar (LessonComplete) hears where the reader is through step-signal.
 */
export function LessonReader({
  entries,
  head,
  part,
  labels,
  itemKey,
  lang,
  userId,
  initialNote,
  lessonDone,
  prev,
  next,
  allHref,
  returnTo,
  textLang,
  states,
  actions,
  children,
}: {
  entries: ReaderEntry[];
  /** "Session 5 of 13". */
  head: string;
  /** The part this lesson sits in, and its lessons (for "where am I in the course"). */
  part?: { title: string; count: string; lessons: OutlineLesson[]; currentId: string };
  labels: ReaderLabels;
  itemKey: string;
  lang: Lang;
  userId: number | null;
  initialNote: string;
  lessonDone: boolean;
  prev?: { href: string; label: string };
  next?: { href: string; label: string };
  allHref: string;
  returnTo: string;
  /** The language the guide's text (and so its step titles) is in, when it isn't the page's. */
  textLang?: Lang;
  /** For a member: whether the reading is done and the practice tried, shown on the rail. */
  states?: LessonStates;
  /** The host's persistence: the docked note and the step the reader is on ("pick up where you left off"). */
  actions: { saveNote: SaveNote; saveStep: SaveStep };
  children: React.ReactNode;
}) {
  const signedIn = userId !== null;
  const [active, setActive] = useState(0);
  const [within, setWithin] = useState(0);
  const [activeSub, setActiveSub] = useState<string | null>(null);
  const wide = useMedia(WIDE);
  // The end card and the practice card say when they change, so the rail keeps up without a reload.
  const [live, setLive] = useState<{ read?: boolean; practised?: boolean }>({});
  useEffect(() => onLessonState((c) => c.itemKey === itemKey && setLive((l) => ({ read: c.read ?? l.read, practised: c.practised ?? l.practised }))), [itemKey]);
  const read = live.read ?? states?.read ?? false;
  const practised = states?.practised === undefined ? undefined : (live.practised ?? states.practised);
  const jumping = useRef(false);
  const field = useRef<HTMLTextAreaElement | null>(null);
  const focusField = useRef(false);

  // The lesson walked one section at a time: everything but the end card, which is where you finish.
  const walk = entries.filter((e) => e.kind !== 'end');

  const note = useAutosave({
    userId,
    target: { kind: 'note', itemKey },
    initial: initialNote,
    save: (text) => actions.saveNote(itemKey, text),
    labels: labels.autosave,
  });

  // The top bar's empty second row (site-header), which this fills on phones.
  const band = useSyncExternalStore(noop, () => document.getElementById('reader-band'), () => null);

  // The docked panel remembers being folded away or opened; the first time, it opens if there's a note.
  const pref = useSyncExternalStore(onPanelPref, readPanelPref, () => 'ssr');
  const panel = pref === 'ssr' ? null : pref ? pref === 'open' : !!initialNote.trim();
  const setPanelSaved = (open: boolean) => {
    try {
      localStorage.setItem(PANEL_KEY, open ? 'open' : 'closed');
    } catch {}
    dispatchEvent(new Event(PANEL_KEY));
  };
  const docked = wide === true && panel === true;

  useEffect(() => {
    if (focusField.current && docked) {
      focusField.current = false;
      field.current?.focus();
    }
  }, [docked]);

  const openNotes = () => {
    if (wide) {
      if (!panel) focusField.current = true;
      else field.current?.focus();
      setPanelSaved(true);
    } else {
      document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach((d) => d.close());
      openSheet('sheet-notes');
      requestAnimationFrame(() => field.current?.focus());
    }
  };
  const foldNotes = () => {
    void note.flush();
    setPanelSaved(false);
    // Focus goes back to the button that opens them (it stays put; only the panel goes).
    document.querySelector<HTMLElement>('.reader-rail [data-notes-toggle]')?.focus();
  };

  // Scroll-spy: the section whose top has passed the reading line is the one you're on.
  useEffect(() => {
    const els = entries.map((e) => document.getElementById(e.id));
    const subs = entries.flatMap((e) => e.subs ?? []).map((s) => document.getElementById(s.id)).filter((e): e is HTMLElement => !!e);
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (jumping.current) return;
        const line = Math.min(200, innerHeight * 0.3);
        let idx = 0;
        els.forEach((el, i) => {
          if (el && el.getBoundingClientRect().top - line <= 0) idx = i;
        });
        const bottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
        if (bottom) idx = els.length - 1;
        const top = els[idx]?.getBoundingClientRect().top ?? 0;
        const nextTop = els.slice(idx + 1).find(Boolean)?.getBoundingClientRect().top ?? document.documentElement.scrollHeight - scrollY;
        setActive(idx);
        setWithin(bottom ? 1 : Math.max(0, Math.min(1, (line - top) / Math.max(1, nextTop - top))));
        const sub = subs.find((s) => {
          const r = s.getBoundingClientRect();
          return r.top - line <= 0 && r.bottom - line > 0;
        });
        setActiveSub(sub?.id ?? null);
      });
    };
    update();
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    return () => {
      removeEventListener('scroll', update);
      removeEventListener('resize', update);
      cancelAnimationFrame(raf);
    };
  }, [entries]);

  // For a member, the guide step they settle on is remembered for "Pick up where you left off".
  // The first value is only where the page opened, so it isn't saved; a short pause skips the
  // steps a fast scroll passes through.
  const settled = useRef<number | null>(null);
  const current = entries[active];
  const stepIndex = entries.slice(0, active + 1).reverse().find((e) => e.step !== undefined);
  const { saveStep } = actions;
  useEffect(() => {
    if (!signedIn || !stepIndex || stepIndex.step === undefined) return;
    if (settled.current === null) {
      settled.current = stepIndex.step;
      return;
    }
    if (settled.current === stepIndex.step) return;
    const s = stepIndex;
    const id = window.setTimeout(() => {
      settled.current = s.step!;
      saveStep(itemKey, { id: s.id, index: s.step!, label: s.text, lang }).catch(() => {});
    }, 1200);
    return () => clearTimeout(id);
  }, [stepIndex, signedIn, itemKey, lang, saveStep]);

  // The phone bar offers "Next step" until the last section, then "Finish".
  const walkIndex = Math.min(active, walk.length - 1);
  useEffect(() => {
    publishStep(walk.length ? { index: walkIndex, count: walk.length } : null);
  }, [walkIndex, walk.length]);
  useEffect(() => () => publishStep(null), []);

  const goTo = (id: string): boolean => {
    const target = document.getElementById(id);
    if (!target) return false;
    const i = entries.findIndex((e) => e.id === id || e.subs?.some((s) => s.id === id));
    if (i >= 0) setActive(i);
    jumping.current = true;
    let settle = 0;
    const done = () => {
      clearTimeout(settle);
      removeEventListener('scroll', wait);
      jumping.current = false;
      dispatchEvent(new Event('scroll'));
    };
    const wait = () => {
      clearTimeout(settle);
      settle = window.setTimeout(done, 140);
    };
    addEventListener('scroll', wait, { passive: true });
    wait();
    // Land just under the top bar (and the band on phones), measured as it will be once stuck.
    // On a phone, going down the page hides the bar and leaves only the reader's row (globals.css).
    const header = document.querySelector('.site-header')?.getBoundingClientRect();
    const row = document.querySelector('.reader-band-row');
    const down = target.getBoundingClientRect().top > 0;
    const offset = row && getComputedStyle(row).display !== 'none' && down ? row.getBoundingClientRect().height + 24 : Math.max((header && header.bottom > 0 ? header.bottom : 0) + 20, 96);
    const top = target.getBoundingClientRect().top + scrollY - offset;
    // No smooth scrolling: iOS Safari spends the next tap on stopping a scroll still animating.
    scrollTo({ top: Math.max(0, top), behavior: 'auto' });
    history.replaceState(null, '', `#${id}`);
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    return true;
  };
  const goToRef = useRef(goTo);
  useEffect(() => {
    goToRef.current = goTo;
  });

  // The phone bar's "Next step" asks for a section by its place in the walk.
  useEffect(
    () =>
      onStepRequest((i) => {
        const e = walk[i];
        if (e) goToRef.current(e.id);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entries],
  );

  // j / k and the left / right arrows, when focus isn't in a field, a dialog or a word list.
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isField(e.target)) return;
      const k = e.key;
      const dir = k === 'j' || k === 'ArrowRight' ? 1 : k === 'k' || k === 'ArrowLeft' ? -1 : 0;
      if (!dir) return;
      const to = entries[Math.max(0, Math.min(entries.length - 1, activeRef.current + dir))];
      if (!to) return;
      e.preventDefault();
      goToRef.current(to.id);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [entries]);

  const jump = (e: React.MouseEvent<HTMLAnchorElement>, id: string, sheet?: boolean) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (sheet) (document.getElementById('sheet-steps') as HTMLDialogElement | null)?.close();
    goTo(id);
  };

  const of = (i: number, n: number) => labels.of.replace('{i}', String(i)).replace('{n}', String(n));
  const place = of(walkIndex + 1, walk.length);
  const fraction = walk.length ? Math.min(1, (lessonDone ? walk.length : walkIndex + (active >= walk.length ? 1 : within)) / walk.length) : 0;
  const savedLook = note.status === 'idle' && note.value.trim() ? 'saved' : note.status;

  const list = (sheet?: boolean) => (
    <ol className="reader-steps m-0 list-none p-0">
      {entries.map((e, i) => {
        const state = lessonDone || i < active ? 'done' : i === active ? 'here' : 'ahead';
        const Icon = e.kind === 'step' ? null : KIND_ICON[e.kind];
        const stepNo = e.kind === 'step' ? entries.slice(0, i + 1).filter((x) => x.kind === 'step').length : 0;
        return (
          <li key={e.id} data-state={state} data-kind={e.kind} data-practised={e.kind === 'practice' && practised ? '' : undefined}>
            <a href={`#${e.id}`} onClick={(ev) => jump(ev, e.id, sheet)} aria-current={state === 'here' ? 'step' : undefined} className="reader-step">
              <span aria-hidden="true" className="reader-dot">
                {e.kind === 'practice' && practised ? <Sprout size={13} strokeWidth={2.5} /> : state === 'done' ? <Check size={12} strokeWidth={3} /> : Icon ? <Icon size={13} /> : <span className="mono">{stepNo}</span>}
              </span>
              <span className="min-w-0 flex-1">
                <span lang={e.kind === 'step' && textLang !== lang ? textLang : undefined}>{e.text}</span>
                <span className="sr-only"> ({state === 'done' ? (lessonDone ? labels.done : labels.passed) : state === 'here' ? labels.here : ''}{e.kind === 'practice' && states && practised !== undefined ? `, ${practised ? states.labels.practised : states.labels.notPractised}` : ''})</span>
              </span>
              {e.kind === 'practice' && practised && <span aria-hidden="true" className="reader-practised">{states?.labels.practised}</span>}
            </a>
            {e.subs && e.subs.length > 0 && (
              <ul className="reader-subs m-0 list-none p-0">
                {e.subs.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} onClick={(ev) => jump(ev, s.id, sheet)} aria-current={activeSub === s.id ? 'location' : undefined} className="reader-sub" data-sub={s.kind ?? 'behind'}>
                      {(() => {
                        const SubIcon = s.kind ? SUB_ICON[s.kind] : ScrollText;
                        return <SubIcon size={13} aria-hidden="true" className="shrink-0" />;
                      })()}
                      <span className="min-w-0 flex-1" lang={!s.kind && textLang !== lang ? textLang : undefined}>{s.text}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );

  const stateChips = states && (
    <ul className="reader-states sans" data-reader-states="">
      <li data-on={read ? '' : undefined}>
        <span aria-hidden="true" className="reader-state-dot">{read ? <Check size={10} strokeWidth={3.5} /> : <BookOpen size={10} />}</span>
        {read ? states.labels.read : states.labels.notRead}
      </li>
      {practised !== undefined && (
        <li data-on={practised ? '' : undefined} data-kind="practice">
          <span aria-hidden="true" className="reader-state-dot">{practised ? <Check size={10} strokeWidth={3.5} /> : <Sprout size={10} />}</span>
          {practised ? states.labels.practised : states.labels.notPractised}
        </li>
      )}
    </ul>
  );

  const meter = (
    <div className="reader-meter" aria-hidden="true">
      <span style={{ transform: `scaleX(${fraction})` }} />
    </div>
  );

  const notesRow = (
    <button type="button" data-notes-toggle="" onClick={() => (docked ? foldNotes() : openNotes())} aria-expanded={wide ? docked : undefined} aria-controls={wide ? 'reader-notes' : undefined} className="reader-notes-row">
      <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]"><NotebookPen size={16} /></span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-small font-medium text-[var(--ink)]">{labels.notes}</span>
        <span className="block text-micro text-[var(--ink-soft)]">{!wide ? labels.notesPrivate : docked ? labels.hideNotes : labels.openNotes}</span>
      </span>
      {signedIn && <AutosaveChip status={savedLook} labels={labels.autosave} />}
    </button>
  );

  const partList = part && (
    <details className="reader-part group">
      <summary className="sans flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-control px-2 text-small text-[var(--ink-soft)] hover:text-[var(--ink)]">
        <span className="min-w-0 flex-1 truncate font-medium text-[var(--ink)]">{part.title}</span>
        <span className="mono shrink-0 text-micro">{part.count}</span>
        <ChevronDown size={14} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <ol className="m-0 mt-1 list-none space-y-0.5 p-0">
        {part.lessons.map((l) => (
          <li key={l.id}>
            <Link href={lhref(lang, l.href)} aria-current={l.id === part.currentId ? 'page' : undefined} className="reader-part-link">
              <span aria-hidden="true" className={`reader-part-dot ${l.done ? 'is-done' : ''}`}>{l.done && <Check size={9} strokeWidth={4} />}</span>
              <span className="mono text-micro text-[var(--faint)]">{String(l.n).padStart(2, '0')}</span>
              <span className="min-w-0 flex-1 truncate">{l.title}</span>
            </Link>
          </li>
        ))}
      </ol>
    </details>
  );

  const neighbours = (
    <div className="flex items-center gap-2">
      {prev ? (
        <Link href={lhref(lang, prev.href)} className="reader-nb" aria-label={`${labels.prev}: ${prev.label}`}><ArrowLeft size={14} aria-hidden="true" /> <span className="truncate">{prev.label}</span></Link>
      ) : <span className="flex-1" />}
      {next ? (
        <Link href={lhref(lang, next.href)} className="reader-nb justify-end" aria-label={`${labels.next}: ${next.label}`}><span className="truncate">{next.label}</span> <ArrowRight size={14} aria-hidden="true" /></Link>
      ) : <span className="flex-1" />}
    </div>
  );

  const notesBody = (
    <div className="reader-notes-body">
      {signedIn ? (
        <div className="field !mb-0">
          <label htmlFor={`note-${itemKey}`} className="sr-only">{labels.notes}</label>
          <textarea
            ref={field}
            id={`note-${itemKey}`}
            className="input reader-notes-field"
            value={note.value}
            onChange={(e) => note.change(e.target.value)}
            onBlur={() => void note.flush()}
            onFocus={note.focused}
            aria-invalid={note.over > 0 || undefined}
            aria-describedby={`note-${itemKey}-hint`}
          />
          <AutosaveNotice status={note.status} labels={labels.autosave} restored={note.restored} length={note.length} over={note.over} text={note.value} onRetry={note.retryNow} />
          <div className="sans mt-2 flex flex-wrap items-center justify-between gap-2 text-micro text-[var(--ink-soft)]">
            <p id={`note-${itemKey}-hint`} className="m-0">{labels.notesPrivate}</p>
            <AutosaveChip status={savedLook} labels={labels.autosave} />
          </div>
          {labels.notebook && (
            <a href="#notebook" onClick={(e) => jump(e, 'notebook', true)} className="sans mt-4 inline-flex min-h-11 items-center gap-1.5 text-small font-medium">
              <ArrowRight size={14} aria-hidden="true" /> {labels.notebook}
            </a>
          )}
        </div>
      ) : (
        <div>
          <p className="sans m-0 text-small leading-relaxed text-[var(--ink-soft)]">{labels.signInNotes}</p>
          <Link href={lhref(lang, `/signup?next=${encodeURIComponent(returnTo)}`)} className="btn btn-ghost btn-sm mt-4"><LogIn size={14} aria-hidden="true" /> {labels.signIn}</Link>
        </div>
      )}
    </div>
  );

  const segments = (
    <div className="reader-segs" aria-hidden="true">
      {walk.map((e, i) => (
        <span key={e.id}>
          <span style={{ transform: `scaleX(${lessonDone || i < walkIndex ? 1 : i === walkIndex ? (active >= walk.length ? 1 : within) : 0})` }} />
        </span>
      ))}
    </div>
  );

  return (
    <div className="reader" data-notes={docked ? 'open' : 'closed'}>
      <a href="#reader-text" className="btn sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50">{labels.skip}</a>

      <nav aria-label={labels.rail} className="reader-rail no-print">
        <div className="reader-rail-inner">
          <div className="px-2 pb-3">
            <p className="kicker kicker-accent">{head}</p>
            <p className="sans mt-2 flex items-center justify-between gap-2 text-micro text-[var(--ink-soft)]">
              <span>{labels.rail}</span>
              <span className="mono">{place}</span>
            </p>
            {meter}
            {stateChips}
          </div>
          {list()}
          <div className="mt-3 space-y-2 border-t border-[var(--rule)] pt-3">
            {notesRow}
            {partList}
            {neighbours}
            <p className="outline-keys sans m-0 px-2 pt-1 text-micro text-[var(--faint)]" dangerouslySetInnerHTML={{ __html: localizeLinks(lang, labels.keys) }} />
          </div>
        </div>
      </nav>

      <div id="reader-text" tabIndex={-1} className="reader-main min-w-0 outline-none">
        {children}
      </div>

      {docked && (
        <aside id="reader-notes" aria-label={labels.notes} className="reader-notes no-print">
          <div className="reader-notes-inner paper">
            <div className="flex items-center gap-2 border-b border-[var(--rule)] px-4 py-3">
              <NotebookPen size={15} aria-hidden="true" className="text-[var(--accent)]" />
              <h2 className="kicker kicker-accent m-0 flex-1">{labels.notes}</h2>
              <button type="button" onClick={foldNotes} className="icon-btn !h-11 !w-11" aria-label={labels.hideNotes} title={labels.hideNotes}>
                <PanelRightClose size={17} />
              </button>
            </div>
            <p className="sans m-0 px-4 pt-3 text-micro text-[var(--ink-soft)]">{labels.notesHint}</p>
            <div className="p-4 pt-3">{notesBody}</div>
          </div>
        </aside>
      )}

      <Sheet id="sheet-notes" label={labels.notes} closeLabel={labels.close}>
        <div className="px-5 pb-3">
          <p className="sans m-0 mb-3 text-small text-[var(--ink-soft)]">{labels.notesHint}</p>
          {wide === false && notesBody}
        </div>
      </Sheet>

      <Sheet id="sheet-steps" label={labels.rail} closeLabel={labels.close}>
        <div className="px-4 pb-3">
          <div className="px-2 pb-3">
            <p className="kicker kicker-accent">{head}</p>
            <p className="sans mt-1 flex items-center justify-between text-micro text-[var(--ink-soft)]"><span>{current?.text}</span><span className="mono shrink-0 pl-3">{place}</span></p>
            {meter}
            {stateChips}
          </div>
          {list(true)}
          <div className="mt-3 space-y-2 border-t border-[var(--rule)] pt-3">
            {notesRow}
            {partList}
            <Link href={lhref(lang, allHref)} className="sans flex min-h-11 items-center gap-2 rounded-control px-2 text-small font-medium">
              <ListOrdered size={15} aria-hidden="true" /> {labels.all}
            </Link>
          </div>
        </div>
      </Sheet>

      {/* The phone top bar's second row: where you are, the steps sheet, your notes, and the progress line. */}
      {band &&
        createPortal(
          <>
            <div className="reader-band-row lg:hidden">
              <button type="button" aria-haspopup="dialog" onClick={() => openSheet('sheet-steps')} className="reader-band-steps" data-reader-steps="">
                <span className="mono shrink-0 text-micro text-[var(--accent-ink)]">{place}</span>
                <span className="min-w-0 flex-1 truncate text-left" lang={current?.kind === 'step' && textLang !== lang ? textLang : undefined}>{current?.text}</span>
                <ChevronDown size={15} aria-hidden="true" className="shrink-0 text-[var(--faint)]" />
                <span className="sr-only">, {labels.steps}</span>
              </button>
              <button type="button" aria-haspopup="dialog" onClick={openNotes} className="reader-band-notes" aria-label={labels.notes} title={labels.notes} data-reader-notes="">
                <NotebookPen size={17} aria-hidden="true" />
                {signedIn && note.value.trim() && <span aria-hidden="true" className="reader-band-dot" data-status={savedLook} />}
              </button>
            </div>
            {segments}
          </>,
          band,
        )}
    </div>
  );
}
