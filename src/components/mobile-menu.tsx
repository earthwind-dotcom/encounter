'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { ChevronRight, LogOut, Menu, MessageCircle, Search, X } from 'lucide-react';
import { signOut } from '@/app/actions';
import { isCurrent } from './nav-links';

/** Phone navigation: a glass sheet from the top, as a native <dialog>. Closes on navigation. */
export function MobileMenu({
  links,
  yours,
  talk,
  account,
  join,
  search,
  label,
  closeLabel,
  navLabel,
  children,
}: {
  links: { href: string; label: string }[];
  /** For members: their own pages (home, notebook, word study, desk, settings) and sign out. */
  yours: { title: string; links: { href: string; label: string }[]; signOut: string } | null;
  talk: { href: string; label: string };
  /** "Sign in" for visitors, the account page for members. */
  account: { href: string; label: string };
  /** "Create free account", for visitors only. */
  join: { href: string; label: string } | null;
  search: { href: string; label: string };
  label: string;
  closeLabel: string;
  /** The localized name for the main navigation landmark. */
  navLabel: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  useEffect(() => ref.current?.close(), [path]);
  // Tapping the page you're already on doesn't navigate, so close the menu by hand.
  const closeIfHere = (href: string) => isCurrent(path, href.split('?')[0]) && ref.current?.close();

  const row = (l: { href: string; label: string }, icon?: React.ReactNode) => (
    <Link
      key={l.href}
      href={l.href}
      aria-current={isCurrent(path, l.href) ? 'page' : undefined}
      onClick={() => closeIfHere(l.href)}
      className={`sans flex items-center justify-between rounded-control px-4 py-3.5 text-ui font-medium ${
        isCurrent(path, l.href) ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--ink)]'
      }`}
    >
      <span className="flex items-center gap-2.5">{icon}{l.label}</span>
      <ChevronRight size={17} className="text-[var(--faint)]" />
    </Link>
  );

  return (
    <>
      <button type="button" className="icon-btn lg:hidden" aria-label={label} onClick={() => ref.current?.showModal()}>
        <Menu size={19} />
      </button>
      <dialog
        ref={ref}
        aria-label={label}
        onClick={(e) => e.target === ref.current && ref.current?.close()}
        className="glass-strong m-0 mx-auto mt-3 max-h-[calc(100dvh-24px)] w-[calc(100vw-24px)] max-w-none overflow-y-auto rounded-surface p-0"
      >
        <div className="flex items-center justify-between px-5 pt-4">
          <span className="mono text-micro font-medium tracking-[.3em] uppercase">Encounter</span>
          <button type="button" className="icon-btn" aria-label={closeLabel} onClick={() => ref.current?.close()}>
            <X size={19} />
          </button>
        </div>
        {yours && (
          <section className="px-3 pt-1" aria-labelledby="menu-yours">
            <h2 id="menu-yours" className="kicker px-4 pb-1 pt-2">{yours.title}</h2>
            {yours.links.map((l) => row(l))}
          </section>
        )}
        <nav className={`px-3 pb-2 ${yours ? 'mt-1 border-t border-[var(--rule)] pt-2' : 'pt-1'}`} aria-label={navLabel}>
          {links.map((l) => row(l))}
          {row(search, <Search size={17} className="text-[var(--faint)]" aria-hidden="true" />)}
          {!join && !yours && row(account)}
        </nav>
        <div className="border-t border-[var(--rule)] px-5 py-4">{children}</div>
        <div className="space-y-3 px-5 pb-5">
          {join && (
            <>
              <Link href={join.href} onClick={() => closeIfHere(join.href)} className="btn w-full">{join.label}</Link>
              <Link href={account.href} onClick={() => closeIfHere(account.href)} className="btn btn-ghost w-full">{account.label}</Link>
            </>
          )}
          <Link href={talk.href} onClick={() => closeIfHere(talk.href)} className="btn btn-ghost w-full">
            <MessageCircle size={16} aria-hidden="true" /> {talk.label}
          </Link>
          {yours && (
            <form action={signOut} data-clears-drafts>
              <button type="submit" className="sans flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-2.5 text-small font-medium text-[var(--ink-soft)] hover:text-[var(--ink)]">
                <LogOut size={15} aria-hidden="true" /> {yours.signOut}
              </button>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
