import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import matter from 'gray-matter';
import { bibEntry, citeLine, editionLabel, formatCitation, getBibliography, titlesOf, type BibEntry } from '@/lib/bibliography';
import { getLibrary, getQuestions } from '@/lib/content';
import { getPractices } from '@/lib/practices';
import { getFamilies } from '@/lib/word-families';
import { LANGS } from '@/lib/i18n';

/**
 * One bibliography (content/bibliography.json), F8 and F241. The structured lists refer to works by
 * key; the prose lists (course "Sources.", lesson "To go further", Library apparatus) may only
 * italicize titles registered there. And nothing sits in the bibliography that no page cites, so it
 * can't become a place to invent a source.
 */
const ROOT = path.resolve(__dirname, '..');
const bib = getBibliography();
const md = (dir: string) => readdirSync(path.join(ROOT, 'content', dir)).filter((f) => f.endsWith('.md')).map((f) => path.join(ROOT, 'content', dir, f));
const structuredFiles = [...md('questions'), ...md('practices'), ...md('words')];
const norm = (s: string) => s.normalize('NFC').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();

/** Every structured reading/sources item across EN, ES and PT files. */
const structured = structuredFiles.flatMap((file) => {
  const data = matter(readFileSync(file, 'utf8')).data as Record<string, unknown>;
  return (['reading', 'sources'] as const).flatMap((k) => ((data[k] ?? []) as unknown[]).map((item) => ({ file: path.relative(ROOT, file), item })));
});

/** The prose source lists, as text: course "Sources." lists, lesson "To go further" paragraphs, Library apparatus. */
function proseSources(): { where: string; text: string }[] {
  const out: { where: string; text: string }[] = [];
  for (const file of md('course')) {
    const body = matter(readFileSync(file, 'utf8')).content;
    const m = body.match(/\*\*(?:Sources|Fuentes|Fontes)\.\*\*\n((?:- .*\n?)+)/);
    if (m) out.push({ where: path.relative(ROOT, file), text: m[1] });
  }
  for (const file of md('study')) {
    const body = matter(readFileSync(file, 'utf8')).content;
    for (const para of body.split(/\n\s*\n/)) if (/to go further|para ir m[áa]s (?:lejos|longe)|para profundizar/i.test(para)) out.push({ where: path.relative(ROOT, file), text: para });
  }
  for (const [section, s] of Object.entries(getLibrary())) {
    for (const a of s.articles) {
      const htmls = typeof a.html === 'string' ? [a.html] : Object.values(a.html ?? {});
      for (const h of htmls) {
        for (const m of String(h).matchAll(/<p class="sources">([\s\S]*?)<\/p>/g)) {
          const text = m[1].replace(/<k>[\s\S]*?<\/k>/g, '').replace(/<i>([\s\S]*?)<\/i>/g, '*$1*').replace(/<[^>]+>/g, '');
          out.push({ where: `library ${section}/${a.slug}`, text: decode(text) });
        }
      }
    }
  }
  return out;
}
const ENTITIES: Record<string, string> = { amp: '&', middot: ';', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', eacute: 'é', aacute: 'á', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü', nbsp: ' ', quot: '"', apos: "'" };
function decode(s: string): string {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) =>
    e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENTITIES[e] ?? m),
  );
}
const prose = proseSources();
/** Italics in source lists that aren't titles: a Greek word looked up in a dictionary. */
const NOT_TITLES = new Set(['praus']);

describe('the bibliography file', () => {
  it('has unique, readable keys and the fields a citation needs', () => {
    const keys = bib.map((e) => e.id);
    expect(new Set(keys).size, 'duplicate keys').toBe(keys.length);
    for (const e of bib) {
      expect(e.id, e.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(e.title.trim(), e.id).not.toBe('');
      if (e.year) expect(e.year, e.id).toMatch(/^(c\. )?\d{4}(–\d{2,4})?$/);
      if (e.edition) expect(e.edition, e.id).toMatch(/^(\d+|rev)$/);
      if (e.type === 'article' && e.volume) expect(e.journal, e.id).toBeTruthy();
    }
  });

  it('lists each work once', () => {
    const id = (e: BibEntry) => norm([e.author ?? '', e.title, e.volume ?? '', e.edition ?? '', e.journal ?? ''].join('|'));
    const seen = new Map<string, string>();
    for (const e of bib) {
      expect(seen.get(id(e)), `${e.id} duplicates ${seen.get(id(e))}`).toBeUndefined();
      seen.set(id(e), e.id);
    }
  });

  it('follows the house rules: no em dashes', () => {
    expect(readFileSync(path.join(ROOT, 'content/bibliography.json'), 'utf8')).not.toContain('—');
  });

  it('holds only works some page actually cites', () => {
    const refs = new Set(structured.map(({ item }) => (typeof item === 'object' && item ? (item as { ref: string }).ref : '')));
    const allProse = norm(prose.map((p) => p.text).join('\n'));
    const orphans = bib.filter((e) => !refs.has(e.id) && !titlesOf(e).some((t) => allProse.includes(norm(t))));
    expect(orphans.map((e) => e.id)).toEqual([]);
  });
});

describe('pages cite by key', () => {
  it('every structured reading or sources item is a known key, or a plain credit with no book title in it', () => {
    expect(structured.length).toBeGreaterThan(150);
    for (const { file, item } of structured) {
      if (typeof item === 'string') {
        expect(item, `${file}: a cited work must use a bibliography key, not free text`).not.toMatch(/\*[^*]+\*/);
        continue;
      }
      const ref = (item as { ref?: string }).ref;
      expect(ref && bibEntry(ref), `${file}: unknown bibliography key "${ref}"`).toBeTruthy();
    }
  });

  it('cites a work at most once per list', () => {
    const byFile = new Map<string, string[]>();
    for (const { file, item } of structured) if (typeof item === 'object' && item) byFile.set(file, [...(byFile.get(file) ?? []), (item as { ref: string }).ref]);
    for (const [file, refs] of byFile) expect(new Set(refs).size, file).toBe(refs.length);
  });

  it('fails loudly on an unknown key', () => {
    expect(() => citeLine({ ref: 'nobody-2099-invented' }, 'en')).toThrow(/Unknown bibliography key/);
  });

  it('renders the lists the loaders hand to pages, in every language', () => {
    for (const lang of LANGS) {
      for (const q of getQuestions(lang)) for (const r of q.reading) expect(r, q.slug).toMatch(/\*[^*]+\*|\(|\d{4}/);
      for (const p of getPractices(lang)) for (const s of p.sources) expect(s, p.slug).toMatch(/\d{4}/);
      for (const f of getFamilies(lang)) expect(f.sources.length, f.slug).toBeGreaterThan(0);
    }
  });

  it('every title a prose source list italicizes is in the bibliography', () => {
    const known = new Set(bib.flatMap(titlesOf).map(norm));
    const missing: string[] = [];
    for (const { where, text } of prose) {
      for (const m of text.replace(/\s+/g, " ").matchAll(/\*([^*]+)\*/g)) {
        const t = m[1].trim();
        if (!known.has(norm(t)) && !NOT_TITLES.has(t)) missing.push(`${where}: *${t}*`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe('citation format', () => {
  const e = (key: string) => bibEntry(key)!;
  it('builds the line from the entry, with the note in the page language', () => {
    expect(citeLine({ ref: 'ehrman-2012-did-jesus-exist', note: 'Written by an agnostic historian.' }, 'en')).toBe(
      'Bart D. Ehrman, *Did Jesus Exist? The Historical Argument for Jesus of Nazareth* (HarperOne, 2012). Written by an agnostic historian.',
    );
    expect(citeLine({ ref: 'dunn-1998-paul', note: 'sobre la carne y el Espíritu en Pablo.' }, 'es')).toBe(
      'James D. G. Dunn, *The Theology of Paul the Apostle* (Eerdmans, 1998), sobre la carne y el Espíritu en Pablo.',
    );
    expect(citeLine({ ref: 'hick-1980-many-names' }, 'en')).toBe('John Hick, *God Has Many Names* (1980).');
  });
  it('localizes editions, "and", and translated titles', () => {
    expect(editionLabel('2', 'en')).toBe('2nd ed.');
    expect(editionLabel('3', 'es')).toBe('3.ª ed.');
    expect(editionLabel('rev', 'pt')).toBe('ed. rev.');
    expect(formatCitation(e('mcknight-2020-tov'), 'es')).toBe('Scot McKnight y Laura Barringer, *A Church Called Tov* (Tyndale, 2020)');
    expect(formatCitation(e('bird-2014-how-god-became-jesus'), 'pt')).toBe('Michael F. Bird e outros, *How God Became Jesus* (Zondervan, 2014)');
    expect(formatCitation(e('lewis-1961-grief'), 'es')).toBe('C. S. Lewis, *Una pena en observación* (A Grief Observed, Faber and Faber, 1961)');
    expect(formatCitation(e('teresa-2007-come-be-my-light'), 'en')).toBe('Mother Teresa, *Come Be My Light*, ed. Brian Kolodiejchuk (Doubleday, 2007)');
    expect(formatCitation(e('benson-2006-step'), 'en')).toBe('Herbert Benson and others, "Study of the Therapeutic Effects of Intercessory Prayer (STEP)," *American Heart Journal* 151, no. 4 (2006)');
  });
});
