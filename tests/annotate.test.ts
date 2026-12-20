import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { annotateStanding, marginLabels } from '@/lib/annotate';
import { renderMarkdown } from '@/lib/content';
import { createTestDb } from '@/lib/db';
import { createUser } from '@/lib/auth';
import { stageAnswered } from '@/lib/learner';
import { PHOTOS } from '@/lib/photos';

// The badge as content.ts writes it: hidden "Confidence: " prefix and full stop around the label (F177).
const sr = (label: string, prefix = 'Confidence: ') => `<span class="sr-only">${prefix}</span>${label}<span class="sr-only">. </span>`;
const badge = (k: string, label: string, note = '') =>
  `<span class="conf" data-conf="${k}">${sr(label)}</span>${note ? `<span class="conf-note">${note}</span>` : ''}`;

describe('marginLabels (the annotated edition)', () => {
  it('moves a label that closes a list item to its start, for the margin', () => {
    const html = `<ul><li>Paul's letters are earlier, from the 50s. ${badge('consensus', 'Consensus')}</li></ul>`;
    expect(marginLabels(html)).toBe(`<ul><li><span class="margin-label">${badge('consensus', 'Consensus')}</span>Paul's letters are earlier, from the 50s.</li></ul>`);
  });
  it('keeps the label note with its label', () => {
    const out = marginLabels(`<p>They circulated without names. ${badge('debated', 'Debated', 'a leading view')}</p>`);
    expect(out).toContain(`<span class="margin-label">${badge('debated', 'Debated', 'a leading view')}</span>They circulated`);
  });
  it('leaves labels in the middle of a sentence where they are', () => {
    const html = `<p>Some say ${badge('rejected', 'Rejected')} and others disagree.</p>`;
    expect(marginLabels(html)).toBe(html);
  });
  it('leaves a block that is only a label alone', () => {
    const html = `<p>${badge('consensus', 'Consensus')}</p>`;
    expect(marginLabels(html)).toBe(html);
  });
  it('handles one block at a time', () => {
    const html = `<p>One. ${badge('consensus', 'Consensus')}</p><p>Two, unlabelled.</p>`;
    expect(marginLabels(html)).toBe(`<p><span class="margin-label">${badge('consensus', 'Consensus')}</span>One.</p><p>Two, unlabelled.</p>`);
  });
  it('keeps the words between two labels in their place when the first label has a note', () => {
    const first = badge('debated', 'Debated', 'two views');
    const last = badge('our-read', 'Our read', 'ours');
    expect(marginLabels(`<p>One. ${first} Two. ${last}</p>`)).toBe(`<p><span class="margin-label">${last}</span>One. ${first} Two.</p>`);
  });
  it('never carries words from one block into another', () => {
    const first = `<p>One. ${badge('debated', 'Debated', 'two views')} More.</p>`;
    expect(marginLabels(`${first}<p>Two. ${badge('consensus', 'Consensus')}</p>`)).toBe(`${first}<p><span class="margin-label">${badge('consensus', 'Consensus')}</span>Two.</p>`);
  });
  it('moves one label and nothing else, in every published page', () => {
    const dir = path.join(process.cwd(), 'content');
    const files = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.md'));
    const wrong = files.filter((f) => {
      const lang = f.endsWith('.es.md') ? 'es' : f.endsWith('.pt.md') ? 'pt' : 'en';
      const body = readFileSync(path.join(dir, f), 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '');
      const html = marginLabels(renderMarkdown(body, lang));
      return html.split('<span class="margin-label">').slice(1).some((rest) => {
        // Walk to the wrapper's own end: inside it, one badge and no loose words.
        let depth = 1, i = 0, badges = 0;
        for (const m of rest.matchAll(/<(\/?)span\b[^>]*>/g)) {
          if (depth === 1 && rest.slice(i, m.index).trim()) return true;
          if (!m[1] && /class="conf"/.test(m[0])) badges++;
          depth += m[1] ? -1 : 1;
          i = m.index + m[0].length;
          if (!depth) break;
        }
        return badges !== 1;
      });
    });
    expect(files.length).toBeGreaterThan(100);
    expect(wrong).toEqual([]);
  });
});

describe('annotateStanding (imported Library articles)', () => {
  const html = `<div class="l-en"><div class="apphead"><span class="wide"><k>Standing</k>quotes Ps 37:11 [consensus] &middot; war-horse etymology [rejected]</span>
          </div></div><div class="l-es"><div class="apphead"><span class="wide"><k>Estado</k>cita el Sal 37:11 [consensus]</span>
          </div></div>`;
  it('turns each claim into a labelled item with the real badge', () => {
    const out = annotateStanding(html);
    expect(out).toContain(`<span class="standing-item"><span class="conf" data-conf="consensus">${sr('Consensus')}</span>quotes Ps 37:11</span>`);
    expect(out).toContain(`<span class="conf" data-conf="rejected">${sr('Rejected')}</span>war-horse etymology`);
  });
  it('names the label in the language of its block', () => {
    expect(annotateStanding(html)).toContain(`<span class="conf" data-conf="consensus">${sr('Consenso', 'Confianza: ')}</span>cita el Sal 37:11`);
  });
  it('leaves research lines without labels alone', () => {
    const plain = '<span class="wide"><k>Text</k>Matthew 5:5</span></div>';
    expect(annotateStanding(plain)).toBe(plain);
  });
});

describe('the faith-status question', () => {
  it('is asked until a member answers it', async () => {
    const db = await createTestDb();
    const u = (await createUser(db, { email: 's@example.test', name: 'S', password: 'long enough password' })).id;
    expect(await stageAnswered(db, u)).toBe(false);
    await db.query('INSERT INTO journey_stage (user_id, stage) VALUES ($1, $2)', [u, 'curious']);
    expect(await stageAnswered(db, u)).toBe(true);
  });
});

describe('photographs', () => {
  it('every photo exists and carries its credit, license and Commons source', () => {
    for (const p of Object.values(PHOTOS)) {
      expect(existsSync(path.join(process.cwd(), 'public', p!.src))).toBe(true);
      expect(p!.credit).toBeTruthy();
      expect(p!.license).toMatch(/^(CC BY(-SA)? \d\.\d|CC0|Public domain)$/);
      expect(p!.href).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    }
  });
  it('museum plates are written in all three languages', () => {
    const plated = Object.values(PHOTOS).filter((p) => p!.plate);
    expect(plated.length).toBeGreaterThanOrEqual(3);
    for (const p of plated) for (const field of [p!.plate!.object, p!.plate!.tag, p!.plate!.detail]) for (const l of ['en', 'es', 'pt'] as const) expect(field[l]).toBeTruthy();
  });
  it('the home page no longer shows a sunset in every slot', () => {
    const suns = [PHOTOS.hero, PHOTOS.questions, PHOTOS.invite].filter((p) => /dawn|sunrise|sun\b/.test(p!.src));
    expect(suns.length).toBeLessThanOrEqual(1);
  });
});
