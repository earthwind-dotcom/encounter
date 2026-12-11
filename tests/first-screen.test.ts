import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { UntranslatedNote } from '@/components/untranslated-note';
import { t } from '@/lib/i18n';

/**
 * Scripture in the first phone screen (the follow-up to #98): the layout moves that keep the
 * passage's first line above the phone bar on every lesson page in every language. The measured
 * check is in scripts/e2e-lesson-reader.mts (firstScreen); these hold the pieces in place.
 */
const read = (f: string) => readFileSync(path.resolve(__dirname, '..', f), 'utf8');

describe('the "not translated yet" note', () => {
  it('is a one-line chip on phones that opens to the full sentence', () => {
    for (const lang of ['es', 'pt'] as const) {
      const html = renderToStaticMarkup(createElement(UntranslatedNote, { lang, variant: 'chip' }));
      expect(html).toMatch(/^<details class="xlate-chip[^"]*sm:hidden"/);
      expect(html).toContain(`${t('inEnglish', lang)}`);
      // Nothing is lost: the full note is inside the chip.
      expect(html).toContain(t('notTranslated', lang));
    }
  });

  it('keeps the dashed notice from sm up, and says nothing in English', () => {
    const full = renderToStaticMarkup(createElement(UntranslatedNote, { lang: 'pt', variant: 'full' }));
    expect(full).toContain('hidden sm:block');
    expect(full).toContain(`<span class="xlate block">${t('notTranslated', 'pt')}</span>`);
    expect(renderToStaticMarkup(createElement(UntranslatedNote, { lang: 'en', variant: 'chip' }))).toBe('');
    expect(renderToStaticMarkup(createElement(UntranslatedNote, { lang: 'en', variant: 'full' }))).toBe('');
  });

  it('is used by both lesson routes, chip in the meta line and notice under the header', () => {
    for (const f of ['src/app/[lang]/course/[n]/page.tsx', 'src/app/[lang]/study/[n]/page.tsx']) {
      const src = read(f);
      expect(src, f).toMatch(/<UntranslatedNote lang=\{lang\} variant="chip" \/>/);
      expect(src, f).toMatch(/<UntranslatedNote lang=\{lang\} variant="full" \/>/);
      expect(src, f).not.toContain("t('notTranslated'");
    }
  });
});

describe('the lesson header on phones', () => {
  const shell = read('src/components/lms/lesson-page.tsx');
  it('moves the byline under the passage on phones and keeps it under the title from sm up', () => {
    expect(shell).toContain('<div className="hidden sm:block">{header.byline}</div>');
    expect(shell).toMatch(/const phoneByline = header\.byline && <div className="sm:hidden/);
    // Reading: right after the passage. Locked preview: right after the header.
    expect(shell).toMatch(/id="passage"[^\n]*\n[^\n]*\n\s*\{phoneByline\}/);
    expect(shell).toMatch(/\{head\}\n\s*\{phoneByline\}/);
  });

  it('holds the meta line in a div, so the chip (a <details>) is valid inside it', () => {
    expect(shell).not.toMatch(/<p className="sans mt-3 flex[^>]*>\{header\.meta\}/);
    expect(shell).toMatch(/<div className="sans mt-3 flex[^>]*>\{header\.meta\}<\/div>/);
  });

  it('puts the Read / Word study switch in the reading card\'s title row', () => {
    const reader = read('src/components/word-study/word-reader.tsx');
    expect(reader).toContain('ws-switch ws-switch-head ml-auto');
    expect(reader).toMatch(/<BookOpen [^>]*className="hidden [^"]*sm:block"/);
    expect(read('src/app/globals.css')).toMatch(/\.ws-switch-head button \{ padding-inline: \.7rem; \}/);
  });
});
