import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { readerEntries, behindId } from '@/lib/reader-entries';
import { marginGlosses } from '@/lib/annotate';
import { READER, readerLabels } from '@/lib/reader-copy';
import { splitLessonBlocks } from '@/lib/lesson-blocks';
import { getSession, getSessions, renderMarkdown } from '@/lib/content';
import { promoteLeadLabels, withToc } from '@/lib/toc';
import { sessionSteps } from '@/lib/lesson-steps';

const read = (f: string) => readFileSync(path.join(__dirname, '..', f), 'utf8');

describe('the lesson reader rail (L4)', () => {
  it('lists the text, the steps with their Behind this boxes, what follows, then the end', () => {
    const toc = [
      { id: 'the-text', text: 'The text' },
      { id: 'what-we-know', text: 'What we know' },
      { id: 'try-this', text: 'Try this' },
    ];
    const blocks = [
      { kind: 'html' as const, html: '<h2 id="the-text">The text</h2><p>x</p><h2 id="what-we-know">What we know</h2>' },
      { kind: 'behind' as const, title: 'The hope', refs: 'Psalm 96:10', html: '<p>y</p>' },
      { kind: 'html' as const, html: '<h2 id="try-this">Try this</h2>' },
      { kind: 'behind' as const, title: 'Second', refs: 'Isaiah 52:7', html: '<p>z</p>' },
    ];
    const e = readerEntries({ read: { id: 'passage', text: 'Read the text' }, toc, blocks, after: [{ id: 'practice', text: 'Practice', kind: 'practice' }], end: { id: 'end', text: 'Mark done' } });
    expect(e.map((x) => x.id)).toEqual(['passage', 'the-text', 'what-we-know', 'try-this', 'practice', 'end']);
    expect(e.map((x) => x.kind)).toEqual(['read', 'step', 'step', 'step', 'practice', 'end']);
    // Each box sits under the step it appears in, with the ids the page gives the boxes.
    expect(e[2].subs).toEqual([{ id: behindId(0), text: 'The hope' }]);
    expect(e[3].subs).toEqual([{ id: behindId(1), text: 'Second' }]);
    // The guide's steps keep their index, which is what "pick up where you left off" saves.
    expect(e.filter((x) => x.kind === 'step').map((x) => x.step)).toEqual([0, 1, 2]);
  });

  it("keeps the same steps as the member home's resume links, for every session", () => {
    for (const s of getSessions('en')) {
      const body = promoteLeadLabels(renderMarkdown(s.participant, 'en')).replace(/^\s*<h2>([^<]*)<\/h2>\s*<p>[\s\S]*?<\/p>/, (w, h: string) => (/^the question$/i.test(h.trim()) ? '' : w));
      const { html, toc } = withToc(body);
      const e = readerEntries({ toc, blocks: splitLessonBlocks(html), end: { id: 'end', text: 'x' } });
      expect(e.filter((x) => x.kind === 'step').map((x) => x.id), `session ${s.n}`).toEqual(sessionSteps(getSession(s.n, 'en')!, 'en').map((x) => x.id));
    }
  });

  it('lists a Behind this box under session 5 (the one that has one)', () => {
    const s = getSession(5, 'en')!;
    const { html, toc } = withToc(promoteLeadLabels(renderMarkdown(s.participant, 'en')));
    const e = readerEntries({ toc, blocks: splitLessonBlocks(html), end: { id: 'end', text: 'x' } });
    expect(e.flatMap((x) => x.subs ?? []).length).toBeGreaterThan(0);
  });

  it('has every new string in English, Spanish and Portuguese', () => {
    for (const [k, v] of Object.entries(READER)) {
      for (const l of ['en', 'es', 'pt'] as const) expect(v[l], `${k}.${l}`).toBeTruthy();
      expect(Object.values(v).join(' '), k).not.toContain('—');
    }
    expect(readerLabels('es', 'session').rail).toBe('En esta sesión');
    expect(readerLabels('pt', 'lesson').notebook).toBeTruthy();
    expect(readerLabels('en', 'session').notebook).toBeUndefined();
  });

  it('wraps both lesson pages in the reader, and drops the old step row and outline', () => {
    // Both routes are adapters over one lesson shell (F187), which wraps the lesson in the reader.
    for (const f of ['src/app/[lang]/course/[n]/page.tsx', 'src/app/[lang]/study/[n]/page.tsx']) {
      const src = read(f);
      expect(src, f).toContain('<LessonPage');
      expect(src, f).not.toMatch(/<LessonReader|LessonSteps|CourseOutline|ReadingProgress/);
    }
    const shell = read('src/components/lms/lesson-page.tsx');
    expect(shell).toContain('<LessonReader');
    expect(shell).toContain('id="passage"');
    // The top bar keeps an empty row for the reader to fill on phones.
    expect(read('src/components/site-header.tsx')).toContain('<div id="reader-band" />');
  });

  it('keys between steps only when focus is not in a field', () => {
    const src = read('src/components/lms/lesson-reader.tsx');
    expect(src).toMatch(/isField\(e\.target\)/);
    expect(src).toMatch(/INPUT\|TEXTAREA\|SELECT/);
  });
});

describe('margin glosses', () => {
  it('turns the guide\'s "Kind of writing" line into a gloss, in its own language', () => {
    expect(marginGlosses('<p><em>Kind of writing: a headline. Read it first.</em></p>')).toBe('<p class="margin-gloss"><span class="gloss-k">Kind of writing</span>a headline. Read it first.</p>');
    expect(marginGlosses('<p><em>Tipo de escrito: un titular.</em></p>')).toContain('<span class="gloss-k">Tipo de escrito</span>');
    expect(marginGlosses('<p><em>Tipos de escrito: Juan 1 es un prólogo.</em></p>')).toContain('margin-gloss');
    // Other italic paragraphs stay as they are.
    expect(marginGlosses('<p><em>(a close rendering)</em></p>')).toBe('<p><em>(a close rendering)</em></p>');
  });

  it('finds the gloss in every session that has one, in English and Spanish', () => {
    for (const lang of ['en', 'es'] as const) {
      for (const s of getSessions(lang)) {
        if (!/^\*(Kinds? of writing|Tipos? de escrito):/m.test(s.participant)) continue;
        expect(marginGlosses(renderMarkdown(s.participant, lang)), `${lang} ${s.n}`).toContain('class="margin-gloss"');
      }
    }
  });
});
