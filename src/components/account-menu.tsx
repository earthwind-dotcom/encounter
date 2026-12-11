'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { LayoutDashboard, LogOut, MessageCircle, NotebookPen, Settings, UserRound } from 'lucide-react';
import { signOut } from '@/app/actions';
import { useBarePath } from '@/components/lang-context';

export interface AccountMenuItem {
  href: string;
  label: string;
  icon: 'you' | 'notebook' | 'desk' | 'settings' | 'talk';
}

const ICONS = {
  you: UserRound,
  notebook: NotebookPen,
  desk: LayoutDashboard,
  settings: Settings,
  talk: MessageCircle,
};

/** Initials in the ember disc. */
export function Initials({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const letters = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '·';
  return (
    <span aria-hidden="true" className={`sans grid place-items-center rounded-full bg-gradient-to-br from-[#a9532b] to-[#6e3018] font-semibold text-white shadow-[0_4px_12px_-4px_var(--accent-glow)] ${size === 'sm' ? 'h-[22px] w-[22px] text-[10px]' : size === 'lg' ? 'h-16 w-16 text-title sm:h-[72px] sm:w-[72px]' : 'h-8 w-8 text-micro'}`}>
      {letters}
    </span>
  );
}

/**
 * The member's own menu behind their initials: account, notebook, the facilitator desk (by
 * role), Talk to someone and sign out. A menu button: Enter, Space or the arrow keys open it on the first
 * (or last) item, arrows and Home/End move, Escape closes and returns focus, Tab closes.
 */
export function AccountMenu({ name, email, items, label, signOutLabel }: { name: string; email: string; items: AccountMenuItem[]; label: string; signOutLabel: string }) {
  // Open on the page it was opened on: navigating anywhere closes it without an effect.
  const path = useBarePath();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const setOpen = (v: boolean) => setOpenOn(v ? path : null);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();

  const itemsEls = () => Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
  const focusAt = (i: number) => {
    const els = itemsEls();
    if (!els.length) return;
    els[(i + els.length) % els.length].focus();
  };
  const openAt = (i: number) => {
    setOpen(true);
    requestAnimationFrame(() => focusAt(i));
  };
  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) button.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpenOn(null);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const onButtonKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openAt(0);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      openAt(-1);
    }
  };
  const onMenuKey = (e: React.KeyboardEvent) => {
    const els = itemsEls();
    const at = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); focusAt(at + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusAt(at - 1); }
    else if (e.key === 'Home') { e.preventDefault(); focusAt(0); }
    else if (e.key === 'End') { e.preventDefault(); focusAt(-1); }
    else if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'Tab') setOpen(false);
  };

  const row = 'sans flex w-full cursor-pointer items-center gap-3 rounded-control px-3 py-2.5 text-left text-small font-medium text-[var(--ink)] outline-none transition-colors hover:bg-[var(--glass-inner-hover)] focus:bg-[var(--accent-soft)] focus:text-[var(--accent-ink)]';

  return (
    <div ref={wrap} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => (open ? close(false) : setOpen(true))}
        onKeyDown={onButtonKey}
        title={`${name} · ${label}`}
        className="hit grid cursor-pointer place-items-center rounded-full p-0.5 transition-transform hover:scale-105 aria-expanded:ring-2 aria-expanded:ring-[var(--accent-soft)]"
      >
        <Initials name={name} />
        {/* Starts with the name you can see initials of, then what the button opens. */}
        <span className="sr-only">{name}, {label}</span>
      </button>
      <div
        ref={menu}
        id={id}
        role="menu"
        aria-label={label}
        hidden={!open}
        onKeyDown={onMenuKey}
        className="settings-pop glass-strong absolute right-0 top-11 z-50 w-[260px] rounded-control p-2"
      >
        <div className="px-3 pb-2 pt-1.5" role="none">
          <p className="truncate text-ui font-medium leading-snug">{name}</p>
          <p className="sans truncate text-micro text-[var(--ink-soft)]">{email}</p>
        </div>
        <div className="my-1 border-t border-[var(--rule)]" role="none" />
        {items.map((it) => {
          const Icon = ICONS[it.icon];
          return (
            <Link key={it.href} href={it.href} role="menuitem" tabIndex={-1} className={row} onClick={() => setOpen(false)}>
              <Icon size={16} className="text-[var(--accent)]" aria-hidden="true" /> {it.label}
            </Link>
          );
        })}
        <div className="my-1 border-t border-[var(--rule)]" role="none" />
        <form action={signOut} role="none" data-clears-drafts>
          <button type="submit" role="menuitem" tabIndex={-1} className={row}>
            <LogOut size={16} className="text-[var(--ink-soft)]" aria-hidden="true" /> {signOutLabel}
          </button>
        </form>
      </div>
    </div>
  );
}
