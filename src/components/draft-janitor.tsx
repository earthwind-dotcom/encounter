'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { clearAllDrafts, clearOtherUsersDrafts } from '@/lib/autosave';

/**
 * Keeps unsaved-note drafts (src/lib/autosave.ts) private on shared devices. Signing out (any form
 * marked `data-clears-drafts`) removes every draft on the device, and so does deleting the account,
 * once it has happened: that form is marked `once-deleted`, since it may first ask who they are.
 * someone else signing in removes the drafts that aren't theirs. An expired session removes
 * nothing, so the person can sign back in and find their words.
 */
/** Set in this tab when the delete form is sent, so a link to the page it ends on can't remove anything by itself. */
const DELETING = 'enc-deleting';

export function DraftJanitor({ userId }: { userId: number | null }) {
  useEffect(() => {
    if (userId !== null) clearOtherUsersDrafts(userId);
  }, [userId]);

  const path = usePathname();
  useEffect(() => {
    try {
      if (!sessionStorage.getItem(DELETING) || !new URLSearchParams(window.location.search).has('deleted')) return;
      sessionStorage.removeItem(DELETING);
    } catch {
      return; // storage is off, so there are no drafts either
    }
    clearAllDrafts();
  }, [path]);

  useEffect(() => {
    const onSubmit = (e: SubmitEvent) => {
      if (!(e.target instanceof HTMLFormElement) || !e.target.hasAttribute('data-clears-drafts')) return;
      if (e.target.dataset.clearsDrafts !== 'once-deleted') return clearAllDrafts();
      try {
        sessionStorage.setItem(DELETING, '1');
      } catch {
        // storage is off, so there are no drafts either
      }
    };
    // Capture phase: before React's form action takes the event.
    document.addEventListener('submit', onSubmit, true);
    return () => document.removeEventListener('submit', onSubmit, true);
  }, []);

  return null;
}
