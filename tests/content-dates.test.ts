import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { contentDate, DATE_COPY, withDates } from '@/lib/content-dates';

/** F201: a page's own dates, in the reader's language, from its frontmatter. */
describe('contentDate', () => {
  it('writes the date the way each language does, on the same day in every time zone', () => {
    expect(contentDate('2026-12-10', 'en')).toBe('December 10, 2026');
    expect(contentDate('2026-12-10', 'es')).toBe('10 de diciembre de 2026');
    expect(contentDate('2026-12-10', 'pt')).toBe('10 de dezembro de 2026');
    expect(contentDate('2026-12-10', 'en', 'short')).toBe('Dec 10, 2026');
    expect(contentDate('2026-01-01', 'es', 'short')).toMatch(/^1 ene\.? 2026$/);
    expect(contentDate('2026-01-01', 'pt', 'short')).toMatch(/^1 de jan\.? de 2026$/);
  });
  it('has copy in every language', () => {
    for (const c of Object.values(DATE_COPY)) for (const l of ['en', 'es', 'pt'] as const) expect(c[l]).toBeTruthy();
  });
});

describe('the backfill script', () => {
  it('adds the dates to the frontmatter without touching anything else, before source_hash', () => {
    const raw = '---\ntitle: "A"\nreviews: []\nsource_hash: 0123456789ab\n---\nBody\n';
    expect(withDates(raw, '2026-09-28', '2026-12-10')).toBe('---\ntitle: "A"\nreviews: []\npublished: 2026-09-28\nupdated: 2026-12-10\nsource_hash: 0123456789ab\n---\nBody\n');
    expect(withDates('---\ntitle: A\npublished: 2020-01-01\n---\n', '2026-09-28', '2026-09-28')).toBe('---\ntitle: A\npublished: 2026-09-28\nupdated: 2026-09-28\n---\n');
  });
  it('is documented for writers: bump updated when the meaning changes, not for a typo', () => {
    const contributing = readFileSync(path.resolve(__dirname, '../CONTRIBUTING.md'), 'utf8');
    const template = readFileSync(path.resolve(__dirname, '../.github/pull_request_template.md'), 'utf8');
    for (const doc of [contributing, template]) expect(doc).toMatch(/`updated`[\s\S]{0,80}mean[\s\S]{0,80}typo/i);
  });
});
