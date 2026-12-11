import { describe, expect, it } from 'vitest';
import { getSessions, renderMarkdown } from '@/lib/content';
import { getPassage, parseRefs } from '@/lib/bible';
import { directivesAsText, expandDirectives, splitLessonBlocks, type LessonBlock } from '@/lib/lesson-blocks';
import { withToc } from '@/lib/toc';

const md = `**Before**
Some text.

:::behind A title, with "quotes" | Exodus 12:13; Mark 14:24
First paragraph. [consensus]

Second paragraph.
:::

**After**
More text.

:::timeline
`;

describe('lesson blocks', () => {
  it('render as placeholders, then split back into runs of guide and blocks', () => {
    const html = renderMarkdown(md);
    expect(html).toContain('<aside class="behind" data-title="A title, with &quot;quotes&quot;" data-refs="Exodus 12:13; Mark 14:24">');
    const blocks = splitLessonBlocks(html);
    expect(blocks.map((b) => b.kind)).toEqual(['html', 'behind', 'html', 'timeline']);
    const box = blocks[1] as Extract<LessonBlock, { kind: 'behind' }>;
    expect(box.title).toBe('A title, with "quotes"');
    expect(box.refs).toBe('Exodus 12:13; Mark 14:24');
    // Both paragraphs survive inside the box, and the label became a badge.
    expect(box.html.match(/<p>/g)).toHaveLength(2);
    expect(box.html).toContain('class="conf" data-conf="consensus"');
    expect(blocks[0].kind === 'html' && blocks[0].html).not.toContain(':::');
  });
  it('leave Markdown without directives alone', () => {
    expect(expandDirectives('Just **text**.', (x) => x)).toBe('Just **text**.');
    expect(splitLessonBlocks('<p>x</p>')).toEqual([{ kind: 'html', html: '<p>x</p>' }]);
  });
  it('read as plain words in search', () => {
    expect(directivesAsText(md)).not.toContain(':::');
    expect(directivesAsText(md)).toContain('A title, with "quotes". Exodus 12:13; Mark 14:24.');
  });
});

describe('Behind this boxes in the course (critic panel F16)', () => {
  const want: Record<number, string[][]> = {
    5: [['PSA 96:10', 'DAN 7:13', 'ISA 52:7']],
    9: [['DAN 12:2', 'EZK 37:11']],
    10: [['EXO 12:13', 'LEV 16:20', 'EXO 6:6'], ['EXO 24:8', 'MRK 14:24']],
  };
  for (const lang of ['en', 'es'] as const) {
    const sessions = getSessions(lang);
    for (const [n, boxes] of Object.entries(want)) {
      it(`session ${n} (${lang}) has its boxes, and every text in them opens in the reader`, () => {
        const s = sessions.find((x) => x.n === Number(n))!;
        expect(s.translated).toBe(true);
        const blocks = splitLessonBlocks(withToc(renderMarkdown(s.participant, lang)).html).filter((b) => b.kind === 'behind');
        expect(blocks).toHaveLength(boxes.length);
        blocks.forEach((b, i) => {
          if (b.kind !== 'behind') return;
          const refs = parseRefs(b.refs);
          expect(refs.map((r) => `${r.book} ${r.from[0]}:${r.from[1]}`)).toEqual(boxes[i]);
          for (const r of refs) expect(getPassage(r).length, `${r.label}`).toBeGreaterThan(0);
          // Every box says how sure its claim is.
          expect(b.html).toMatch(/class="conf"/);
        });
      });
    }
  }
  it('Ezekiel 37 is shortened to the verses that explain the vision, and says so', () => {
    expect(getSessions('en').find((s) => s.n === 9)!.participant).toMatch(/full vision runs from 37:1 to 37:14/);
    expect(getSessions('es').find((s) => s.n === 9)!.participant).toMatch(/va de 37:1 a 37:14/);
  });
});

describe('Israel’s story in the course (critic panel F9, F32)', () => {
  const en = (n: number) => getSessions('en').find((s) => s.n === n)!;
  const es = (n: number) => getSessions('es').find((s) => s.n === n)!;
  it('session 4 shows the six-act story in the participant guide, in both languages', () => {
    for (const s of [en(4), es(4)]) {
      expect(splitLessonBlocks(renderMarkdown(s.participant)).filter((b) => b.kind === 'timeline')).toHaveLength(1);
      expect(s.facilitator).toMatch(/Bartholomew .* Goheen, \*The Drama of Scripture/);
    }
  });
  it('session 5 explains that Christ means Messiah, the anointed king', () => {
    expect(en(5).participant).toMatch(/"Christ" isn't Jesus' surname\. It's the Greek word for Messiah, a Hebrew word that means "anointed one"/);
    expect(es(5).participant).toMatch(/"Cristo" no es el apellido de Jesús\. Es la palabra griega para Mesías/);
  });
  it('session 10 names wrongs and their weight before God, not only a burden', () => {
    expect(en(10).participant).toMatch(/Your wrongs, and their weight before God, .* put you right with God\. \*\[our read\]/);
    expect(es(10).participant).toMatch(/Tus faltas, y su peso delante de Dios, .* te pone en paz con Dios\. \*\[our read\]/);
    expect(en(10).invitation).toMatch(/your wrongs and their weight before God/);
    expect(es(10).invitation).toMatch(/tus faltas y su peso delante de Dios/);
  });
});
