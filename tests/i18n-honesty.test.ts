import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getPractices, PRACTICE_HEADINGS } from '@/lib/practices';
import { getSession, getSessions } from '@/lib/content';
import { getLessons, studyModules } from '@/lib/study';
import { courseModules } from '@/lib/course-outline';
import { HTML_LANG, passageNote, studyCoverage, t } from '@/lib/i18n';

/**
 * The i18n honesty pass (critic panel PR 8): what a Spanish or Portuguese reader is told about
 * the language in front of them has to be true.
 */
const ROOT = path.resolve(__dirname, '..');
const CONTENT = path.join(ROOT, 'content');
const read = (p: string) => readFileSync(p, 'utf8');
const h2s = (md: string) => [...md.matchAll(/^## (.+?)\s*$/gm)].map((m) => m[1]);
// Section and brand names stay English in every language (i18n.ts).
const BRANDS = new Set(['Reflections', 'Roots', 'Provenance', 'Wonder', 'Colophon', 'Encounter']);

function translatedFiles(): { file: string; en: string; lang: 'es' | 'pt' }[] {
  const out: { file: string; en: string; lang: 'es' | 'pt' }[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, f.name);
      if (f.isDirectory()) walk(p);
      const m = f.name.match(/^(.*)\.(es|pt)\.md$/);
      if (m && existsSync(path.join(dir, `${m[1]}.md`))) out.push({ file: p, en: path.join(dir, `${m[1]}.md`), lang: m[2] as 'es' | 'pt' });
    }
  };
  walk(CONTENT);
  return out;
}

describe('headings in Spanish and Portuguese', () => {
  it('no .es/.pt h2 equals its English source, as the reader sees it', () => {
    const shown = new Map<string, string>();
    for (const lang of ['es', 'pt'] as const) for (const p of getPractices(lang)) shown.set(path.join(CONTENT, 'practices', `${p.slug}.${lang}.md`), p.body);
    const files = translatedFiles();
    expect(files.length).toBeGreaterThan(40);
    for (const { file, en } of files) {
      const english = new Set(h2s(read(en)));
      const body = shown.get(file) ?? read(file);
      for (const h of h2s(body)) if (!BRANDS.has(h)) expect(english.has(h), `${path.relative(ROOT, file)}: "## ${h}"`).toBe(false);
    }
  });

  it('shows every practice heading in the reader’s language', () => {
    for (const lang of ['es', 'pt'] as const) {
      for (const p of getPractices(lang)) {
        expect(p.translated, `${lang} ${p.slug}`).toBe(true);
        for (const h of Object.values(PRACTICE_HEADINGS)) expect(p.body, `${lang} ${p.slug}`).toContain(`## ${h[lang]}`);
      }
    }
  });

  it('labels related Reflections in the reader’s language', () => {
    for (const { file, lang } of translatedFiles()) {
      expect(read(file), path.relative(ROOT, file)).not.toMatch(/label: "Reflection:/);
      if (/label: "Reflex/.test(read(file))) expect(read(file)).toMatch(lang === 'es' ? /label: "Reflexión:/ : /label: "Reflexão:/);
    }
  });
});

describe('the course passage note', () => {
  it('never tells a Portuguese reader the guide quotes the passage in Portuguese when it does not', () => {
    for (const s of getSessions('pt')) {
      const note = passageNote('pt', s.translated) ?? '';
      if (!s.translated) expect(note, `session ${s.n}`).not.toMatch(/guia/i);
    }
    expect(getSession(1, 'pt')?.translated).toBe(false);
    expect(passageNote('pt', false)).toBe('Texto em inglês (World English Bible, domínio público).');
  });

  it('says the Spanish quotes are working translations, and adds nothing in English', () => {
    expect(getSession(1, 'es')?.translated).toBe(true);
    expect(passageNote('es', true)).toMatch(/traducción de trabajo/);
    expect(passageNote('en', true)).toBeUndefined();
  });

  it('keeps the passage note gated on the session being translated', () => {
    const page = read(path.join(ROOT, 'src/app/[lang]/course/[n]/page.tsx'));
    expect(page).toContain('passageNote(lang, s.translated)');
    // The page chrome is in the page language; only the guide's text carries its own lang.
    expect(page).not.toMatch(/<article[^>]*lang=\{textLang\}/);
    // The guide is cut into runs around its blocks (lib/lesson-blocks); each run carries the lang.
    expect(page).toMatch(/className=\{`prose lesson-prose[^`]*`\} lang=\{textLang\}/);
    expect(read(path.join(ROOT, 'src/components/behind-this.tsx'))).toContain('passageNote(lang, translated)');
  });
});

describe('which lessons are still English', () => {
  it('counts the translated study lessons instead of saying nothing is translated', () => {
    const es = getLessons('es');
    const k = es.filter((l) => l.translated).length;
    expect(k).toBeGreaterThan(0);
    expect(studyCoverage(k, es.length, 'es')).toContain(`${k} de ${es.length} lecciones`);
    expect(studyCoverage(k, es.length, 'pt')).toContain(`${k} de ${es.length} lições`);
    expect(studyCoverage(k, es.length, 'en')).toBe('');
  });

  it('puts an EN chip on exactly the untranslated rows of the outline', () => {
    for (const lang of ['es', 'pt'] as const) {
      const rows = studyModules(lang, new Set()).flatMap((m) => m.lessons);
      const lessons = getLessons(lang);
      for (const r of rows) expect(!!r.chip, `${lang} lesson ${r.n}`).toBe(!lessons.find((l) => l.n === r.n)!.translated);
      const sessions = courseModules(lang, new Set()).flatMap((m) => m.lessons);
      for (const r of sessions) expect(!!r.chip, `${lang} session ${r.n}`).toBe(!getSession(r.n, lang)!.translated);
    }
    expect(studyModules('en', new Set()).flatMap((m) => m.lessons).some((l) => l.chip)).toBe(false);
  });
});

describe('wording', () => {
  it('fixes the calques and tags the page language precisely', () => {
    expect(t('desk', 'es')).toBe('Panel del facilitador');
    expect(t('desk', 'pt')).toBe('Painel do facilitador');
    expect(t('standing', 'es')).toBe('Qué tan sólida es la evidencia');
    expect(t('yours', 'es')).toBe('Tu espacio');
    expect(t('inEnglish', 'es')).toBe('En inglés');
    expect(t('inEnglish', 'pt')).toBe('Em inglês');
    expect(HTML_LANG).toEqual({ en: 'en', es: 'es-MX', pt: 'pt-BR' });
    expect(read(path.join(ROOT, 'src/components/lang-switch.tsx'))).toMatch(/PARTIAL_LANGS/);
  });

  it('translates the hell sentence correctly and addresses readers without a default masculine', () => {
    const hell = read(path.join(CONTENT, 'questions/hell.es.md'));
    expect(hell).toContain('el cristianismo los perdió');
    expect(hell).not.toMatch(/de niño te dijeron/);
    expect(read(path.join(CONTENT, 'questions/women.es.md'))).not.toMatch(/por ti mismo/);
    expect(read(path.join(ROOT, 'src/components/home/member-home.tsx'))).not.toMatch(/'Bienvenido, \{name\}/);
  });
});

describe('Bible quotations in Spanish and Portuguese (decision P5)', () => {
  // Wording that matched the NVI (© Biblica) and carried no credit.
  const NVI = [
    'solo tengo amistad con las tinieblas',
    'Canto salmos al Señor',
    'he de sufrir cada día en mi corazón',
    'as trevas são a minha única companhia',
    'festejarão o meu fracasso',
    'debe mantenerse ecuánime',
    'todos ustedes son uno solo en Cristo Jesús',
    'de quien todo procede',
  ];

  it('no longer carries the unattributed NVI wording', () => {
    for (const { file } of translatedFiles()) for (const s of NVI) expect(read(file), `${path.relative(ROOT, file)}: ${s}`).not.toContain(s);
  });

  it('labels every quoted passage with a reference as a working translation', () => {
    let checked = 0;
    for (const { file, lang } of translatedFiles()) {
      const blocks = read(file).match(/(?:^ *>.*\n?)+/gm) ?? [];
      checked += blocks.length;
      for (const b of blocks) {
        if (!/\((?:[1-3]? ?[A-ZÁÉÍÓÚ][\p{L}]+ )?\d+:\d+/u.test(b)) continue;
        expect(b, path.relative(ROOT, file)).toMatch(lang === 'es' ? /traducci[oó]n(es)? de trabajo|traducci[oó]n(es)? cercana/i : /tradução de trabalho/i);
      }
    }
    expect(checked).toBeGreaterThan(20);
  });
});
