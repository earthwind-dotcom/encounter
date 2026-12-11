import { describe, expect, it } from 'vitest';
import { GRID, gridBands, titleFits } from '@/lib/group-grid';
import { groupUnits } from '@/lib/group-units';
import { GROUP_COURSE_IDS } from '@/lib/group-course';
import { LANGS } from '@/lib/i18n';

/**
 * The group progress grid's part headers (Later item 5): a band spanning one or two columns used to
 * show only its badge, and longer titles were cut with "...". Now every band's full title is visible
 * text: over its columns when it fits whole, else in the key under the grid.
 */
describe('titleFits', () => {
  it('breaks only between words, within two lines', () => {
    expect(titleFits('Law', 60)).toBe(true);
    // One word wider than the band never fits (it would be cut or broken mid-word).
    expect(titleFits('apocalyptic', 60)).toBe(false);
    // Three lines' worth does not fit in two.
    expect(titleFits('aaaa bbbb cccc dddd eeee ffff', 4 * 6.8 + 1)).toBe(false);
    expect(titleFits('aaaa bbbb', 4 * 6.8 + 1)).toBe(true);
  });
});

describe('gridBands', () => {
  const unit = (id: string, title: string) => ({ section: { id, badge: id.toUpperCase(), title } });

  it('bands consecutive units of a part, and keys the titles that do not fit', () => {
    const bands = gridBands([unit('a', 'Short'), unit('a', 'Short'), unit('b', 'Prophecy and apocalyptic'), unit('c', 'What He Said and Did'), unit('c', ''), unit('c', ''), unit('c', '')]);
    expect(bands.map((b) => [b.id, b.span, b.inHeader])).toEqual([
      ['a', 2, true],
      ['b', 1, false],
      ['c', 4, true],
    ]);
  });

  for (const course of GROUP_COURSE_IDS) {
    for (const lang of LANGS) {
      it(`${course} ${lang}: every band's full title is shown, over its columns or in the key`, () => {
        const units = groupUnits(course, lang);
        const bands = gridBands(units);
        expect(bands.reduce((n, b) => n + b.span, 0)).toBe(units.length);
        for (const b of bands) {
          expect(b.title.trim().length, `${b.badge} has a title`).toBeGreaterThan(0);
          // In the header only when it fits whole, at the narrowest the columns get (36px each).
          if (b.inHeader) expect(titleFits(b.title, b.span * GRID.col - GRID.pad)).toBe(true);
        }
      });
    }
  }
});
