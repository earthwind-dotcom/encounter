import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import matter from 'gray-matter';

// The repo is the source of truth for published content: a vault re-import must never
// overwrite the audited sessions (critic panel F236).
describe('vault importer cannot undo repo edits', () => {
  const english = readdirSync('content/course').filter((f) => /^session-\d\d\.md$/.test(f) || f === 'gospel-plainly.md');
  it('finds all 13 sessions and The Gospel, Plainly', () => expect(english).toHaveLength(14));
  it.each(english)('%s is locked', (f) => {
    expect(matter(readFileSync(`content/course/${f}`, 'utf8')).data.locked).toBe(true);
  });
  it('the importer is a dry run unless --write is passed, and checks the lock on The Gospel, Plainly', () => {
    const src = readFileSync('scripts/import-vault.mts', 'utf8');
    expect(src).toContain("process.argv.includes('--write')");
    expect(src).toMatch(/isLocked\(gospelTarget\)/);
    // One write in the whole script, and it sits behind the --write flag.
    expect(src.match(/writeFileSync\(/g)).toHaveLength(1);
    expect(src).toMatch(/if \(WRITE\) \{\s*writeFileSync\(/);
  });
});
