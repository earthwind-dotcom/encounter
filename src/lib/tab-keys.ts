import type { KeyboardEvent } from 'react';

/**
 * Arrow keys for a role="tablist" (WAI-ARIA tabs pattern): Left/Right (and Up/Down) move to the
 * previous or next tab, Home and End to the first and last, and the tab is selected as it gets
 * focus. Pair it with a roving tabIndex (0 on the selected tab, -1 on the rest) so Tab leaves the
 * list in one press.
 */
export function onTabListKey(e: KeyboardEvent<HTMLElement>, select: (i: number) => void) {
  const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
  if (!keys.includes(e.key)) return;
  const tabs = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')];
  const at = tabs.indexOf(document.activeElement as HTMLElement);
  if (at < 0 || !tabs.length) return;
  e.preventDefault();
  const last = tabs.length - 1;
  const to = e.key === 'Home' ? 0 : e.key === 'End' ? last : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (at === last ? 0 : at + 1) : at === 0 ? last : at - 1;
  tabs[to].focus();
  select(to);
}
