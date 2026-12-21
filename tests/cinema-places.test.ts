import { describe, expect, it } from 'vitest';
import { CINEMA, placeName } from '../src/lib/cinema-photos';
import { PHOTOS } from '../src/lib/photos';

/**
 * The cinematic home page prints a credit under each of its photographs, with the place first. The page
 * is in three languages, so each of those places needs a Spanish and a Portuguese name: an English place
 * name in the middle of a Spanish credit reads as a mistake.
 */
// The photographs that page credits: its own three, the four doors, and the codex.
const ON_THE_PAGE = [CINEMA.arbel, CINEMA.boat, CINEMA.day, PHOTOS.questionsPage!, PHOTOS.study!, PHOTOS.about!, PHOTOS.course!, PHOTOS.hero!];

describe('place names in the cinematic home page credits', () => {
  it('prints the recorded name in English', () => {
    for (const p of ON_THE_PAGE) expect(placeName(p.place, 'en')).toBe(p.place);
  });

  it('has a Spanish and a Portuguese name for every place the page credits', () => {
    for (const p of ON_THE_PAGE) {
      for (const lang of ['es', 'pt'] as const) {
        const name = placeName(p.place, lang);
        expect(name, `${p.place} (${lang})`).toBeTruthy();
        // London is the one English word left to translate in a library's proper name.
        expect(name, `${p.place} (${lang})`).not.toMatch(/\b(Sea|Mount|wilderness|London|over|from)\b/);
        expect(name).not.toContain('\u2014');
      }
    }
  });

  it('leaves a place it does not know as recorded', () => {
    expect(placeName('Tiberias', 'es')).toBe('Tiberias');
  });
});
