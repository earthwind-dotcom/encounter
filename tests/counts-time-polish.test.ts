import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { describe, expect, it } from 'vitest';
import { numberWord, sessionTime, LANGS } from '@/lib/i18n';
import { courseCounts, withCounts } from '@/lib/counts';
import { getSessions, renderMarkdown } from '@/lib/content';
import { getLessons } from '@/lib/study';
import { isFirstVisit } from '@/lib/learner-home';
import { signupNext } from '@/lib/shell-routes';
import { smartQuotes, smartQuotesHtml } from '@/lib/typography';

/** PR 10 (ux/counts-time-polish): F53 F56 F59 F61 F103 F138 F143 F145 F147 F151 F168 F184. */

const ROOT = process.cwd();
const read = (p: string) => readFileSync(path.join(ROOT, p), 'utf8');
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
  });
}

describe('counts come from the content (F56, F59, F103)', () => {
  it('spells numbers per language, feminine where the noun needs it', () => {
    expect(numberWord(19, 'en', { capital: true })).toBe('Nineteen');
    expect(numberWord(19, 'es', { feminine: true })).toBe('diecinueve');
    expect(numberWord(19, 'pt', { feminine: true, capital: true })).toBe('Dezenove');
    expect(numberWord(1, 'es', { feminine: true })).toBe('una');
    expect(numberWord(21, 'es', { feminine: true })).toBe('veintiuna');
    expect(numberWord(2, 'pt', { feminine: true })).toBe('duas');
    expect(numberWord(22, 'pt', { feminine: true })).toBe('vinte e duas');
    expect(numberWord(42, 'en')).toBe('42');
  });

  it('fills {sessions} and {lessons} with the real counts', () => {
    const n = courseCounts('en');
    expect(n.sessions).toBe(getSessions('en').length);
    expect(n.lessons).toBe(getLessons('en').length);
    expect(withCounts('{Lessons} lessons, {sessions} sessions', 'en')).toBe(`${numberWord(n.lessons, 'en', { capital: true })} lessons, ${numberWord(n.sessions, 'en')} sessions`);
    expect(withCounts('{Lessons} lecciones', 'es')).toBe(`${numberWord(getLessons('es').length, 'es', { feminine: true, capital: true })} lecciones`);
  });

  it('types no count of sessions or lessons into the interface copy', () => {
    const words = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|trece|catorce|quince|diecinueve|veinte|treze|catorze|quinze|dezenove|vinte|\\d+';
    const re = new RegExp(`\\b(${words})[ -](sessions?|lessons?|sesiones|lecciones|sessões|lições)\\b`, 'gi');
    const offenders: string[] = [];
    for (const f of walk(path.join(ROOT, 'src'))) {
      const rel = path.relative(ROOT, f);
      for (const [i, raw] of readFileSync(f, 'utf8').split('\n').entries()) {
        // Comments may describe the content; only copy counts.
        const line = raw.replace(/^\s*(\*|\/\/|\/\*).*$/, '').replace(/\s\/\/ .*$/, '');
        for (const m of line.matchAll(re)) {
          // The one canonical sentence: "Fourteen lessons in four steps ..., then five more" (part one of two, accurate).
          // A rate, not a count ("one session a week").
          if (/^(one|una|uma) (session|sesión|sessão) (a|por) (week|semana)/i.test(line.slice(m.index ?? 0))) continue;
          if (rel === path.join('src', 'app', 'study', 'page.tsx') && /(Fourteen|Catorce|Catorze) (lessons|lecciones|lições) (in|en|em) (four|cuatro|quatro)/i.test(line)) continue;
          offenders.push(`${rel}:${i + 1} ${m[0]}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('the sign-up list names both courses', () => {
    expect(read('src/app/signup/page.tsx')).toMatch(/Both courses: \{sessions\} sessions and \{lessons\} lessons/);
  });
});

describe('one honest session time (F53, F61, F143)', () => {
  it('every session, English and Spanish, sets its own minutes', () => {
    const dir = path.join(ROOT, 'content', 'course');
    const files = readdirSync(dir).filter((f) => /^session-\d+(\.es)?\.md$/.test(f));
    expect(files.length).toBe(26);
    for (const f of files) {
      const { data } = matter(readFileSync(path.join(dir, f), 'utf8'));
      expect(Number(data.minutes), f).toBeGreaterThanOrEqual(15);
      expect(Number(data.minutes), f).toBeLessThanOrEqual(60);
      if (!f.includes('.es.')) expect(data.locked, f).toBe(true);
    }
    // The Spanish twin promises the same time as the English.
    for (const lang of ['es'] as const) for (const s of getSessions(lang)) expect(s.minutes).toBe(getSessions('en').find((e) => e.n === s.n)!.minutes);
  });

  it('reads "About 30 min · then a week to try it" in every language', () => {
    expect(sessionTime(30, 'en')).toBe('About 30 min · then a week to try it');
    expect(sessionTime(30, 'es')).toBe('Unos 30 min · luego una semana para practicarla');
    expect(sessionTime(30, 'pt')).toBe('Cerca de 30 min · depois uma semana para praticar');
    expect(sessionTime(20, 'en', false)).toBe('About 20 min');
  });

  it('no session time anywhere is a bare "min read" or "half an hour"', () => {
    for (const f of ['src/app/course/page.tsx', 'src/app/course/[n]/page.tsx', 'src/components/home/member-home.tsx']) {
      const src = read(f);
      expect(src, f).not.toMatch(/min read'|half an hour|media hora|meia hora/);
      expect(src, f).toMatch(/sessionTime\(/);
    }
  });

  it('doTime is a whole phrase, never glued to "to do" (lesson 8 reads as English)', () => {
    for (const lang of LANGS) {
      for (const l of getLessons(lang)) {
        expect(l.doTime, `${lang} ${l.n}`).toMatch(/on your passage|con tu pasaje|com sua passagem/);
      }
    }
    expect(getLessons('en').find((l) => l.n === 8)!.doTime).toBe('45 min on your passage, or 2 hours for the long version');
    expect(read('src/app/study/page.tsx')).not.toMatch(/'to do'|para hacerla/);
  });
});

describe('first visit and the way back (F168)', () => {
  it('is new until something is finished or written, not until a lesson is opened', () => {
    expect(isFirstVisit(new Set(), 0)).toBe(true);
    expect(isFirstVisit(new Set(['course:1']), 0)).toBe(false);
    expect(isFirstVisit(new Set(['practice:lament']), 0)).toBe(false);
    expect(isFirstVisit(new Set(), 1)).toBe(false);
  });

  it('"Create free account" comes back to the page it was clicked on', () => {
    expect(signupNext('/questions/suffering')).toBe('/questions/suffering');
    expect(signupNext('/practices/examen')).toBe('/practices/examen');
    expect(signupNext('/')).toBe('/');
    for (const p of ['/signup', '/signin', '/forgot', '/reset', null, undefined, '//evil.example', 'https://x.y']) expect(signupNext(p)).toBe('/course/1');
    for (const f of ['src/components/site-header.tsx', 'src/components/app-shell.tsx', 'src/components/site-footer.tsx']) expect(read(f), f).not.toContain('/signup?next=/course/1');
  });
});

describe('keyboard and buttons (F184, F151)', () => {
  it('opens search with Cmd/Ctrl+K only, no bare "/"', () => {
    const src = read('src/components/command-palette.tsx');
    expect(src).toMatch(/e\.key === 'k' && \(e\.metaKey \|\| e\.ctrlKey\)/);
    expect(src).not.toMatch(/e\.key === '\/'/);
  });

  it('styles pending buttons and keeps hover lifts to real pointers', () => {
    const css = read('src/app/globals.css');
    expect(css).toMatch(/\.btn\[aria-disabled="true"\][^{]*\{[^}]*cursor: progress/);
    // No unguarded hover lift: every translateY on :hover sits inside a (hover: hover) block.
    const outside = css.replace(/@media \(hover: hover\)[^{]*\{(?:[^{}]*\{[^}]*\})*[^{}]*\}/g, '');
    expect(outside).not.toMatch(/:hover\s*\{[^}]*translateY/);
  });
});

describe('smart quotes at render (F138)', () => {
  it('curls quotes and apostrophes in plain text', () => {
    expect(smartQuotes(`In what sense is this "God's word," and how?`)).toBe('In what sense is this “God’s word,” and how?');
    expect(smartQuotes(`'Tis the '70s, she said 'hello'.`)).toBe('‘Tis the ’70s, she said ‘hello’.');
    expect(smartQuotes('(“already”)')).toBe('(“already”)');
  });

  it('leaves tags, attributes, comments and code alone', () => {
    const html = `<p class="x" data-a='1'>He said "go" <code>a = "b"</code> <!-- "c" --> it's <a href="/q?x='y'">"here"</a></p><pre><code>don't</code></pre>`;
    expect(smartQuotesHtml(html)).toBe(`<p class="x" data-a='1'>He said “go” <code>a = "b"</code> <!-- "c" --> it’s <a href="/q?x='y'">“here”</a></p><pre><code>don't</code></pre>`);
  });

  it('renders course markdown with curly quotes and the badges intact', () => {
    const html = renderMarkdown(`The titles "according to Matthew" appear. *[consensus]*\n\nIt's "fine".`);
    expect(html).toContain('“according to Matthew”');
    expect(html).toContain('It’s “fine”.');
    expect(html).toContain('<span class="conf" data-conf="consensus">');
    expect(html).not.toMatch(/&quot;|&#39;/);
  });

  it('the first session renders with no straight quotes in its text', () => {
    const text = renderMarkdown(getSessions('en')[0].participant).replace(/<!--[\s\S]*?-->|<[^>]+>/g, ' ');
    expect(text).not.toMatch(/["']|&quot;|&#39;/);
  });
});
