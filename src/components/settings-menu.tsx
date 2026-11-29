'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Monitor, Moon, Settings2, Sun } from 'lucide-react';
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

function applyTheme(next: Mode) {
  const root = document.documentElement;
  if (next === 'system') delete root.dataset.theme;
  else root.dataset.theme = next;
  try {
    if (next === 'system') localStorage.removeItem('enc-theme');
    else localStorage.setItem('enc-theme', next);
  } catch {}
}

/** Light / dark / automatic as three plain choices. Lives in this browser only (a per-viewer convenience). */
export function ThemeChoice({ labels }: { labels: SettingsLabels }) {
  const [mode, setMode] = useState<Mode>('system');
  useEffect(() => {
    const t = document.documentElement.dataset.theme;
    // Reads the theme the inline head script already applied; there is no server value to match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode(t === 'light' || t === 'dark' ? t : 'system');
  }, []);

  const choose = (next: Mode) => {
    applyTheme(next);
    setMode(next);
  };

  const options: [Mode, string, React.ReactNode][] = [
    ['light', labels.light, <Sun key="l" size={14} aria-hidden="true" />],
    ['dark', labels.dark, <Moon key="d" size={14} aria-hidden="true" />],
    ['system', labels.system, <Monitor key="s" size={14} aria-hidden="true" />],
  ];
  return (
    <div className="flex items-center rounded-full border border-[var(--rule)] bg-[var(--glass-inner-2)] p-0.5" role="group" aria-label={labels.theme}>
      {options.map(([m, label, icon]) => (
        <button
          key={m}
          type="button"
          aria-pressed={mode === m}
          onClick={() => choose(m)}
          className={`sans inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[.76rem] font-semibold transition-colors ${
            mode === m ? 'bg-[var(--glass-strong)] text-[var(--accent)] shadow-[var(--shadow-glass)]' : 'text-[var(--ink-soft)] hover:text-[var(--ink)]'
          }`}
        >
          {icon} {label}
        </button>
      ))}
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
        className="sans inline-flex h-9 cursor-pointer items-center gap-1 rounded-full px-2 text-[.75rem] font-semibold uppercase tracking-[.06em] text-[var(--ink-soft)] transition-colors hover:bg-[var(--glass-inner-hover)] hover:text-[var(--ink)] aria-expanded:bg-[var(--glass-inner-hover)] aria-expanded:text-[var(--ink)]"
      >
        <Settings2 size={16} aria-hidden="true" />
        <span aria-hidden="true">{lang}</span>
      </button>
      <div
        id={id}
        hidden={!open}
        role="group"
        aria-label={labels.settings}
        className="settings-pop glass-strong absolute right-0 top-11 z-50 w-max min-w-[244px] rounded-2xl p-4"
      >
        <p className="kicker mb-2">{labels.theme}</p>
        <ThemeChoice labels={labels} />
        <p className="kicker mb-2 mt-4">{labels.language}</p>
        <LangSwitch lang={lang} />
      </div>
    </div>
  );
}
