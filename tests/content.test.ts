import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import matter from 'gray-matter';
import { getAboutMd, getAboutPages, getLibrary, getQuestions, getSessions, renderMarkdown, tagLegacyBadges, withBadges } from '@/lib/content';
import { CONFIDENCE } from '@/lib/i18n';
import { pathwayHref } from '@/lib/routes';

/**
 * The editorial rules from Marginalia, now machine-checked for everything Encounter publishes.
 * See docs/EDITORIAL.md. A failure here means the content broke a rule, not that the test is wrong.
 */
const ROOT = path.resolve(__dirname, '..');
const questionFiles = readdirSync(path.join(ROOT, 'content/questions')).filter((f) => f.endsWith('.md'));
const questions = getQuestions('en');
const sessions = getSessions();
const lib = getLibrary();

// Every internal path the app serves, for link checking.
const routes = new Set<string>([
  '/', '/questions', '/course', '/library', '/talk', '/privacy', '/safeguarding', '/about', '/account', '/signin', '/signup', '/search',
  ...questions.map((q) => `/questions/${q.slug}`),
  ...sessions.map((s) => `/course/${s.n}`),
  ...lib.encounter.articles.map((a) => pathwayHref(a.slug)),
  '/facilitate', '/facilitate/gospel-plainly', '/facilitate/group-kit', '/practices/lament', '/practices/read-mark', '/study', '/study/words',
  '/follow', '/follow/rhythm', '/follow/threshold',
  ...['reflections', 'roots', 'provenance', 'wonder'].flatMap((s) => [`/library/${s}`, ...lib[s].articles.map((a) => `/library/${s}/${a.slug}`)]),
  ...lib.colophon.articles.map((a) => `/about/${a.slug}`),
]);

describe('voice', () => {
  it('uses no em dashes in anything written for the platform', () => {
    for (const f of questionFiles) {
      expect(readFileSync(path.join(ROOT, 'content/questions', f), 'utf8'), f).not.toMatch(/—/);
    }
  });
  it('keeps the About pages free of em dashes', () => {
    for (const f of readdirSync(path.join(ROOT, 'content/about'))) {
      expect(readFileSync(path.join(ROOT, 'content/about', f), 'utf8'), f).not.toMatch(/\u2014/);
    }
  });
  it('no longer calls the site Marginalia on its About pages, except to explain the name', () => {
    const what = readFileSync(path.join(ROOT, 'content/about/what.md'), 'utf8');
    for (const f of ['method.md']) {
      expect(readFileSync(path.join(ROOT, 'content/about', f), 'utf8'), f).not.toMatch(/Marginalia is|Marginalia's/);
    }
    expect(what).toMatch(/started as \*\*Marginalia\*\*/);
  });
  it('keeps the course free of em dashes', () => {
    for (const f of readdirSync(path.join(ROOT, 'content/course')).filter((x) => x.endsWith('.md'))) {
      // `source:` names the vault file verbatim and is never shown.
      const text = readFileSync(path.join(ROOT, 'content/course', f), 'utf8').replace(/^source: .*$/m, '');
      expect(text, f).not.toMatch(/\u2014/);
    }
  });
  it('keeps the imported library free of em dashes too', () => {
    for (const s of Object.values(lib)) for (const a of s.articles) expect(a.html, a.id).not.toMatch(/—|&mdash;/);
  });
});

describe('confidence labels', () => {
  const allowed = new Set(Object.keys(CONFIDENCE));
  it('uses only the five labels in question frontmatter', () => {
    for (const q of questions) for (const s of q.standing) expect(allowed.has(s.label), `${q.slug}: ${s.label}`).toBe(true);
  });
  // A label is an italic bracket (`*[consensus]*`, `*[debated: two views]*`) in Markdown, or a
  // bracketed lowercase token (`claim [strong majority]`) in the imported Library. Each must open
  // with one of the five (or the vault's "my read"); "[one major view]" and friends fail here.
  const CANON = /^(consensus|strong majority|debated|my read|our read|rejected)\b/i;
  const mdDirs = ['content/course', 'content/study', 'content/questions', 'content/about', 'content/practices', 'content/follow'];
  it('uses only the five labels in course, study, question and About Markdown', () => {
    for (const dir of mdDirs) {
      for (const f of readdirSync(path.join(ROOT, dir)).filter((x) => x.endsWith('.md'))) {
        const text = readFileSync(path.join(ROOT, dir, f), 'utf8');
        for (const m of text.matchAll(/\*\[([^\]]*)\]\*(?!\()/g)) expect(m[1].trim(), `${dir}/${f}: [${m[1]}]`).toMatch(CANON);
        expect(text, `${dir}/${f}`).not.toMatch(/one\s+major\s+view|una\s+de\s+las\s+posturas\s+principales/);
      }
    }
  });
  it('uses only the five labels in the imported Library', () => {
    for (const [key, s] of Object.entries(lib)) {
      for (const a of s.articles) {
        for (const field of [a.html, a.text]) {
          for (const m of field.matchAll(/\[([a-z][a-z ]{2,40})\](?!\()/g)) expect(m[1], `${key}/${a.slug}: [${m[1]}]`).toMatch(CANON);
        }
      }
    }
  });
  it('writes "our read" as a label, never as plain italic text', () => {
    for (const f of readdirSync(path.join(ROOT, 'content/course')).filter((x) => x.endsWith('.md'))) {
      expect(readFileSync(path.join(ROOT, 'content/course', f), 'utf8'), f).not.toMatch(/\*(My read|Our read|Nuestra lectura):\*/);
    }
  });
  it('keeps every label keyword on the same line as its bracket, so it renders as a badge', () => {
    for (const f of readdirSync(path.join(ROOT, 'content/course')).filter((x) => x.endsWith('.md'))) {
      const text = readFileSync(path.join(ROOT, 'content/course', f), 'utf8');
      expect(text, f).not.toMatch(/\*\[\s*\n/);
      expect(text, f).not.toMatch(/\*\[(strong|my|our)\s*\n/);
    }
  });
  it('renders "my read" as Our read and leaves links alone', () => {
    expect(withBadges('*[my read]*')).toContain('>Our read<');
    expect(withBadges('[debated: two views]')).toContain('two views');
    expect(withBadges('[consensus](https://example.org)')).toBe('[consensus](https://example.org)');
  });
});

describe('hard questions', () => {
  it('each has a title, a short answer, standing claims and real further reading', () => {
    expect(questions.length).toBeGreaterThanOrEqual(10);
    for (const q of questions) {
      expect(q.title, q.slug).toMatch(/\?$/);
      expect(q.short.length, q.slug).toBeGreaterThan(80);
      expect(q.standing.length, q.slug).toBeGreaterThan(0);
      expect(q.reading.length, q.slug).toBeGreaterThan(0);
    }
  });
  it('ends every answer with an open door', () => {
    for (const q of questions) expect(q.body, q.slug).toMatch(/## Where this leaves you/);
  });
  it('has unique order numbers', () => {
    const orders = questions.map((q) => q.order);
    expect(new Set(orders).size).toBe(orders.length);
  });
  it('links only to pages that exist', () => {
    for (const f of questionFiles) {
      const { data, content } = matter(readFileSync(path.join(ROOT, 'content/questions', f), 'utf8'));
      const hrefs = [
        ...((data.related ?? []) as { href: string }[]).map((r) => r.href),
        ...[...content.matchAll(/\]\((\/[^)\s#]*)/g)].map((m) => m[1]),
      ];
      for (const h of hrefs) expect(routes.has(h), `${f} -> ${h}`).toBe(true);
    }
  });
  it('points sessions at sessions that exist', () => {
    for (const q of questions) for (const n of q.sessions) expect(sessions.some((s) => s.n === n), `${q.slug} -> ${n}`).toBe(true);
  });
});

/**
 * Inline labels in the Hard Question answers (critic panel 2026-12, F0 and F2). The frontmatter
 * `standing:` list labels the headline claims; the argument itself must label its claims too, at
 * the claim, so an inference never reads as settled as a consensus fact.
 *
 * The machine can't tell a factual claim from a sentence, so this uses a heuristic (also in
 * docs/EDITORIAL.md). For every question with `theme: history` or `theme: the-bible`:
 *   1. the body before "Where this leaves you" carries at least three inline labels, and
 *   2. every paragraph or list item there that leans on the field ("scholars", "historians",
 *      "specialists", "archaeology", "manuscripts") or dates something ("around 116", "in the
 *      50s", "within a few years" style phrases with a number) carries at least one label.
 *      A one-line lead-in that ends in a colon introduces the list under it and is exempt.
 * The Spanish (and any Portuguese) twin of every question must render the same number of badges.
 */
describe('inline confidence labels in hard question answers', () => {
  const INLINE = /\*?\[(consensus|strong majority|debated|our read|rejected)\b[^\]]*\]\*?(?!\()/gi;
  const CLAIM = /\b(scholars?|historians?|specialists?|archaeolog\w*|manuscripts?)\b|\b(around|about|within|by) (the year )?\d{2,4}\b|\bin the \d0s\b/i;
  const historyish = questions.filter((q) => q.theme === 'history' || q.theme === 'the-bible');
  const argument = (body: string) => body.split(/^## Where this leaves you/m)[0];
  const blocks = (md: string) =>
    md
      .split(/\n\s*\n/)
      .flatMap((p) => (p.trimStart().startsWith('- ') ? p.split(/\n(?=- )/) : [p]))
      .map((p) => p.trim())
      .filter((p) => p && !p.startsWith('#'));

  it('covers the history and Bible questions the panel named', () => {
    const slugs = historyish.map((q) => q.slug);
    for (const s of ['did-jesus-exist', 'gospels-written-later', 'resurrection', 'did-jesus-claim-to-be-god', 'bible-changed', 'contradictions']) {
      expect(slugs, s).toContain(s);
    }
  });
  it('labels at least three claims inline in every history and Bible answer', () => {
    for (const q of historyish) expect((argument(q.body).match(INLINE) ?? []).length, q.slug).toBeGreaterThanOrEqual(3);
  });
  it('labels every paragraph that leans on scholars, archaeology, manuscripts or a date', () => {
    for (const q of historyish) {
      for (const b of blocks(argument(q.body))) {
        if (!CLAIM.test(b) || /:\s*$/.test(b)) continue;
        expect(b.match(INLINE), `${q.slug}: "${b.slice(0, 90)}..."`).not.toBeNull();
      }
    }
  });
  it('uses only the five labels inline, never a bare bracket that looks like one', () => {
    for (const q of historyish) {
      for (const m of argument(q.body).matchAll(/\*\[([^\]]*)\]\*/g)) expect(m[1], q.slug).toMatch(/^(consensus|strong majority|debated|our read|rejected)\b/);
    }
  });
  for (const lang of ['es', 'pt'] as const) {
    it(`${lang}: keeps the same inline labels as the English answer`, () => {
      for (const q of getQuestions(lang).filter((x) => x.translated)) {
        const en = questions.find((x) => x.slug === q.slug)!;
        expect((q.body.match(INLINE) ?? []).length, `${lang}/${q.slug}`).toBe((en.body.match(INLINE) ?? []).length);
      }
    });
  }
});

describe('translations of hard questions', () => {
  for (const lang of ['es', 'pt'] as const) {
    const localized = getQuestions(lang).filter((q) => q.translated);
    it(`${lang}: keeps the English order, labels and an open-door ending`, () => {
      for (const q of localized) {
        const en = questions.find((x) => x.slug === q.slug)!;
        expect(en, q.slug).toBeTruthy();
        expect(q.order, q.slug).toBe(en.order);
        expect(q.theme, q.slug).toBe(en.theme);
        expect(q.standing.map((s) => s.label), q.slug).toEqual(en.standing.map((s) => s.label));
        expect(q.body.match(/^## /gm)?.length, `${q.slug}: same number of sections`).toBe(en.body.match(/^## /gm)?.length);
        expect(q.body, q.slug).toMatch(lang === 'es' ? /## Dónde te deja esto/ : /## Onde isso deixa você/);
      }
    });
  }
  it('has Spanish for every question', () => {
    expect(getQuestions('es').filter((q) => q.translated).length).toBe(questions.length);
  });
});

describe('course', () => {
  it('has all thirteen sessions in four units', () => {
    expect(sessions.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(new Set(sessions.map((s) => s.unit))).toEqual(new Set(['A', 'B', 'C', 'D']));
  });
  it('gives every written session a facilitator guide', () => {
    for (const s of sessions.filter((x) => x.status !== 'outline')) expect(s.facilitator.length, `session ${s.n}`).toBeGreaterThan(500);
  });
  it('renders every session without leftover wiki links', () => {
    for (const s of sessions) expect(renderMarkdown(s.participant + s.facilitator)).not.toMatch(/\[\[/);
  });
});

describe('translations of the course', () => {
  const es = getSessions('es');
  // Counts the confidence badges a text will render, so a translation can't drop or invent one.
  const badges = (md: string) => (withBadges(md, 'es').match(/class="conf"/g) ?? []).length;

  it('has Spanish for every session', () => {
    expect(es.filter((s) => s.translated).map((s) => s.n)).toEqual(sessions.map((s) => s.n));
  });
  it('keeps each session\'s number, unit, status and invitation', () => {
    for (const s of es) {
      const en = sessions.find((x) => x.n === s.n)!;
      expect([s.unit, s.status, Boolean(s.invitation)], `session ${s.n}`).toEqual([en.unit, en.status, Boolean(en.invitation)]);
    }
  });
  it('translates both the participant and the facilitator guide, with the same confidence labels', () => {
    for (const s of es) {
      const en = sessions.find((x) => x.n === s.n)!;
      expect(s.facilitator.length, `session ${s.n}`).toBeGreaterThan(500);
      expect(badges(s.participant), `session ${s.n} participant`).toBe(badges(en.participant));
      expect(badges(s.facilitator), `session ${s.n} facilitator`).toBe(badges(en.facilitator));
    }
  });
  it('falls back to English, marked as untranslated, for a language without a translation', () => {
    expect(getSessions('pt').every((s) => !s.translated)).toBe(true);
    expect(getSessions('pt')[0].title).toBe(sessions[0].title);
  });
});

describe('translations of the About pages', () => {
  it('has Spanish for every rewritten About page, with the same sections', () => {
    for (const page of getAboutPages().filter((p) => p.md)) {
      const en = getAboutMd(page.slug, 'en')!;
      const es = getAboutMd(page.slug, 'es');
      expect(es?.lang, page.slug).toBe('es');
      expect(es!.md.body.match(/^## /gm)?.length, page.slug).toBe(en.md.body.match(/^## /gm)?.length);
      expect(page.title.es, page.slug).toBeTruthy();
    }
  });
});

describe('library import', () => {
  it('carries the 44 Marginalia articles still served', () => {
    expect(Object.values(lib).reduce((n, s) => n + s.articles.length, 0)).toBe(44);
  });
  it('rewrote every old hash link to a real route', () => {
    for (const s of Object.values(lib)) {
      for (const a of s.articles) {
        expect(a.html, a.id).not.toMatch(/href="#[a-z]+\//);
        for (const m of a.html.matchAll(/href="(\/[^"#]*)"/g)) expect(routes.has(m[1].split('?')[0]), `${a.id} -> ${m[1]}`).toBe(true);
      }
    }
  });
  it('keeps the translations Marginalia had', () => {
    const recorded: Record<string, string[]> = JSON.parse(readFileSync(path.join(ROOT, 'legacy/translations.json'), 'utf8'));
    for (const s of Object.values(lib)) {
      for (const a of s.articles) {
        for (const l of recorded[a.id] ?? ['en']) if (l !== 'en') expect(a.html, `${a.id} lost ${l}`).toContain(`class="l-${l}"`);
      }
    }
  });
});

describe('confidence badge markup', () => {
  it('tags each badge with its key so the interface can color it, keeping class="conf"', () => {
    expect(withBadges('[consensus] x')).toContain('<span class="conf" data-conf="consensus"><span class="sr-only">Confidence: </span>Consensus<span class="sr-only">. </span></span>');
    expect(withBadges('[my read]', 'es')).toContain('</span>Nuestra lectura<');
    expect(withBadges('[strong majority: most agree]')).toContain('data-conf="strong majority"');
  });
});

describe('confidence labels for screen readers (F177)', () => {
  it('says "Confidence:" before every Markdown badge, in the reader’s language, and ends it with a full stop', () => {
    expect(withBadges('[debated] x', 'en')).toContain('<span class="sr-only">Confidence: </span>Debated<span class="sr-only">. </span>');
    expect(withBadges('[debated] x', 'es')).toContain('<span class="sr-only">Confianza: </span>En debate<span class="sr-only">. </span>');
    expect(withBadges('[debated] x', 'pt')).toContain('<span class="sr-only">Confiança: </span>Em debate<span class="sr-only">. </span>');
  });
  it('prefixes the imported articles’ badges in the language of the block they sit in', () => {
    const html = tagLegacyBadges('<div class="l-en"><span class="conf">Debated</span></div><div class="l-es"><span class="conf">En debate</span></div><div class="l-pt"><span class="conf">Consenso</span></div>');
    expect(html).toContain('Confidence: </span>Debated');
    expect(html).toContain('Confianza: </span>En debate');
    expect(html).toContain('Confiança: </span>Consenso');
  });
  it('leaves no rendered badge without the prefix, in any language', () => {
    for (const lang of ['en', 'es', 'pt'] as const) {
      const out = renderMarkdown('[consensus] One. [strong majority] Two. [debated] Three. [our read] Four. [rejected] Five.', lang);
      const badges = out.match(/<span class="conf"[^>]*>/g) ?? [];
      const prefixed = out.match(/<span class="conf"[^>]*><span class="sr-only">/g) ?? [];
      expect(badges.length).toBe(5);
      expect(prefixed.length).toBe(5);
    }
  });
});

describe('library badges', () => {
  it('tags the imported articles’ badges in every language, accents and entities included', () => {
    expect(tagLegacyBadges('<span class="conf">Debated</span>')).toBe('<span class="conf" data-conf="debated"><span class="sr-only">Confidence: </span>Debated<span class="sr-only">. </span></span>');
    expect(tagLegacyBadges('<span class="conf">Mayor&iacute;a amplia</span>')).toContain('data-conf="strong majority"');
    expect(tagLegacyBadges('<span class="conf">Nossa leitura</span>')).toContain('data-conf="our read"');
    expect(tagLegacyBadges('<span class="conf">Something else</span>')).toBe('<span class="conf">Something else</span>');
  });

  it('leaves no library badge untagged', () => {
    for (const section of Object.values(getLibrary())) {
      for (const a of section.articles) expect(a.html, a.slug).not.toContain('<span class="conf">');
    }
  });
});

describe('voice for someone reading alone', () => {
  it('never assumes a table or a group meeting next week in the participant guide', () => {
    for (const lang of ['en', 'es'] as const) {
      for (const s of getSessions(lang)) {
        expect(s.participant, `session ${s.n} ${lang}`).not.toMatch(/For the table|Para la mesa|Bring it back next week|Tráela la próxima semana/);
      }
    }
  });
  it('asks the questions to sit with in every session', () => {
    for (const s of getSessions('en')) expect(s.participant, `session ${s.n}`).toMatch(/\*\*Questions to sit with\*\*/);
    for (const s of getSessions('es')) expect(s.participant, `sesión ${s.n}`).toMatch(/\*\*Preguntas para quedarte con ellas\*\*/);
  });
  it('says "the Bible", not "Scripture", in session titles', () => {
    for (const s of getSessions('en')) expect(s.title, `session ${s.n}`).not.toMatch(/Scripture/);
  });
});

describe('the Reflections, for an outsider', () => {
  it('replace the sermon worksheet labels with plain ones', () => {
    for (const a of lib.reflections.articles) {
      expect(a.html, a.slug).not.toMatch(/Hook (&amp;|&|\+) Big Idea|Take-home|<h3>Apparatus<\/h3>|Exegetical idea|same worksheet/);
    }
    expect(lib.reflections.articles.some((a) => a.html.includes('The working, shown'))).toBe(true);
  });
  it('list Provenance and Roots before other Reflections under "Also on this passage"', () => {
    for (const s of Object.values(lib)) {
      for (const a of s.articles) {
        const xref = a.html.match(/<aside class="xref">[\s\S]*?<\/ul>/)?.[0];
        if (!xref) continue;
        const order = [...xref.matchAll(/data-xsec="([a-z]+)"/g)].map((m) => ['provenance', 'roots', 'reflections', 'wonder'].indexOf(m[1]));
        expect(order, a.slug).toEqual([...order].sort((x, y) => x - y));
      }
    }
  });
});

