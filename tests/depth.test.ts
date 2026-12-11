import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { getSessions, renderMarkdown } from '@/lib/content';
import { directivesAsText, parseCheck, splitLessonBlocks, type LessonBlock } from '@/lib/lesson-blocks';
import { depthIds, readerEntries } from '@/lib/reader-entries';
import { practisedFrom, reflectKey, sessionReflections } from '@/lib/depth';
import { DEPTH } from '@/lib/depth-copy';
import { promoteLeadLabels, withToc } from '@/lib/toc';

// The solo learner's depth (critic panel F45, F98-F101, F104).

const md = `**What we know**
Some text.

:::check
- Jesus was crucified under "Pilate". | consensus | A hostile Roman says so.
A claim with a made-up label. | probably | Dropped.
The longer passage is untouched. | Rejected | It has *obvious* additions.
:::

**Questions to sit with**

:::reflect short-list
Is a short, secure list more useful to you?

You'll see this again.
:::

:::deeper Bart D. Ehrman, *Did Jesus Exist?* (HarperOne, 2012)
Look for how he weighs Tacitus. [consensus]
:::

:::lookback A
- **The accounts.** Written within decades. *[consensus]*
:::
`;

type Of<K extends LessonBlock['kind']> = Extract<LessonBlock, { kind: K }>;
const blocksOf = (s: { participant: string }, lang: 'en' | 'es') => splitLessonBlocks(withToc(renderMarkdown(s.participant, lang)).html);

describe('depth markers', () => {
  const blocks = splitLessonBlocks(renderMarkdown(md));
  it('render as placeholders and split back into their own blocks, in page order', () => {
    expect(blocks.map((b) => b.kind)).toEqual(['html', 'check', 'html', 'reflect', 'deeper', 'lookback']);
    expect(blocks.filter((b) => b.kind === 'html').map((b) => (b as Of<'html'>).html).join('')).not.toContain(':::');
  });
  it('check: one claim per line, only the five labels, with smart quotes and inline Markdown', () => {
    const c = blocks[1] as Of<'check'>;
    expect(c.claims.map((x) => x.label)).toEqual(['consensus', 'rejected']);
    expect(c.claims[0].claim).toBe('Jesus was crucified under “Pilate”.');
    expect(c.claims[1].why).toBe('It has <em>obvious</em> additions.');
    expect(parseCheck('a | our read | b\nno pipes here\nx | debated |')).toEqual([{ claim: 'a', label: 'our read', why: 'b' }]);
  });
  it('reflect: an id, the prompt, and an optional hint', () => {
    const r = blocks[3] as Of<'reflect'>;
    expect([r.id, r.prompt, r.hint]).toEqual(['short-list', 'Is a short, secure list more useful to you?', 'You’ll see this again.']);
    expect(reflectKey(3, r.id)).toBe('course:3/reflect/short-list');
    // The key passes the notes' item-key rule in src/app/actions.ts.
    expect(reflectKey(13, 'then-now-2')).toMatch(/^(course|study|question|library|practice):[a-z0-9/-]{1,80}$/);
  });
  it('deeper: the citation (inline Markdown) and the body, with its label as a badge', () => {
    const d = blocks[4] as Of<'deeper'>;
    expect(d.cite).toBe('Bart D. Ehrman, <em>Did Jesus Exist?</em> (HarperOne, 2012)');
    expect(d.html).toContain('data-conf="consensus"');
  });
  it('lookback: the part and its recap', () => {
    const l = blocks[5] as Of<'lookback'>;
    expect(l.part).toBe('A');
    expect(l.html).toContain('<strong>The accounts.</strong>');
  });
  it('read as plain words in search, without the marker lines', () => {
    const text = directivesAsText(md);
    expect(text).not.toMatch(/:::|\| consensus \|/);
    expect(text).toContain('Jesus was crucified under "Pilate". A hostile Roman says so.');
    expect(text).toContain('Bart D. Ehrman, *Did Jesus Exist?* (HarperOne, 2012).');
  });
  it('are listed on the rail under the step they sit in, with stable ids', () => {
    const { html, toc } = withToc(promoteLeadLabels(renderMarkdown(md)));
    const depth = { check: 'How sure', reflect: 'Your reflection', deeper: 'Go deeper', lookback: 'Looking back' };
    const e = readerEntries({ toc, blocks: splitLessonBlocks(html), end: { id: 'end', text: 'x' }, depth });
    expect(e[0].subs).toEqual([{ id: 'check-1', text: 'How sure', kind: 'check' }]);
    expect(e[1].subs).toEqual([
      { id: 'reflect-short-list', text: 'Your reflection', kind: 'reflect' },
      { id: 'deeper-1', text: 'Go deeper', kind: 'deeper' },
      { id: 'lookback', text: 'Looking back', kind: 'lookback' },
    ]);
    // Without labels (a page that doesn't show them), the rail is as before.
    expect(readerEntries({ toc, blocks: splitLessonBlocks(html), end: { id: 'end', text: 'x' } })[0].subs).toBeUndefined();
    const ids = depthIds();
    expect(splitLessonBlocks(html).flatMap((b) => (b.kind === 'check' || b.kind === 'deeper' ? [ids(b)] : []))).toEqual(['check-1', 'deeper-1']);
  });
});

// Every session has its depth written (the list grew one PR at a time).
const COVERED = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
const PART_ENDS: Record<string, number> = { A: 4, B: 8, C: 11, D: 13 };
const LABELS = new Set(['consensus', 'strong majority', 'debated', 'our read', 'rejected']);

/** The italic titles in a session file's Sources list (English "Sources." or Spanish "Fuentes."). */
function sourceTitles(n: number, lang: 'en' | 'es'): string {
  const f = readFileSync(path.join(__dirname, '..', 'content/course', `session-${String(n).padStart(2, '0')}${lang === 'es' ? '.es' : ''}.md`), 'utf8');
  const at = f.search(/\*\*(Sources|Fuentes)\.\*\*/);
  expect(at, `session ${n} ${lang} has a Sources list`).toBeGreaterThan(0);
  return f.slice(at);
}

describe('depth in the course sessions', () => {
  for (const lang of ['en', 'es'] as const) {
    const sessions = getSessions(lang);
    for (const n of COVERED) {
      const s = sessions.find((x) => x.n === n)!;
      const blocks = blocksOf(s, lang);
      const of = <K extends LessonBlock['kind']>(k: K) => blocks.filter((b): b is Of<K> => b.kind === k);
      it(`session ${n} (${lang}): one check of 3 to 4 claims, each with one of the five labels and a reason`, () => {
        expect(s.translated).toBe(true);
        const [check, ...more] = of('check');
        expect(more).toHaveLength(0);
        expect(check.claims.length).toBeGreaterThanOrEqual(3);
        expect(check.claims.length).toBeLessThanOrEqual(4);
        for (const c of check.claims) {
          expect(LABELS.has(c.label), c.claim).toBe(true);
          expect(c.why.length, c.claim).toBeGreaterThan(20);
        }
      });
      it(`session ${n} (${lang}): a saved reflection with a unique id`, () => {
        const r = of('reflect');
        expect(r.length).toBeGreaterThanOrEqual(1);
        expect(new Set(r.map((x) => x.id)).size).toBe(r.length);
        expect(sessionReflections(s, lang).map((x) => x.id)).toEqual(r.map((x) => x.id));
      });
      it(`session ${n} (${lang}): Go deeper cites a book already in the session's own Sources (never invent a citation)`, () => {
        const [d, ...more] = of('deeper');
        expect(more).toHaveLength(0);
        const title = /<em>([^<]+)<\/em>/.exec(d.cite)?.[1];
        expect(title, d.cite).toBeTruthy();
        const sources = sourceTitles(n, lang);
        expect(sources, `${title} in session ${n}'s Sources`).toContain(`*${title!.replace(/[‘’]/g, "'").replace(/[“”]/g, '"')}`);
        const author = d.cite.split(',')[0].replace(/<[^>]+>/g, '').trim();
        expect(sources, `${author} in session ${n}'s Sources`).toContain(author);
        expect(d.html.length).toBeGreaterThan(150);
      });
      it(`session ${n} (${lang}): Looking back only at the end of its part, naming that part`, () => {
        const l = of('lookback');
        if (PART_ENDS[s.unit] === n) {
          expect(l).toHaveLength(1);
          expect(l[0].part).toBe(s.unit);
        } else expect(l).toHaveLength(0);
      });
    }
  }
  it('the Spanish twin matches the English: same labels in the same order, same reflection ids, same reading', () => {
    const en = getSessions('en');
    const es = getSessions('es');
    for (const n of COVERED) {
      const a = blocksOf(en.find((x) => x.n === n)!, 'en');
      const b = blocksOf(es.find((x) => x.n === n)!, 'es');
      const shape = (bs: LessonBlock[]) =>
        bs.flatMap((x) =>
          x.kind === 'check' ? [`check:${x.claims.map((c) => c.label).join(',')}`] : x.kind === 'reflect' ? [`reflect:${x.id}`] : x.kind === 'deeper' ? [`deeper:${/<em>([^<]+)<\/em>/.exec(x.cite)?.[1]}`] : x.kind === 'lookback' ? [`lookback:${x.part}`] : [],
        );
      expect(shape(b), `session ${n}`).toEqual(shape(a));
    }
  });
});

describe('read vs practised (F104)', () => {
  const sessions = [
    { n: 3, practiceSlug: 'silence-after-reading' },
    { n: 5, practiceSlug: 'examen' },
    { n: 7, practiceSlug: undefined },
  ];
  it('counts a check-in on the session, or on its guided practice, and nothing else', () => {
    expect([...practisedFrom(['course:7', 'practice:examen', 'study:3', 'course:first-impression', 'practice:other'], sessions)].sort()).toEqual([5, 7]);
    expect(practisedFrom([], sessions).size).toBe(0);
  });
  it('is never shared: the facilitator view reads progress only, not practice_log or notes', () => {
    const cohorts = readFileSync(path.join(__dirname, '..', 'src/lib/cohorts.ts'), 'utf8');
    expect(cohorts).not.toMatch(/practice_log|FROM notes/);
  });
});

describe('depth copy', () => {
  it('has every string in English, Spanish and Portuguese, without em dashes', () => {
    for (const [k, v] of Object.entries(DEPTH)) {
      for (const l of ['en', 'es', 'pt'] as const) expect(v[l], `${k}.${l}`).toBeTruthy();
      expect(Object.values(v).join(' '), k).not.toContain('—');
    }
  });
  it('promises nothing is scored or saved in the check', () => {
    expect(DEPTH.checkIntro.en).toMatch(/Nothing is scored, and nothing you pick is saved/);
    expect(DEPTH.checkIntro.es).toMatch(/No hay puntaje y no se guarda nada/);
  });
});

describe('saved reflections in your notes (/you, the notebook, member home)', () => {
  it('are named by their session and prompt, and link back to the box', async () => {
    const { describeItem } = await import('@/lib/describe-item');
    const d = describeItem('course:3/reflect/short-list', 'en');
    expect(d.href).toBe('/course/3#reflect-short-list');
    expect(d.title).toMatch(/^Session 3, your reflection: The list of what historians grant/);
    expect(describeItem('course:3/reflect/short-list', 'es').title).toMatch(/^Sesión 3, tu reflexión: La lista/);
    expect(describeItem('course:3', 'en').href).toBe('/course/3');
  });
});
