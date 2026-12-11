/**
 * Imports the Encounter course from the Obsidian vault into content/course/.
 *
 * The vault (03 Encounter/Curriculum) is where sessions are drafted. The repo copy is what
 * the app publishes, so collaborators without the vault can still work on the platform.
 *
 *   - A written session guide (Curriculum/Sessions/Session NN — *.md) becomes
 *     content/course/session-NN.md with its participant handout and facilitator guide.
 *   - A session that exists only in the Stage 1 spec becomes an outline built from the spec,
 *     marked `status: outline` so the app says plainly that the full guide is not written yet.
 *
 * THE REPO IS THE SOURCE OF TRUTH for published content. All 13 sessions and The Gospel,
 * Plainly carry `locked: true`, and a locked file is never overwritten: the 2026-11 content audit
 * fixed them in the repo, and a re-import would quietly undo those fixes. Edit them here.
 *
 * By default this is a dry run: it prints what would change and writes nothing. Pass --write
 * to write the files that are not locked.
 *
 * Run: ENCOUNTER_VAULT="/path/to/Personal Vault" npm run import:vault [-- --write]
 */
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';

const ROOT = path.resolve(import.meta.dirname, '..');
const WRITE = process.argv.includes('--write');
const isLocked = (file: string) => existsSync(file) && matter(readFileSync(file, 'utf8')).data.locked === true;

/** Write, or in a dry run report how the file would change. Returns true when it differs. */
function emit(file: string, text: string): boolean {
  const rel = path.relative(ROOT, file);
  const before = existsSync(file) ? readFileSync(file, 'utf8') : null;
  if (before === text) return false;
  if (WRITE) {
    writeFileSync(file, text);
    console.log(`wrote ${rel}`);
  } else {
    const a = (before ?? '').split('\n'), b = text.split('\n');
    const setA = new Set(a), setB = new Set(b);
    console.log(`would change ${rel}: -${a.filter((l) => !setB.has(l)).length} +${b.filter((l) => !setA.has(l)).length} lines${before === null ? ' (new file)' : ''}`);
  }
  return true;
}
const VAULT =
  process.env.ENCOUNTER_VAULT ??
  path.join(process.env.HOME ?? '', 'Library/Mobile Documents/iCloud~md~obsidian/Documents/Personal Vault');
const CURRICULUM = path.join(VAULT, '03 Encounter/Curriculum');
const OUT = path.join(ROOT, 'content/course');

if (!existsSync(CURRICULUM)) {
  console.error(`Vault curriculum not found at ${CURRICULUM}. Set ENCOUNTER_VAULT.`);
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });

// The site allows no em dashes (docs/EDITORIAL.md); the vault uses them in headings like
// "**The text — Mark 1:9–11**". Convert on the way in rather than editing the vault.
const noEmDash = (s: string) => s.replace(/\s+\u2014\s+/g, ': ').replace(/\u2014/g, ', ');
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const unwiki = (s: string) => s.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2').replace(/\[\[([^\]]+)\]\]/g, (_, t: string) => t.split('/').pop()!);

const UNITS: Record<string, { title: string; question: string }> = {
  A: { title: 'The Sources', question: 'What are we reading, and how do we read it?' },
  B: { title: 'What He Said and Did', question: 'Who was this person, on his own terms?' },
  C: { title: 'The Claim', question: 'What are Christians actually asserting?' },
  D: { title: 'Living It', question: 'If I am in, what does a life look like?' },
};

// ---- the spec: one entry per session ----
const spec = readFileSync(path.join(CURRICULUM, 'Stage 1 — The Course (13 sessions).md'), 'utf8');
interface SpecSession { n: number; unit: string; title: string; bullets: Record<string, string>; brief: string }
const specSessions: SpecSession[] = [];
let unit = 'A';
for (const block of spec.split(/\n(?=## Unit |### \d+\. )/)) {
  const u = block.match(/^## Unit ([A-D])/);
  if (u) { unit = u[1]; continue; }
  const h = block.match(/^### (\d+)\. (.+)/);
  if (!h) continue;
  const bullets: Record<string, string> = {};
  let brief = '';
  for (const m of block.matchAll(/^- \*\*([^:*]+):\*\*\s*([\s\S]*?)(?=\n- \*\*|\n---|$)/gm)) {
    const key = m[1].trim().toLowerCase();
    if (key === 'brief') brief = cap(m[2].trim());
    else bullets[key] = cap(m[2].trim().replace(/\s+/g, ' '));
  }
  specSessions.push({ n: Number(h[1]), unit, title: h[2].replace(/\*/g, '').trim(), bullets, brief: unwiki(brief) });
}

// ---- the written guides ----
const written = new Map<number, string>();
for (const f of readdirSync(path.join(CURRICULUM, 'Sessions'))) {
  const m = f.match(/^Session (\d+) — /);
  if (m) written.set(Number(m[1]), path.join(CURRICULUM, 'Sessions', f));
}

/**
 * The vault's guides end with working notes ("⚠️ Verify ... before printing", "Written by an
 * agent, unreviewed"). Those stay in the vault; the site keeps only the teaching advice in them.
 */
const WORKING_NOTE = /before printing|unreviewed|not been reviewed|need(?:s)? checking|^Check the |^Add Faith Chapel/i;
function withoutWorkingNotes(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((para) => {
      if (!para.startsWith('⚠️')) return para;
      const kept = para
        .replace(/^⚠️\s*/, '')
        .replace(/\s*\n\s*/g, ' ')
        .split(/(?<=\.)\s+/)
        .filter((sentence) => !WORKING_NOTE.test(sentence))
        .join(' ')
        .replace(/ in particular\b/, '');
      return kept;
    })
    .filter(Boolean)
    .join('\n\n');
}

const yamlSafe = (s: string) => JSON.stringify(noEmDash(s));
let wrote = 0;
for (const s of specSessions) {
  const target = path.join(OUT, `session-${String(s.n).padStart(2, '0')}.md`);
  if (isLocked(target)) {
    console.log(`skip session ${s.n}: locked in the repo`);
    continue;
  }
  const fm: string[] = [
    `n: ${s.n}`,
    `unit: ${s.unit}`,
    `unitTitle: ${yamlSafe(UNITS[s.unit].title)}`,
    `title: ${yamlSafe(s.title)}`,
    `question: ${yamlSafe(s.bullets.question ?? '')}`,
    `passage: ${yamlSafe(s.bullets.text ?? '')}`,
    `practice: ${yamlSafe(s.bullets.practice ?? '')}`,
    `nextStep: ${yamlSafe(s.bullets['next step'] ?? '')}`,
  ];
  const invitation = s.bullets['invitation (explicit)'] ?? s.bullets['invitation (explicit, and direct)'];
  if (invitation) fm.push(`invitation: ${yamlSafe(unwiki(invitation))}`);

  let body: string;
  const file = written.get(s.n);
  if (file) {
    const src = matter(readFileSync(file, 'utf8'));
    const text = unwiki(src.content);
    const participant = text.match(/## Participant handout[^\n]*\n([\s\S]*?)(?=\n---\s*\n## Facilitator guide|\n## Facilitator guide)/)?.[1]?.trim() ?? '';
    const facilitator = withoutWorkingNotes(text.match(/## Facilitator guide\s*\n([\s\S]*)$/)?.[1]?.trim() ?? '');
    fm.push('status: "published"'); // written guides go out as published (Irwin, 2026-11-27)
    fm.push(`source: ${JSON.stringify(path.basename(file))}`); // the vault filename, verbatim
    body = `<!-- participant -->\n\n${participant}\n\n<!-- facilitator -->\n\n${facilitator}\n`;
  } else {
    fm.push('status: "outline"');
    fm.push(`source: ${JSON.stringify('Stage 1 — The Course (13 sessions).md')}`); // verbatim
    const brief = s.brief
      .split('\n')
      .map((l) => l.replace(/^ {2}/, ''))
      .join('\n');
    body =
      `<!-- participant -->\n\n**The question**\n${s.bullets.question ?? ''}\n\n**The text**\n${s.bullets.text ?? ''}\n\n` +
      `**What we will look at**\n${brief}\n\n**Try this**\n${s.bullets.practice ?? ''}\n\n**One next step**\n${s.bullets['next step'] ?? ''}\n`;
  }
  if (emit(target, `---\n${fm.join('\n')}\n---\n\n${noEmDash(body)}`)) wrote++;
}

// The facilitators' plain-language presentation.
const gospelTarget = path.join(OUT, 'gospel-plainly.md');
if (isLocked(gospelTarget)) {
  console.log('skip gospel-plainly: locked in the repo');
} else {
  const gospel = matter(readFileSync(path.join(CURRICULUM, 'The Gospel, Plainly.md'), 'utf8'));
  emit(gospelTarget, `---\ntitle: "The Gospel, Plainly"\naudience: facilitator\n---\n\n${noEmDash(unwiki(gospel.content)).replace(/^# .+\n/m, '').trim()}\n`);
}

emit(path.join(OUT, 'units.json'), JSON.stringify(UNITS, null, 2) + '\n');
console.log(
  `${WRITE ? 'wrote' : 'would write'} ${wrote} sessions (${written.size} written guides, ${specSessions.length - written.size} outlines)` +
    (WRITE ? '' : '. Dry run: nothing written. Pass --write to write.'),
);
