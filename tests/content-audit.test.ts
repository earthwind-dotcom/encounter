import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getQuestions, getSessions } from '@/lib/content';

/**
 * Regression tests for the residue of the November 2026 content audit
 * (docs/reviews/2026-11-content-audit.md) and the December critic panel. Each one fails on the
 * wording it replaced, so a fixed label or claim can't quietly come back.
 */
const ROOT = path.resolve(__dirname, '..');
const DIRS = ['content/course', 'content/questions', 'content/study', 'content/about', 'content/practices', 'content/follow', 'content/leaders'];
const files = DIRS.flatMap((dir) =>
  readdirSync(path.join(ROOT, dir))
    .filter((f) => f.endsWith('.md'))
    .map((f) => ({ name: `${dir}/${f}`, text: readFileSync(path.join(ROOT, dir, f), 'utf8') })),
);
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8');
/** Line breaks inside a paragraph are just spaces once rendered. */
const flat = (s: string) => s.replace(/\s*\n\s*/g, ' ');

/** Every italic label, `*[key: note]*`, with its position. */
const LABEL = /\*\[(consensus|strong majority|debated|my read|our read|rejected)\b:?([^\]]*)\]\*/gi;
const labels = (text: string) =>
  [...text.matchAll(LABEL)].map((m) => ({ key: m[1].toLowerCase(), note: m[2].trim(), at: m.index!, end: m.index! + m[0].length }));

describe('Genesis 1 is not called a poem', () => {
  // The November audit: Genesis 1 is a tightly built, rhythmic text, not Hebrew poetry. Narrow on
  // purpose: John 1's "poetic prologue" and the lessons on Hebrew poetry use the word rightly.
  it('in any course, question, study, About or practice page, in any language', () => {
    for (const f of files) {
      expect(flat(f.text), f.name).not.toMatch(/Genesis 1[^\n]{0,40}poem/i);
      expect(flat(f.text), f.name).not.toMatch(/G[eé]nesis 1[^\n]{0,40}(poem|po[eé]tic)/i);
    }
  });
});

describe('known textual variants', () => {
  // Passages missing from some or all of the earliest manuscripts. Wherever content cites one, a
  // caveat must sit nearby, and the claim it supports can't be labelled consensus.
  const VARIANTS: [string, RegExp][] = [
    ['Luke 23:34', /(Luke|Lucas) 23:34|Father, forgive them|Padre, perdónalos/g],
    ['Mark 16:9-20', /(Mark|Marcos) 16:9|\b16:9[–-]20\b/g],
    ['John 7:53-8:11', /(John|Juan) 7:53|\b7:53[–-]8:11\b/g],
    ['1 John 5:7', /1 (John|Juan) 5:7/g],
    ['Luke 22:43-44', /(Luke|Lucas) 22:4[34]/g],
  ];
  const CAVEAT = /manuscript|manuscrito|cop(y|ies|ias)|disputed|en disputa|added|añad|missing|falta|lack|footnote|nota al pie|marked|mark them|señal|later|\blate\b|tard/i;

  it('carry a caveat within a few lines and are never labelled consensus', () => {
    let seen = 0;
    for (const f of files) {
      // Frontmatter `source:`/`passage:` and the book lists under Sources only name the passage.
      const text = f.text
        .replace(/^---[\s\S]*?\n---\n/, (fm) => fm.replace(/^(source|passage):.*$/gm, ''))
        .split(/\*\*(Sources|Fuentes|Fontes)\.\*\*/)[0];
      for (const [name, re] of VARIANTS) {
        for (const m of text.matchAll(re)) {
          seen++;
          const where = `${f.name}: ${name} at "${flat(text.slice(m.index!, m.index! + 60))}"`;
          const window = text.slice(Math.max(0, m.index! - 250), m.index! + m[0].length + 250);
          expect(window, where).toMatch(CAVEAT);
          // The label that closes the citing sentence (no sentence break in between) is the one
          // that rates it.
          const next = labels(text).find((l) => l.at > m.index!);
          if (!next) continue;
          const gap = text.slice(m.index! + m[0].length, next.at);
          if (/[.!?]["”')]*\s+[A-Z¿¡"“*]/.test(gap)) continue;
          expect(next.key, where).not.toBe('consensus');
        }
      }
    }
    expect(seen).toBeGreaterThan(5);
  });
});

describe('label notes', () => {
  it('never use the insider shorthand "a leading view" or "near consensus"', () => {
    for (const f of files) {
      for (const l of labels(f.text)) {
        expect(flat(l.note), f.name).not.toMatch(/leading view|near consensus|postura destacada|casi consenso|visão principal/i);
      }
    }
  });
  it('carry one standing each: a note never names a second label', () => {
    for (const f of files) {
      for (const l of labels(f.text)) {
        const note = flat(l.note);
        const others = {
          consensus: /\bdebat|\brejected\b|en debate|rechaz/i,
          'strong majority': /\bdebat|\bconsensus\b|\brejected\b|en debate|consenso|rechaz/i,
          debated: /\bconsensus\b|strong majority|\brejected\b|consenso|rechaz/i,
          rejected: /\bdebat|\bconsensus\b|en debate|consenso/i,
          'my read': /\bdebat|\bconsensus\b|mainstream|en debate|consenso/i,
          'our read': /\bdebat|\bconsensus\b|mainstream|en debate|consenso/i,
        }[l.key]!;
        expect(note, `${f.name}: [${l.key}: ${note}]`).not.toMatch(others);
      }
    }
  });
});

describe('the course', () => {
  const en = getSessions('en');
  const es = getSessions('es');
  const s = (n: number, lang: 'en' | 'es' = 'en') => (lang === 'en' ? en : es).find((x) => x.n === n)!;
  const body = (n: number, lang: 'en' | 'es' = 'en') => flat(s(n, lang).participant + '\n' + s(n, lang).facilitator);

  it('never says "three confidence labels" or mentions the vault', () => {
    for (const x of [...en, ...es]) {
      const text = flat(x.participant + '\n' + x.facilitator);
      expect(text, `session ${x.n}`).not.toMatch(/three confidence labels|tres etiquetas|\bvault\b|\bbóveda\b/i);
    }
  });
  it('session 1 counts the manuscript differences honestly', () => {
    expect(body(1)).toMatch(/hundreds of thousands/);
    expect(body(1)).not.toMatch(/(differ|disagree) in thousands|thousands of (small ways|places)/);
    expect(body(1, 'es')).toMatch(/cientos de miles/);
    expect(body(1, 'es')).not.toMatch(/miles de (detalles|lugares)/);
  });
  it('session 1 rates "no doctrine depends on a disputed verse" as strong majority, not consensus', () => {
    for (const lang of ['en', 'es'] as const) {
      const text = body(1, lang);
      const i = text.search(lang === 'en' ? /No core Christian belief/ : /Ninguna creencia central/);
      expect(i, lang).toBeGreaterThan(-1);
      expect(labels(text).filter((l) => l.at > i)[0].key, lang).toBe('strong majority');
      expect(text, lang).not.toMatch(/No (teaching of the church rests|doctrine hangs)|Ninguna (enseñanza de la iglesia|doctrina) depende/);
    }
  });
  it('session 10 marks Mark 10:45 as debated and lists Stott', () => {
    expect(s(10).participant).toMatch(/ransom line himself is debated\. \*\[debated/);
    expect(s(10, 'es').participant).toMatch(/frase del rescate está en debate\. \*\[debated/);
    for (const lang of ['en', 'es'] as const) {
      expect(s(10, lang).facilitator, lang).toMatch(/John R\. W\. Stott, \*The Cross of Christ\* \(InterVarsity Press, 1986\)/);
    }
  });
});

describe('hard question labels', () => {
  for (const lang of ['en', 'es'] as const) {
    const qs = getQuestions(lang);
    const q = (slug: string) => qs.find((x) => x.slug === slug)!;
    it(`${lang}: early Christology on Philippians 2 and 1 Corinthians 8 is strong majority, not consensus`, () => {
      const s = q('did-jesus-claim-to-be-god').standing.find((x) => /(Philippians|Filipenses) 2/.test(x.claim))!;
      expect(s.label).toBe('strong majority');
      expect(s.claim).not.toMatch(/already place Jesus within|ya sitúan a Jesús dentro/);
      expect(s.claim).toMatch(/disagree|no coinciden/);
    });
    it(`${lang}: "Jesus' sharpest warnings" is our read, and aionios carries a label`, () => {
      const hell = q('hell');
      expect(hell.standing.find((x) => /sharpest warnings|advertencias más duras/.test(x.claim))!.label).toBe('our read');
      const after = flat(hell.body).split('*aionios*')[1];
      expect(after.slice(0, after.search(/None of this|Nada de esto/))).toMatch(/\*\[strong majority\]\*/);
    });
  }
});

describe('the honest status page', () => {
  const WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const TENS = ['', '', 'Twenty', 'Thirty'];
  const word = (n: number) => (n < 20 ? null : TENS[Math.floor(n / 10)] + (n % 10 ? `-${WORDS[n % 10].toLowerCase()}` : ''));
  it('counts the Hard Questions that exist', () => {
    const n = getQuestions('en').length;
    expect(read('content/about/status.md')).toContain(`**Hard Questions.** ${word(n)} answers`);
    if (n === 25) expect(read('content/about/status.es.md')).toContain('Veinticinco respuestas');
  });
  it('logs the November audit and the December fixes', () => {
    for (const f of ['content/about/status.md', 'content/about/status.es.md']) {
      const text = read(f);
      expect(text, f).toMatch(/27 (November|de noviembre de) 2026/);
      expect(text, f).toMatch(/10 (December|de diciembre de) 2026.*\n[^\n]*23:34/);
    }
  });
});
