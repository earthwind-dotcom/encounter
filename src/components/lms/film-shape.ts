/**
 * Which cut of a film a screen gets (./lesson-film.tsx). Every film has a wide (16:9) cut. A film
 * may also have a tall (9:16) cut of the same length, and a phone held upright plays that one.
 */
export type FilmShape = 'wide' | 'tall';

/**
 * A phone held upright: the one screen a tall cut is for. A tablet, or a phone on its side, is not.
 * The player's stage takes its shape from the same two conditions in CSS (`portrait:max-sm:`), so
 * the picture, the frame and the file always agree.
 */
export const UPRIGHT_PHONE = '(orientation: portrait) and (width < 40rem)';

export const pickShape = (hasTall: boolean, uprightPhone: boolean): FilmShape => (hasTall && uprightPhone ? 'tall' : 'wide');

/**
 * Where a reader stopped is kept in their own browser, under the film's wide file: the tall cut is
 * the same film, so the place carries from one to the other.
 */
export const resumeStorageKey = (src: string) => `lms:pos:${src}`;

/** Pick up where they stopped only when it is worth it: past the opening, and not in the last moments. */
export const resumeAt = (saved: number, duration: number): number | null => (saved > 5 && Number.isFinite(duration) && saved < duration - 10 ? saved : null);

/** 1× first, then faster, then the one slower speed. */
export const RATES = [1, 1.25, 1.5, 1.75, 2, 0.75];
export const nextRate = (rate: number) => RATES[(RATES.indexOf(rate) + 1) % RATES.length];

/** A browser may refuse storage (private windows, a full disk): the film still plays, it just starts from the top. */
export const position = {
  read(key: string): number {
    try {
      return Number(localStorage.getItem(key) || 0);
    } catch {
      return 0;
    }
  },
  write(key: string, seconds: number) {
    try {
      localStorage.setItem(key, String(Math.floor(seconds)));
    } catch {}
  },
  clear(key: string) {
    try {
      localStorage.removeItem(key);
    } catch {}
  },
};
