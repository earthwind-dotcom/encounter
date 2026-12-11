'use client';

import { useEffect } from 'react';
import { clearAllDrafts, clearOtherUsersDrafts } from '@/lib/autosave';

/**
 * Keeps unsaved-note drafts (src/lib/autosave.ts) private on shared devices. Signing out or
 * deleting the account (any form marked `data-clears-drafts`) removes every draft on the device;
 * someone else signing in removes the drafts that aren't theirs. An expired session removes
 * nothing, so the person can sign back in and find their words.
 */
export function DraftJanitor({ userId }: { userId: number | null }) {
  useEffect(() => {
    if (userId !== null) clearOtherUsersDrafts(userId);
  }, [userId]);

  useEffect(() => {
    const onSubmit = (e: SubmitEvent) => {
      if (e.target instanceof HTMLFormElement && e.target.hasAttribute('data-clears-drafts')) clearAllDrafts();
    };
    // Capture phase: before React's form action takes the event.
    document.addEventListener('submit', onSubmit, true);
    return () => document.removeEventListener('submit', onSubmit, true);
  }, []);

  return null;
}
