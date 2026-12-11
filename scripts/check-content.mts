/**
 * npm run check:content: the content linter for writers and translators (F188, F239). Checks every
 * file in content/ in every language, in well under a second, with no database and no build:
 * frontmatter fields, ES/PT twins against the English, links, bibliography ids, reviewers, em
 * dashes and confidence labels. See src/lib/content-check.ts for the full list.
 *
 *   npm run check:content                                 everything
 *   npm run check:content -- content/questions/hell.es.md  only report on these files (or folders)
 *
 * Exits 1 when anything is wrong. Notes (a field the schemas don't know yet) and warnings (a
 * translation whose English changed since it was stamped, F240) never fail the run.
 */
import path from 'node:path';
import { checkContent, formatProblem } from '../src/lib/content-check.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const only = process.argv.slice(2).map((a) => path.relative(ROOT, path.resolve(a)));
const mine = (file: string) => !only.length || only.some((o) => file === o || file.startsWith(o.endsWith('/') ? o : `${o}/`));

const started = performance.now();
const report = checkContent(ROOT);
const errors = report.errors.filter((p) => mine(p.file));
const notes = report.notes.filter((p) => mine(p.file));
const warnings = report.warnings.filter((p) => mine(p.file));
const stale = report.twins.filter((t) => t.state === 'stale' && mine(t.file));
const ms = Math.round(performance.now() - started);

for (const p of notes) console.log(`note  ${formatProblem(p)}`);
for (const p of warnings) console.log(`warning  ${formatProblem(p)}`);
if (stale.length) {
  console.log(`\nTranslations behind their English (${stale.length}):`);
  for (const t of stale) console.log(`  ${t.file}  (English: ${t.en})`);
  console.log('');
}
for (const p of errors) console.log(formatProblem(p));
if (errors.length) {
  console.log(`\ncheck:content: ${errors.length} problem${errors.length === 1 ? '' : 's'} in ${new Set(errors.map((p) => p.file)).size} file(s). Fix them and run it again.`);
  process.exit(1);
}
const lagging = warnings.length ? `, ${warnings.length} translation warning${warnings.length === 1 ? '' : 's'} (not failures)` : '';
console.log(`check:content: ${report.files} files, all good${lagging} (${ms} ms).`);
