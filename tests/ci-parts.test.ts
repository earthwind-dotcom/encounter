import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The checks on a pull request run side by side in parts (docs/OPS.md). Splitting them made two quiet failures
// possible: a check left out of every part, and a part the merge doesn't wait for. This holds both.
const ci = readFileSync('.github/workflows/check.yml', 'utf8')
  .split('\n')
  .filter((l) => !l.trim().startsWith('#'))
  .join('\n');
const scripts = JSON.parse(readFileSync('package.json', 'utf8')).scripts as Record<string, string>;
const jobs = [...ci.slice(ci.indexOf('\njobs:')).matchAll(/^ {2}([\w-]+):$/gm)].map((m) => m[1]);
const lists = [...ci.matchAll(/^\s+checks: (.+)$/gm)].map((m) => m[1].trim().split(/\s+/));

const BROWSER = [
  'check:layout', 'check:join', 'check:groups', 'check:forum', 'check:course-groups', 'check:syllabus', 'check:video', 'check:a11y',
  'check:actions', 'check:cache', 'e2e:reader', 'check:finish', 'check:first-night', 'check:claude', 'check:activity', 'check:second-step',
];

describe('the parts of the pull request check', () => {
  it('runs every browser check, in one part each (the accessibility sweep in two, one per language)', () => {
    const run = lists.flat();
    for (const c of BROWSER) expect(run.filter((x) => x === c), c).toHaveLength(c === 'check:a11y' ? 2 : 1);
    for (const c of run) expect(scripts[c], `${c} is not in package.json`).toBeTruthy();
    expect(ci).toContain('for c in ${{ matrix.checks }}');
    expect(ci).toContain('npm run "$c" ||');
  });

  it('runs types, lint, content and the unit tests', () => {
    for (const c of ['npm run typecheck', 'npm run lint', 'npm run check:content', 'npm test']) expect(ci).toContain(`run: ${c}`);
  });

  it('runs check:groups right after check:join', () => {
    const part = lists.find((l) => l.includes('check:groups')) ?? [];
    expect(part.indexOf('check:groups')).toBe(part.indexOf('check:join') + 1);
  });

  it('app, the one check a merge waits for, waits for every other job and still runs when one fails', () => {
    const app = ci.slice(ci.indexOf('\n  app:'));
    const needs = (app.match(/needs: \[(.+?)\]/)?.[1] ?? '').split(',').map((s) => s.trim());
    expect(needs.sort()).toEqual(jobs.filter((j) => j !== 'app').sort());
    expect(app).toMatch(/if: always\(\)/);
    expect(app).toContain('[ "$r" = success ] || exit 1');
  });

  it('skips nothing by which files changed', () => {
    expect(ci).not.toMatch(/paths(-ignore)?:|continue-on-error/);
  });
});
