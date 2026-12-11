'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Check, Monitor, Moon, Settings2, Sun } from 'lucide-react';
import { LangSwitch } from './lang-switch';
import type { Lang } from '@/lib/i18n';

type Mode = 'light' | 'dark' | 'system';

export interface SettingsLabels {
  settings: string;
  theme: string;
  language: string;
  light: string;
  dark: string;
  system: string;
}

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const deviceTheme = (): 'light' | 'dark' => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

/**
 * Switches the theme in one step. Panels with their own color transitions would otherwise repaint
 * one by one (a half-light, half-dark page for a moment), so transitions are off while it switches,
 * and where the browser can, the whole page cross-fades once (skipped under reduced motion).
 */
function applyTheme(next: Mode) {
  const root = document.documentElement;
  const write = () => {
    if (next === 'system') delete root.dataset.theme;
    else root.dataset.theme = next;
    try {
      if (next === 'system') localStorage.removeItem('enc-theme');
      else localStorage.setItem('enc-theme', next);
    } catch {}
  };
  root.classList.add('theme-switching');
  const done = () => requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };
  if (doc.startViewTransition && !reduceMotion()) {
    doc.startViewTransition(write).finished.finally(done);
  } else {
    write();
    void root.offsetHeight;
    done();
  }
}

/**
 * Light or dark, starting from the theme you can see, plus "match my device". Lives in this
 * browser only (a per-viewer convenience).
 */
export function ThemeChoice({ labels }: { labels: SettingsLabels }) {
  const [mode, setMode] = useState<Mode>('system');
  const [device, setDevice] = useState<'light' | 'dark'>('light');
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    // Reads the theme the inline head script already applied; there is no server value to match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode(t === 'light' || t === 'dark' ? t : 'system');
    setDevice(deviceTheme());
    const onChange = () => setDevice(deviceTheme());
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  // The theme on screen, so the first press of the other one always changes something.
  const shown = mode === 'system' ? device : mode;

  const choose = (next: Mode) => {
    applyTheme(next);
    setMode(next);
  };

  const options: ['light' | 'dark', string, React.ReactNode][] = [
    ['light', labels.light, <Sun key="l" size={14} aria-hidden="true" />],
    ['dark', labels.dark, <Moon key="d" size={14} aria-hidden="true" />],
  ];
  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex items-center rounded-full border border-[var(--rule)] bg-[var(--glass-inner-2)] p-0.5" role="group" aria-label={labels.theme}>
        {options.map(([m, label, icon]) => (
          <button
            key={m}
            type="button"
            aria-pressed={shown === m}
            onClick={() => choose(m)}
            className={`sans inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-micro font-semibold transition-colors ${
              shown === m ? 'bg-[var(--glass-strong)] text-[var(--accent-ink)] shadow-[var(--shadow-glass)]' : 'text-[var(--ink-soft)] hover:text-[var(--ink)]'
            }`}
          >
            {icon} {label}
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-pressed={mode === 'system'}
        onClick={() => choose(mode === 'system' ? shown : 'system')}
        className="sans inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-1 text-micro font-medium text-[var(--ink-soft)] hover:text-[var(--ink)]"
      >
        <span aria-hidden="true" className={`grid h-4 w-4 place-items-center rounded-[5px] border ${mode === 'system' ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]' : 'border-[var(--rule-strong)]'}`}>
          {mode === 'system' && <Check size={11} strokeWidth={3} />}
        </span>
        <Monitor size={14} aria-hidden="true" /> {labels.system}
      </button>
    </div>
  );
}

/**
 * Theme and language in one small popover, so the header has room for what matters.
 * A disclosure button: Escape or a click outside closes it, and Escape returns focus to the button.
 */
export function SettingsMenu({ lang, labels }: { lang: Lang; labels: SettingsLabels }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onFocus = (e: FocusEvent) => {
      if (e.target instanceof Node && !wrap.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('focusin', onFocus);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('focusin', onFocus);
    };
  }, [open]);

  return (
    <div ref={wrap} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        // Starts with the visible "ES" so the name matches what a voice-control user sees.
        aria-label={`${lang.toUpperCase()}, ${labels.settings}: ${labels.theme}, ${labels.language}`}
        title={labels.settings}
        onClick={() => setOpen((o) => !o)}
        className="hit sans inline-flex h-9 cursor-pointer items-center gap-1 rounded-full px-2 text-micro font-semibold uppercase tracking-[.06em] text-[var(--ink-soft)] transition-colors hover:bg-[var(--glass-inner-hover)] hover:text-[var(--ink)] aria-expanded:bg-[var(--glass-inner-hover)] aria-expanded:text-[var(--ink)]"
      >
        <Settings2 size={16} aria-hidden="true" />
        <span aria-hidden="true">{lang}</span>
      </button>
      <div
        id={id}
        hidden={!open}
        role="group"
        aria-label={labels.settings}
        className="settings-pop glass-strong absolute right-0 top-11 z-50 w-max min-w-[244px] rounded-control p-4"
      >
        <p className="kicker mb-2">{labels.theme}</p>
        <ThemeChoice labels={labels} />
        <p className="kicker mb-2 mt-4">{labels.language}</p>
        <LangSwitch lang={lang} />
      </div>
    </div>
  );
}
