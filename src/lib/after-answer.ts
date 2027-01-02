import { after } from 'next/server';

/**
 * Runs `work` once the person has their answer, so it can't slow them down and how long it takes can't be measured.
 * Never throws: work that fails is logged, and the answer stands.
 */
export function afterAnswer(work: () => Promise<unknown>): void {
  const quietly = async () => {
    try {
      await work();
    } catch (e) {
      console.error('[after] failed', e instanceof Error ? e.message : e);
    }
  };
  try {
    after(quietly);
  } catch {
    void quietly(); // no request to wait for (a script, or a test)
  }
}
