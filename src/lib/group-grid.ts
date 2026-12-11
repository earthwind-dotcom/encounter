/**
 * The header bands of a group's progress grid (/facilitate/groups): one band per unit (A to D) or
 * part (0 Before you start ... 10 Letter), spanning that band's columns. The badge sits on the
 * header's first line; the title goes under it only when it fits there whole (at most two lines in
 * the band's width, no word wider than the band); otherwise it goes in the key under the grid. So
 * every title is readable as visible text at any width and in any language, never cut with "...".
 */

export interface GridBand {
  id: string;
  badge: string;
  title: string;
  /** How many unit columns the band spans. */
  span: number;
  /** The title is shown in the header; false puts it in the key under the grid. */
  inHeader: boolean;
}

/**
 * The grid's measures, in px. A unit column is 36px (w-9); the header cell has 12px of side padding
 * (px-1.5). A conservative average for a 12px Geist glyph (caps and wide letters included), so an
 * estimate errs towards the key, not towards a title that doesn't fit.
 */
export const GRID = { col: 36, pad: 12, char: 6.8, lines: 2 } as const;

/** Whether `text` fits in `width` px within GRID.lines lines, breaking only between words. */
export function titleFits(text: string, width: number, m: { char: number; lines: number } = GRID): boolean {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const w = (s: string) => s.length * m.char;
  let lines = 1;
  let line = '';
  for (const word of words) {
    if (w(word) > width) return false;
    const next = line ? `${line} ${word}` : word;
    if (w(next) <= width) line = next;
    else {
      lines++;
      line = word;
    }
  }
  return lines <= m.lines;
}

/** Groups units (in course order) into header bands and decides where each band's title goes. */
export function gridBands(units: { section: { id: string; badge: string; title: string } }[], m: typeof GRID = GRID): GridBand[] {
  const bands: GridBand[] = [];
  for (const u of units) {
    const last = bands[bands.length - 1];
    if (last && last.id === u.section.id) last.span++;
    else bands.push({ ...u.section, span: 1, inHeader: false });
  }
  for (const b of bands) {
    b.inHeader = titleFits(b.title, b.span * m.col - m.pad, m);
  }
  return bands;
}
