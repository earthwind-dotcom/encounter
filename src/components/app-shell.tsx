'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  BookOpenText,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  GraduationCap,
  Home,
  Info,
  LayoutDashboard,
  Library,
  LogIn,
  LogOut,
  MessageCircle,
  NotebookPen,
  Play,
  Settings,
  Sprout,
  UserRound,
  X,
} from 'lucide-react';
import { signOut } from '@/app/actions';
import { isCurrent } from './nav-links';
import { Initials } from './account-menu';
import { isBibleRoute, isLearnRoute, isReaderRoute, isYouRoute, signupNext } from '@/lib/shell-routes';
import { signupHref } from '@/lib/access';

/* ------------------------------------------------------------------ data from the server */

export interface LearnTrack {
  key: 'course' | 'study' | 'practices' | 'library';
  href: string;
  title: string;
  blurb: string;
  /** Members only, for the two courses: finished items and the total, with the "3 of 13" text. */
  progress?: { done: number; total: number; text: string };
}

export interface ContinueTarget {
  href: string;
  /** "Continue" or "Start Session 1". */
  label: string;
  /** What it opens, for the tooltip and the screen reader ("Session 3: ..."). */
  detail: string;
}

export interface YouLink {
  href: string;
  label: string;
  icon: 'account' | 'notebook' | 'desk' | 'talk' | 'about';
}

export interface ShellLabels {
  learn: string;
  bible: string;
  questions: string;
  home: string;
  you: string;
  close: string;
  nav: string;
  signIn: string;
  signUp: string;
  signOut: string;
  talk: string;
  settings: string;
  /** Lede on the visitor's You sheet. */
  joinLede: string;
  back: { course: string; study: string };
}

const YOU_ICONS = { account: Settings, notebook: NotebookPen, desk: LayoutDashboard, talk: MessageCircle, about: Info };
const TRACK_ICONS = { course: GraduationCap, study: BookOpenText, practices: Sprout, library: Library };

/* ------------------------------------------------------------------ the Learn list */

/** The Learn destinations as rows: an icon, the name, one line, and the member's progress. */
function LearnList({ tracks, path, onPick, itemRole }: { tracks: LearnTrack[]; path: string; onPick?: (href: string) => void; itemRole?: string }) {
  return (
    <ul className="m-0 list-none space-y-1 p-0" role={itemRole ? 'none' : undefined}>
      {tracks.map((tr) => {
        const Icon = TRACK_ICONS[tr.key];
        const here = path === tr.href ? 'page' : isCurrent(path, tr.href) ? 'true' : undefined;
        const pct = tr.progress ? Math.round((tr.progress.done / Math.max(1, tr.progress.total)) * 100) : 0;
        return (
          <li key={tr.href}>
            <Link
              href={tr.href}
              aria-current={here}
              onClick={() => onPick?.(tr.href)}
              className="learn-row group flex min-h-11 items-start gap-3.5 rounded-control px-3 py-3 outline-none"
            >
              <span aria-hidden="true" className="learn-tile grid h-10 w-10 shrink-0 place-items-center rounded-control">
                <Icon size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-body font-medium leading-snug text-[var(--ink)]">{tr.title}</span>
                  {tr.progress && <span className="mono shrink-0 text-micro text-[var(--ink-soft)]">{tr.progress.text}</span>}
                </span>
                <span className="sans mt-0.5 block text-small leading-snug text-[var(--ink-soft)]">{tr.blurb}</span>
                {tr.progress && (
                  <span aria-hidden="true" className="mt-2.5 block h-1 overflow-hidden rounded-full bg-[var(--rule)]">
                    <span className="learn-fill block h-full rounded-full" style={{ width: `${pct}%` }} />
                  </span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ desktop: the Learn disclosure */

/**
 * "Learn" in the desktop bar: a disclosure button (not a hover menu). Enter or Space opens it,
 * Escape closes it and returns focus, Tab moves through the links and out (which closes it),
 * a click outside closes it, and any navigation closes it.
 */
export function LearnMenu({ label, tracks }: { label: string; tracks: LearnTrack[] }) {
  const path = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const active = isLearnRoute(path);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpenOn(null);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  return (
    <div
      ref={wrap}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.preventDefault();
          setOpenOn(null);
          button.current?.focus();
        }
      }}
      onBlur={(e) => {
        if (open && e.relatedTarget && !wrap.current?.contains(e.relatedTarget as Node)) setOpenOn(null);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpenOn(open ? null : path)}
        className={`nav-pill sans inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-small font-medium ${active ? 'nav-pill-on' : ''}`}
      >
        {label}
        <ChevronDown size={14} aria-hidden="true" className="learn-chevron opacity-70" />
      </button>
      <div id={id} hidden={!open} className="settings-pop learn-pop glass-strong absolute left-0 top-12 z-50 w-[400px] rounded-surface p-2">
        <LearnList tracks={tracks} path={path} onPick={() => setOpenOn(null)} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ phone: sheets */

/** A bottom sheet as a native modal <dialog>: focus trap, Escape and the top layer come from the browser. */
export function Sheet({ id, label, closeLabel, children, className = '' }: { id: string; label: string; closeLabel: string; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  useEffect(() => ref.current?.close(), [path]);
  return (
    <dialog id={id} ref={ref} aria-label={label} className={`sheet ${className}`} onClick={(e) => e.target === ref.current && ref.current?.close()}>
      <div className="sheet-body">
        <span aria-hidden="true" className="sheet-handle" />
        <div className="flex items-center justify-between pb-1 pl-6 pr-3 pt-2">
          <h2 className="kicker m-0">{label}</h2>
          <button type="button" className="icon-btn !h-11 !w-11" aria-label={closeLabel} onClick={() => ref.current?.close()}>
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export const openSheet = (id: string) => (document.getElementById(id) as HTMLDialogElement | null)?.showModal();
/** Closes the open sheet when the link points at the page you're already on (no navigation happens). */
const closeIfHere = (path: string, href: string, id: string) => {
  if (isCurrent(path, href.split(/[?#]/)[0])) (document.getElementById(id) as HTMLDialogElement | null)?.close();
};

/** "Create free account", coming back to the page it was clicked on (F168). */
export function SignUpLink({ className, children, onClick }: { className?: string; children: React.ReactNode; onClick?: () => void }) {
  const path = usePathname();
  return <Link href={signupHref(signupNext(path))} className={className} onClick={onClick}>{children}</Link>;
}

/** The phone top bar's avatar (or person icon): opens the same "You" sheet as the tab. */
export function YouButton({ name, label }: { name: string | null; label: string }) {
  return (
    <button type="button" onClick={() => openSheet('sheet-you')} aria-label={label} title={label} className="grid h-11 w-11 cursor-pointer place-items-center rounded-full lg:hidden">
      {name ? <Initials name={name} /> : <UserRound size={19} />}
    </button>
  );
}

/** Renders its children everywhere but the home page (the member home has its own Continue card). */
export function NotOnHome({ children }: { children: React.ReactNode }) {
  return usePathname() === '/' ? null : <>{children}</>;
}

/** On a lesson page, the phone top bar points back to the course it belongs to. */
export function ReaderBack({ labels }: { labels: ShellLabels['back'] }) {
  const path = usePathname();
  if (!isReaderRoute(path)) return null;
  const course = path.startsWith('/course');
  return (
    <Link
      href={course ? '/course' : '/study'}
      data-reader-back=""
      className="sans -ml-1 inline-flex h-11 min-w-0 items-center gap-0.5 rounded-full pl-1.5 pr-3 text-small font-medium text-[var(--ink-soft)] hover:text-[var(--ink)] lg:hidden"
    >
      <ChevronLeft size={17} aria-hidden="true" className="shrink-0" />
      <span className="truncate">{course ? labels.course : labels.study}</span>
    </Link>
  );
}

/* ------------------------------------------------------------------ phone: the tab bar */

/**
 * The phone frame below 1024px: a fixed bottom tab bar (Home, Learn, Bible, Questions, You) plus the
 * Learn and You sheets it opens. Hidden on the lesson pages, which keep their own bar; the sheets stay
 * mounted there so the top bar's avatar can still open "You". The page gets bottom padding while the
 * bar is shown (globals.css, .tabbar), so the end of every page (the footer, a form's submit button)
 * stays clear of it, and the bar steps aside while you type.
 */
export function TabBar({
  labels,
  tracks,
  resume,
  you,
  member,
  settings,
}: {
  labels: ShellLabels;
  tracks: LearnTrack[];
  resume: ContinueTarget | null;
  you: YouLink[];
  member: { name: string; email: string } | null;
  /** Theme and language controls (server-rendered labels, client controls). */
  settings: React.ReactNode;
}) {
  const path = usePathname();
  const reader = isReaderRoute(path);
  const learnOn = isLearnRoute(path);
  const youOn = isYouRoute(path);

  const tab = (icon: React.ReactNode, text: string) => (
    <>
      <span aria-hidden="true" className="tab-pill">{icon}</span>
      <span className="tab-label">{text}</span>
    </>
  );
  const linkTab = (href: string, on: boolean, icon: React.ReactNode, text: string) => (
    <li>
      <Link href={href} aria-current={on ? 'page' : undefined} data-on={on || undefined} className="tab">
        {tab(icon, text)}
      </Link>
    </li>
  );
  const sheetTab = (sheet: string, on: boolean, icon: React.ReactNode, text: string) => (
    <li>
      <button type="button" aria-haspopup="dialog" data-on={on || undefined} onClick={() => openSheet(sheet)} className="tab">
        {tab(icon, text)}
      </button>
    </li>
  );

  const row = (l: YouLink) => {
    const Icon = YOU_ICONS[l.icon];
    return (
      <li key={l.href}>
        <Link
          href={l.href}
          aria-current={isCurrent(path, l.href) ? 'page' : undefined}
          onClick={() => closeIfHere(path, l.href, 'sheet-you')}
          className="learn-row sans flex min-h-12 items-center gap-3 rounded-control px-3 text-ui font-medium text-[var(--ink)]"
        >
          <Icon size={18} aria-hidden="true" className="text-[var(--accent)]" />
          <span className="flex-1">{l.label}</span>
          <ChevronRight size={16} aria-hidden="true" className="text-[var(--faint)]" />
        </Link>
      </li>
    );
  };

  return (
    <>
      {!reader && (
        <>
          <nav aria-label={labels.nav} className="tabbar no-print lg:hidden">
            <ul className="tabbar-inner glass-strong">
              {linkTab('/', path === '/', <Home size={20} />, labels.home)}
              {sheetTab('sheet-learn', learnOn, <GraduationCap size={20} />, labels.learn)}
              {linkTab('/study/words', isBibleRoute(path), <BookOpen size={20} />, labels.bible)}
              {linkTab('/questions', isCurrent(path, '/questions'), <CircleHelp size={20} />, labels.questions)}
              {sheetTab('sheet-you', youOn, member ? <Initials name={member.name} size="sm" /> : <UserRound size={20} />, labels.you)}
            </ul>
          </nav>
        </>
      )}

      <Sheet id="sheet-learn" label={labels.learn} closeLabel={labels.close}>
        <div className="px-3 pb-2">
          {resume && (
            <Link href={resume.href} onClick={() => closeIfHere(path, resume.href, 'sheet-learn')} className="learn-resume mx-1 mb-2 flex items-center gap-3 rounded-control px-4 py-3.5">
              <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]">
                <Play size={15} fill="currentColor" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="kicker kicker-accent block">{resume.label}</span>
                <span className="mt-0.5 block truncate text-ui font-medium text-[var(--ink)]">{resume.detail}</span>
              </span>
              <ArrowRight size={17} aria-hidden="true" className="text-[var(--accent)]" />
            </Link>
          )}
          <LearnList tracks={tracks} path={path} onPick={(href) => closeIfHere(path, href, 'sheet-learn')} />
        </div>
      </Sheet>

      <Sheet id="sheet-you" label={labels.you} closeLabel={labels.close}>
        <div className="px-3 pb-2">
          {member ? (
            <div className="flex items-center gap-3 px-3 pb-3 pt-1">
              <Initials name={member.name} />
              <div className="min-w-0">
                <p className="m-0 truncate text-ui font-medium leading-snug">{member.name}</p>
                <p className="sans m-0 truncate text-micro text-[var(--ink-soft)]">{member.email}</p>
              </div>
            </div>
          ) : (
            <div className="px-3 pb-4 pt-1">
              <p className="sans m-0 text-small leading-relaxed text-[var(--ink-soft)]">{labels.joinLede}</p>
              <div className="mt-4 grid gap-2.5">
                <SignUpLink onClick={() => closeIfHere(path, '/signup', 'sheet-you')} className="btn w-full">{labels.signUp}</SignUpLink>
                <Link href="/signin" onClick={() => closeIfHere(path, '/signin', 'sheet-you')} className="btn btn-ghost w-full"><LogIn size={15} aria-hidden="true" /> {labels.signIn}</Link>
              </div>
            </div>
          )}
          <ul className="m-0 list-none space-y-0.5 border-t border-[var(--rule)] p-0 pt-2">{you.map(row)}</ul>
        </div>
        <div className="mx-5 border-t border-[var(--rule)] py-4">
          <p className="kicker mb-3">{labels.settings}</p>
          {settings}
        </div>
        {member && (
          <form action={signOut} data-clears-drafts className="px-5 pb-2">
            <button type="submit" className="sans flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full text-small font-medium text-[var(--ink-soft)] hover:text-[var(--ink)]">
              <LogOut size={15} aria-hidden="true" /> {labels.signOut}
            </button>
          </form>
        )}
      </Sheet>
    </>
  );
}
