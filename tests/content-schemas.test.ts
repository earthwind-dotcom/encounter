import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  AboutMeta,
  CONFIDENCE_KEYS,
  ContentError,
  CourseDocMeta,
  FollowMeta,
  LeaderMeta,
  LibraryArticleMeta,
  PracticeMeta,
  WordFamilyMeta,
  FIELD_KINDS,
  LessonMeta,
  LIBRARY_SECTION_KEYS,
  Media,
  MOVE_KEYS,
  parseContent,
  PRACTICE_KIND_KEYS,
  QuestionMeta,
  SESSION_STATUS,
  SessionMeta,
  STUDY_PART_KEYS,
  UNIT_KEYS,
} from '@/lib/schemas';
import { checkContent, datesProblem, formatProblem } from '@/lib/content-check';
import { CONFIDENCE } from '@/lib/i18n';
import { MOVES, STUDY_PARTS } from '@/lib/study';
import { PRACTICE_KINDS } from '@/lib/practices';
import { LIBRARY_SECTIONS, UNITS } from '@/lib/content';

/** F188, F239: frontmatter is validated, not cast, and `npm run check:content` checks every file. */
const ROOT = path.resolve(__dirname, '..');

describe('the schemas follow the label tables', () => {
  it('lists the same parts, steps, kinds, units, labels and sections the app shows', () => {
    expect([...STUDY_PART_KEYS]).toEqual(Object.keys(STUDY_PARTS));
    expect([...MOVE_KEYS]).toEqual([...MOVES]);
    expect([...PRACTICE_KIND_KEYS]).toEqual(Object.keys(PRACTICE_KINDS));
    expect([...UNIT_KEYS]).toEqual(Object.keys(UNITS));
    expect([...CONFIDENCE_KEYS].sort()).toEqual(Object.keys(CONFIDENCE).sort());
    expect(Object.keys(LIBRARY_SECTIONS).every((k) => (LIBRARY_SECTION_KEYS as readonly string[]).includes(k))).toBe(true);
    expect(FIELD_KINDS).toContain('long');
    expect(SESSION_STATUS).toContain('published');
  });
});

describe('a bad field fails with the file and the field', () => {
  const D = { published: '2026-09-28', updated: '2026-12-10' };
  const lesson = { n: 3, part: 'observe', title: 'T', question: 'Q', step: 'S', doTime: '10 min', ...D };
  it('names a mistyped part', () => {
    expect(() => parseContent(LessonMeta, { ...lesson, part: 'observ' }, 'content/study/lesson-03.md')).toThrow(ContentError);
    try {
      parseContent(LessonMeta, { ...lesson, part: 'observ' }, 'content/study/lesson-03.md');
    } catch (e) {
      expect((e as Error).message).toMatch(/^content\/study\/lesson-03\.md\n\s+part: /);
    }
  });
  it('refuses a video without captions, and accepts audio without', () => {
    expect(Media.safeParse({ kind: 'video', src: '/media/a.mp4' }).success).toBe(false);
    expect(Media.safeParse({ kind: 'video', src: '/media/a.mp4', captions: '/media/a.vtt' }).success).toBe(true);
    expect(Media.safeParse({ kind: 'audio', src: '/media/a.mp3' }).success).toBe(true);
    expect(Media.safeParse({ kind: 'vidoe', src: '/media/a.mp4', captions: '/media/a.vtt' }).success).toBe(false);
  });
  it('refuses a notebook field without an id, a twice-used id and an unknown kind', () => {
    expect(LessonMeta.safeParse({ ...lesson, notebook: [{ label: 'x' }] }).success).toBe(false);
    expect(LessonMeta.safeParse({ ...lesson, notebook: [{ id: 'a', label: 'x' }, { id: 'a', label: 'y' }] }).success).toBe(false);
    expect(LessonMeta.safeParse({ ...lesson, notebook: [{ id: 'a', label: 'x', kind: 'essay' }] }).success).toBe(false);
    expect(LessonMeta.safeParse({ ...lesson, move: 'observe', notebook: [{ id: 'a', label: 'x', kind: 'line' }] }).success).toBe(true);
  });
  it('refuses a sixth confidence label, and allows a draft question', () => {
    const q = { title: 'T', order: 1, theme: 'x', short: 's', standing: [{ label: 'debated', claim: 'c' }], reading: ['A book'], ...D };
    expect(QuestionMeta.safeParse(q).success).toBe(true);
    expect(QuestionMeta.safeParse({ ...q, status: 'draft' }).success).toBe(true);
    expect(QuestionMeta.safeParse({ ...q, standing: [{ label: 'one major view', claim: 'c' }] }).success).toBe(false);
  });
  it('allows a new top-level field (work in progress on other branches) but not a misspelled required one', () => {
    const s = { n: 1, unit: 'A', unitTitle: 'U', title: 'T', question: 'Q', passage: 'P', practice: 'Pr', nextStep: '', status: 'published', ...D };
    expect(SessionMeta.safeParse({ ...s, somethingNew: true }).success).toBe(true);
    expect(SessionMeta.safeParse({ ...s, unit: 'E' }).success).toBe(false);
  });
  it('requires published and updated as YYYY-MM-DD dates (a YAML date or a string)', () => {
    expect(LessonMeta.safeParse({ ...lesson, published: new Date('2026-09-28') }).data?.published).toBe('2026-09-28');
    for (const k of ['published', 'updated'] as const) {
      const without: Record<string, unknown> = { ...lesson };
      delete without[k];
      expect(LessonMeta.safeParse(without).success, `no ${k}`).toBe(false);
      expect(LessonMeta.safeParse({ ...lesson, [k]: '12/10/2026' }).success, `${k} as 12/10/2026`).toBe(false);
      expect(LessonMeta.safeParse({ ...lesson, [k]: '2026-02-30x' }).success).toBe(false);
    }
    for (const schema of [SessionMeta, LessonMeta, QuestionMeta, PracticeMeta, WordFamilyMeta, FollowMeta, LeaderMeta, AboutMeta, CourseDocMeta, LibraryArticleMeta]) {
      expect(Object.keys((schema as unknown as { shape?: object }).shape ?? (schema as unknown as { def: { schema: { shape: object } } }).def.schema.shape)).toEqual(expect.arrayContaining(['published', 'updated']));
    }
  });
});

describe('datesProblem', () => {
  const run = (p: string, u: string) => {
    const out: string[] = [];
    datesProblem(p, u, '2026-12-11', (m) => out.push(m));
    return out;
  };
  it('accepts updated on or after published, up to a day ahead for time zones', () => {
    expect(run('2026-09-28', '2026-12-10')).toEqual([]);
    expect(run('2026-12-11', '2026-12-11')).toEqual([]);
    expect(run('2026-12-11', '2026-12-12')).toEqual([]);
  });
  it('refuses updated before published, and dates in the future', () => {
    expect(run('2026-12-10', '2026-09-28')).toEqual(['updated: 2026-09-28 is before published (2026-12-10)']);
    expect(run('2026-12-10', '2027-01-01')).toEqual(['updated: 2027-01-01 is in the future']);
  });
});

describe('npm run check:content', () => {
  it('passes on the content as it is', () => {
    const r = checkContent(ROOT);
    expect(r.errors.map(formatProblem)).toEqual([]);
    expect(r.files).toBeGreaterThan(200);
  });

  // A throwaway copy of content/ with one mistake per kind of check, next to the real src/app.
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'check-content-'));
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));
  cpSync(path.join(ROOT, 'content'), path.join(tmp, 'content'), {
    recursive: true,
    filter: (src) => !src.includes(`${path.sep}bible${path.sep}`) && !src.endsWith(`${path.sep}bible`),
  });
  symlinkSync(path.join(ROOT, 'src'), path.join(tmp, 'src'));
  const edit = (rel: string, from: RegExp | string, to: string) => {
    const f = path.join(tmp, rel);
    const before = readFileSync(f, 'utf8');
    const after = before.replace(from, to);
    expect(after, rel).not.toBe(before);
    writeFileSync(f, after);
  };
  edit('content/study/lesson-03.md', /^part: .*$/m, 'part: observ');
  edit('content/study/lesson-16.es.md', /- id: ([a-z0-9-]+)/, '- id: renamed-$1');
  edit('content/questions/hell.md', /ref: sprinkle-2016-four-views-hell/, 'ref: sprinkle-2016-four-views');
  edit('content/questions/hell.md', '/library/roots/sheol', '/library/roots/sheoll');
  edit('content/practices/lament.es.md', /^kind: .*$/m, 'kind: hands');
  edit('content/questions/doubt.md', /^(order: .*)$/m, '$1\nreviews:\n  - { who: nobody, role: scholar, date: 2026-01-01, scope: "All" }');
  writeFileSync(path.join(tmp, 'content/words/orphan.pt.md'), '---\ntitle: x\norder: 9\nshort: y\nwords: [{ strong: G1, note: n }]\nverses: []\npublished: 2026-12-01\nupdated: 2026-12-01\n---\n');
  edit('content/practices/lament.md', /^updated: .*\n/m, '');
  edit('content/practices/lament.pt.md', /^updated: .*$/m, 'updated: 2020-01-01');
  edit('content/library/roots/about.html', /^published: .*\n/m, '');
  const r = checkContent(tmp);
  const lines = r.errors.map(formatProblem);
  const has = (re: RegExp) => expect(lines.some((l) => re.test(l)), `${re}\n${lines.join('\n')}`).toBe(true);

  it('names the file, the line and the field of a schema error', () => has(/^content\/study\/lesson-03\.md:\d+ {2}part: /));
  it('catches a translation whose notebook ids drifted from the English', () => has(/^content\/study\/lesson-16\.es\.md:\d+ {2}notebook: /));
  it('catches a twin whose structural field differs', () => has(/^content\/practices\/lament\.es\.md:\d+ {2}kind: /));
  it('catches a bibliography key that does not exist', () => has(/hell\.md:\d+ {2}reading: "sprinkle-2016-four-views" isn't an id/));
  it('catches a link to a page that does not exist', () => has(/hell\.md:\d+ {2}links to \/library\/roots\/sheoll/));
  it('catches a review by someone not in the register', () => has(/doubt\.md:\d+ {2}reviews: "nobody"/));
  it('catches a translation with no English original', () => has(/orphan\.pt\.md {2}is a translation/));
  it('fails a content file with no updated date', () => has(/^content\/practices\/lament\.md(:\d+)? {2}updated: /));
  it('fails a Library article with no published date', () => has(/^content\/library\/roots\/about\.html {2}published: /));
  it('fails an updated date before the published one', () => has(/^content\/practices\/lament\.pt\.md:\d+ {2}updated: 2020-01-01 is before published/));
  it('flags the translations of the changed English pages, and nothing else', () => {
    has(/hell\.es\.md:\d+ {2}reading: works .* here, .* in content\/questions\/hell\.md/);
    has(/hell\.es\.md:\d+ {2}related: links/);
    // Each line is one of the seven mistakes above, or a translation now out of step with its English.
    const expected = [/lesson-03\.md:\d+ {2}part:/, /lesson-03\.(es|pt)\.md:\d+ {2}part:/, /lesson-16\.es\.md:\d+ {2}notebook:/, /lament\.es\.md:\d+ {2}kind:/, /hell\.md:\d+ {2}reading:/, /hell\.md:\d+ {2}links to/, /hell\.es\.md:\d+ {2}(reading|related):/, /doubt\.md:\d+ {2}reviews:/, /orphan\.pt\.md {2}is a translation/, /lament\.md(:\d+)? {2}updated:/, /lament\.pt\.md:\d+ {2}updated:/, /roots\/about\.html {2}published:/];
    expect(lines.filter((l) => !expected.some((re) => re.test(l)))).toEqual([]);
  });
});
