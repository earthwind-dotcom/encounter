import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONF_PREFIX, confInnerHtml } from '@/lib/i18n';

const css = readFileSync('src/app/a11y.css', 'utf8');
const layout = readFileSync('src/app/[lang]/layout.tsx', 'utf8');
const ci = readFileSync('.github/workflows/check.yml', 'utf8');
const block = (query: string) => {
  const at = css.indexOf(query);
  expect(at, `${query} block`).toBeGreaterThan(-1);
  return css.slice(at);
};

describe('accessibility layer (a11y.css)', () => {
  it('loads after globals.css on every page', () => {
    expect(layout.indexOf("import '../a11y.css'")).toBeGreaterThan(layout.indexOf("import '../globals.css'"));
  });

  it('grows compact controls to a 44px tap area without changing their drawn size (F160)', () => {
    expect(css).toMatch(/top: min\(0px, calc\(50% - 1\.375rem\)\)/);
    for (const sel of ['.hit::after', '.btn::after', '.nav-pill::after', '.journey-node::after', '.ws-switch button::after']) expect(css).toContain(sel);
  });

  it('draws selected, pressed and current states with system colors in Windows High Contrast (F178)', () => {
    const fc = block('@media (forced-colors: active)');
    for (const sel of ['[aria-pressed="true"]', '[aria-current="page"]', '[aria-current="step"]', '.ws-word[data-on]', '.nav-pill-on']) expect(fc).toContain(sel);
    expect(fc).toMatch(/background: Highlight !important;\s*color: HighlightText !important;/);
    // Pills, badges, progress, rings, focus and glass edges all survive forced colors.
    for (const sel of ['.pill', '.conf:not([data-weight="quiet"])', '.bar > span', '.ring-arc', ':focus-visible', '.glass']) expect(fc).toContain(sel);
  });

  it('turns every frosted surface solid when less transparency is asked for', () => {
    const rt = block('@media (prefers-reduced-transparency: reduce)');
    for (const sel of ['.sheet', '.ws-panel', '.header-glass', 'dialog::backdrop']) expect(rt).toContain(sel);
  });

  it('runs the a11y sweep in CI', () => {
    // One machine per language (check.yml); tests/ci-parts.test.ts holds the rest of the list.
    for (const lang of ['en', 'es']) expect(ci).toMatch(new RegExp(`checks: check:a11y\\n\\s+a11y_langs: ${lang}\\n`));
  });
});

describe('confidence prefix copy (F177)', () => {
  it('has the hidden prefix in every language, and wraps the label with it', () => {
    expect(CONF_PREFIX).toEqual({ en: 'Confidence: ', es: 'Confianza: ', pt: 'Confiança: ' });
    expect(confInnerHtml('Debated', 'en')).toBe('<span class="sr-only">Confidence: </span>Debated<span class="sr-only">. </span>');
  });
});
