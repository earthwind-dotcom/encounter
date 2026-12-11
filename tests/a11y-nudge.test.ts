/**
 * The member-home reminder (HomeNudgeCard) only appears two or more days after a finished session,
 * which the browser sweep (check:a11y) can't produce on a fresh database. This renders it directly
 * and checks what the sweep would: a named landmark, a 44px labelled close button, its links inside
 * the sentence, and decorative icons hidden.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

// The card hides itself on the server (it can't know what this browser dismissed); render it as
// the browser does when nothing was dismissed.
vi.mock('react', async (orig) => ({ ...(await orig<typeof import('react')>()), useSyncExternalStore: () => null }));

const { HomeNudgeCard } = await import('@/components/home/home-nudge');
const { NUDGE_COPY } = await import('@/lib/nudge-copy');

const render = (lang: 'en' | 'es' | 'pt') =>
  renderToStaticMarkup(
    createElement(HomeNudgeCard, {
      nudge: { key: '3:2026-12-08', lastN: 3, days: 3, when: 'days', nextN: 4 },
      practice: { title: 'Lectio divina', href: '/practices/lectio' },
      lang,
    }),
  );

describe('member-home reminder accessibility', () => {
  for (const lang of ['en', 'es', 'pt'] as const) {
    it(`is a labelled aside with a 44px labelled close button (${lang})`, () => {
      const html = render(lang);
      expect(html).toMatch(new RegExp(`<aside[^>]*aria-label="${NUDGE_COPY.label[lang]}"`));
      const button = html.match(/<button[^>]*>/)?.[0] ?? '';
      expect(button).toContain(`aria-label="${NUDGE_COPY.hide[lang]}"`);
      expect(button).toMatch(/\bh-11\b/);
      expect(button).toMatch(/\bw-11\b/);
      expect(button).toMatch(/focus-visible:outline/);
      // Icons are decorative.
      for (const svg of html.match(/<svg[^>]*>/g) ?? []) expect(svg).toContain('aria-hidden="true"');
    });
  }
  it('keeps its links inside the sentence, so the inline-target exception applies', () => {
    const html = render('en');
    const sentence = html.match(/<p class="text-ui[^"]*">([\s\S]*?)<\/p>/)?.[1] ?? '';
    expect((sentence.match(/<a /g) ?? []).length).toBe(2);
  });
});
