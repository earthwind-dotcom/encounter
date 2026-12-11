import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { englishOf, sourceHash, twinState, withSourceHash } from '@/lib/source-hash';
import { checkContent, formatProblem } from '@/lib/content-check';
import { readContentFile } from '@/lib/frontmatter';
import { QuestionMeta } from '@/lib/schemas';
import { t } from '@/lib/i18n';

/** F240: each ES/PT twin records the hash of the English it came from; check:content and readers see when it lags. */
const ROOT = path.resolve(__dirname, '..');
const EN = `---\ntitle: "Is hell real?"\norder: 3\nstatus: published\nreviews:\n  - { who: x, role: scholar, date: 2026-01-01, scope: "All" }\n---\n\nSome prose.\n\n## Where this leaves you\n\nAn open door.\n`;

describe('sourceHash', () => {
  it('is 12 hex digits and stable', () => {
    expect(sourceHash(EN)).toMatch(/^[0-9a-f]{12}$/);
    expect(sourceHash(EN)).toBe(sourceHash(EN));
  });
  it('changes when the prose or a translatable field changes', () => {
    expect(sourceHash(EN.replace('Some prose.', 'Some other prose.'))).not.toBe(sourceHash(EN));
    expect(sourceHash(EN.replace('Is hell real?', 'Is hell forever?'))).not.toBe(sourceHash(EN));
  });
  it("ignores bookkeeping: status, the review ledger, order, and trailing whitespace", () => {
    expect(sourceHash(EN.replace('status: published', 'status: draft'))).toBe(sourceHash(EN));
    expect(sourceHash(EN.replace(/reviews:\n.*\n/, ''))).toBe(sourceHash(EN));
    expect(sourceHash(EN.replace('order: 3', 'order: 4'))).toBe(sourceHash(EN));
    expect(sourceHash(EN.replace('Some prose.', 'Some prose.   ') + '\n\n')).toBe(sourceHash(EN));
  });
  it('ignores key order in the frontmatter', () => {
    expect(sourceHash(EN.replace('title: "Is hell real?"\norder: 3', 'order: 3\ntitle: "Is hell real?"'))).toBe(sourceHash(EN));
  });
});

describe('withSourceHash', () => {
  const twin = '---\ntitle: "¿Existe el infierno?"\norder: 3\n---\n\nTexto.\n';
  it('adds the line at the end of the frontmatter and touches nothing else', () => {
    expect(withSourceHash(twin, 'abcdef012345')).toBe('---\ntitle: "¿Existe el infierno?"\norder: 3\nsource_hash: abcdef012345\n---\n\nTexto.\n');
  });
  it('replaces an existing hash in place', () => {
    const once = withSourceHash(twin, 'abcdef012345');
    expect(withSourceHash(once, '111111111111')).toBe(once.replace('abcdef012345', '111111111111'));
  });
  it('knows a twin from an English file', () => {
    expect(englishOf('content/questions/hell.es.md')).toBe('content/questions/hell.md');
    expect(englishOf('content/questions/hell.md')).toBeNull();
  });
});

describe('the seeded content', () => {
  // Not asserting "all current": staleness is a warning, so an English edit must never fail npm test.
  it('every translation has a recorded state, and staleness never fails the check', () => {
    const r = checkContent(ROOT);
    expect(r.twins.length).toBeGreaterThan(100);
    expect(r.errors.filter((p) => /source_hash|stale/.test(p.message))).toEqual([]);
  });
  it('the reader note has Spanish and Portuguese copy', () => {
    for (const lang of ['es', 'pt'] as const) {
      expect(t('staleTranslation', lang)).not.toBe(t('staleTranslation', 'en'));
      expect(t('readEnglish', lang)).not.toBe(t('readEnglish', 'en'));
    }
  });
});

describe('when the English changes after a translation', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'staleness-'));
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));
  cpSync(path.join(ROOT, 'content'), path.join(tmp, 'content'), {
    recursive: true,
    filter: (src) => !src.includes(`${path.sep}bible${path.sep}`) && !src.endsWith(`${path.sep}bible`),
  });
  symlinkSync(path.join(ROOT, 'src'), path.join(tmp, 'src'));
  const f = (rel: string) => path.join(tmp, rel);
  const edit = (rel: string, from: RegExp | string, to: string) => writeFileSync(f(rel), readFileSync(f(rel), 'utf8').replace(from, to));
  // Prose change on hell.md (stale twin), a status-only change on doubt.md (not stale), and a twin with no hash.
  edit('content/questions/hell.md', /\n## Where this leaves you/, '\nA new English paragraph.\n\n## Where this leaves you');
  edit('content/questions/doubt.md', /^order: (\d+)$/m, 'order: $1\nstatus: draft');
  edit('content/questions/doubt.es.md', /^order: (\d+)$/m, 'order: $1\nstatus: draft');
  edit('content/practices/lament.es.md', /^source_hash: .*\n/m, '');
  const r = checkContent(tmp);
  const warn = r.warnings.map(formatProblem);

  it('is a warning, never a failure', () => {
    expect(r.errors.map(formatProblem)).toEqual([]);
  });
  it('lists the stale twin, naming its English', () => {
    expect(r.twins.find((x) => x.file === 'content/questions/hell.es.md')?.state).toBe('stale');
    expect(warn.some((l) => /^content\/questions\/hell\.es\.md:\d+ {2}stale: content\/questions\/hell\.md changed/.test(l))).toBe(true);
  });
  it('does not flag a bookkeeping-only change', () => {
    expect(r.twins.find((x) => x.file === 'content/questions/doubt.es.md')?.state).toBe('current');
  });
  it('warns about a twin with no hash', () => {
    expect(r.twins.find((x) => x.file === 'content/practices/lament.es.md')?.state).toBe('unstamped');
    expect(warn.some((l) => l.startsWith('content/practices/lament.es.md  has no source_hash'))).toBe(true);
  });
  it('and nothing else', () => {
    expect(r.twins.filter((x) => x.state !== 'current').map((x) => x.file).sort()).toEqual(['content/practices/lament.es.md', 'content/questions/hell.es.md']);
  });
  it('the loader marks the stale twin, so its page shows the note', () => {
    expect(readContentFile(f('content/questions/hell.es.md'), QuestionMeta).stale).toBe(true);
    expect(readContentFile(f('content/questions/doubt.es.md'), QuestionMeta).stale).toBe(false);
    expect(readContentFile(f('content/questions/hell.md'), QuestionMeta).stale).toBe(false);
    // An unstamped twin is unknown, not stale: readers aren't told it lags.
    expect(twinState(f('content/practices/lament.es.md'), {})).toBe('unstamped');
  });
  it('restamping makes it current again', () => {
    const twin = f('content/questions/hell.es.md');
    writeFileSync(twin, withSourceHash(readFileSync(twin, 'utf8'), sourceHash(readFileSync(f('content/questions/hell.md'), 'utf8'))));
    expect(readContentFile(twin, QuestionMeta).stale).toBe(false);
  });
  it('refuses a source_hash on an English file', () => {
    edit('content/questions/angry-at-god.md', /^order: (\d+)$/m, 'order: $1\nsource_hash: 0123456789ab');
    expect(checkContent(tmp).errors.map(formatProblem).some((l) => /angry-at-god\.md:\d+ {2}source_hash: only a translation/.test(l))).toBe(true);
  });
});
