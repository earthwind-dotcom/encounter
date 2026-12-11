import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { describe, expect, it } from 'vitest';
import { getFollowPiece, getFollowPieces } from '@/lib/follow';
import { FOLLOW, FOLLOW_HREF, OPEN_QUESTIONS, PIECE, RHYTHM, RHYTHM_HREF, RHYTHM_READ, RHYTHM_REST, SERVE_KEY, STAGE_NAMES, THRESHOLD_HREF, THRESHOLD_KEY } from '@/lib/follow-copy';
import { STAGE_COPY } from '@/lib/stage-copy';
import { FINISH } from '@/lib/finish';
import { gateFor } from '@/lib/access';
import { GROUP_PATHWAY_SLUGS, OFFER_HREF, OFFER_NAME } from '@/lib/routes';
import { describeItem } from '@/lib/describe-item';
import { getQuestions } from '@/lib/content';
import { getPractice } from '@/lib/practices';
import { isLearnRoute } from '@/lib/shell-routes';
import { LANGS } from '@/lib/i18n';

/**
 * After the yes (critic panel F39 F40 F170): /follow, Stage 2 Rhythm and Stage 3 Threshold.
 * Public, calm, and silent about anyone's answer: no page here saves or counts a yes.
 */
const ROOT = path.resolve(__dirname, '..');
const read = (f: string) => readFileSync(path.join(ROOT, f), 'utf8');
const DIR = path.join(ROOT, 'content/follow');
const LABEL = /\*\[([^\]]*)\]\*(?!\()/g;
const CANON = /^(consensus|strong majority|debated|our read|rejected)\b/i;

describe('the follow pages are public', () => {
  it('needs no account for /follow, Rhythm or Threshold, and files them under Learn', () => {
    for (const p of [FOLLOW_HREF, RHYTHM_HREF, THRESHOLD_HREF]) {
      expect(gateFor(p), p).toBeNull();
      expect(isLearnRoute(p), p).toBe(true);
    }
  });
  it('lists them in the sitemap', () => {
    const map = read('src/app/sitemap.ts');
    for (const p of [FOLLOW_HREF, RHYTHM_HREF, THRESHOLD_HREF]) expect(map).toContain(`'${p}'`);
  });
});

describe('the Threshold piece (content/follow)', () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith('.md'));

  it('has English, Spanish and Portuguese, with the same frontmatter keys', () => {
    for (const l of ['es', 'pt']) expect(existsSync(path.join(DIR, `threshold.${l}.md`)), l).toBe(true);
    const keys = (f: string) => Object.keys(matter(read(`content/follow/${f}`)).data).sort();
    for (const f of files) expect(keys(f), f).toEqual(keys(f.replace(/\.(es|pt)\.md$/, '.md')));
  });

  it('follows the editorial rules: no em dashes, only the five labels, ends on an open door', () => {
    for (const f of files) {
      const text = read(`content/follow/${f}`);
      expect(text, f).not.toMatch(/—/);
      for (const m of text.matchAll(LABEL)) expect(m[1].trim(), `${f}: [${m[1]}]`).toMatch(CANON);
    }
    for (const l of LANGS) {
      const piece = getFollowPiece('threshold', l)!;
      expect(piece.translated, l).toBe(true);
      const last = piece.body.split(/^## /m).pop()!;
      expect(last, l).toMatch(/^(Where this leaves you|¿Y ahora qué\?|Onde isso deixa você)/);
    }
  });

  it('states baptism at the consensus level, labels the two real debates, and points practice to the host church (P12)', () => {
    for (const l of LANGS) {
      const body = getFollowPiece('threshold', l)!.body;
      expect(body.match(/\*\[consensus\]\*/g)?.length, l).toBeGreaterThanOrEqual(1);
      expect(body.match(/\*\[debated: [^\]]+\]\*/g)?.length, l).toBe(2);
      expect(body, l).toMatch(/Acts 2:38-41|Hechos 2:38-41|Atos 2:38-41/);
      expect(body, l).toMatch(/Romans 6:3-4|Romanos 6:3-4/);
      expect(body, l).toMatch(/church you join|iglesia a la que te unas|igreja em que você entrar/);
      expect(body, l).toMatch(/No date gets set|Nadie pone una fecha|Ninguém marca uma data/);
    }
  });

  it('links only to pages that exist, and carries a notebook prompt', () => {
    const ok = new Set(['/talk?topic=church', RHYTHM_HREF]);
    for (const l of LANGS) {
      const piece = getFollowPiece('threshold', l)!;
      for (const m of piece.body.matchAll(/\]\((\/[^)]*)\)/g)) expect(ok.has(m[1]), `${l}: ${m[1]}`).toBe(true);
      expect(piece.prompt?.label, l).toBeTruthy();
      expect(piece.prompt?.placeholder, l).toBeTruthy();
    }
    expect(getFollowPieces('en').map((p) => p.slug)).toContain('threshold');
  });
});

describe('the words on the follow pages', () => {
  it('has every UI string in English, Spanish and Portuguese, with no em dashes', () => {
    for (const set of [FOLLOW, RHYTHM, PIECE, STAGE_NAMES, { offerName: OFFER_NAME, stepNext: STAGE_COPY.stepNext, alreadyYes: FINISH.alreadyYes }]) {
      for (const [k, rec] of Object.entries(set)) {
        const r = rec as Record<string, string>;
        for (const l of LANGS) {
          expect(r[l], `${k}.${l}`).toBeTruthy();
          expect(r[l], `${k}.${l}`).not.toMatch(/—/);
        }
      }
    }
  });

  it('never counts or records a yes (ROADMAP P3)', () => {
    const all = JSON.stringify([FOLLOW, RHYTHM, PIECE]);
    expect(all).not.toMatch(/\d+ (people|personas|pessoas)|decisions? (made|today)|decisiones|decisões/i);
    for (const f of ['src/app/follow/page.tsx', 'src/app/follow/rhythm/page.tsx', 'src/app/follow/threshold/page.tsx', 'src/lib/follow.ts']) {
      const src = read(f);
      expect(src, f).not.toMatch(/journey|setStage|saveStage|INSERT|UPDATE/);
    }
  });

  it('names the stages the way PR #58 does', () => {
    expect(STAGE_NAMES.rhythm.en).toBe('Stage 2: Rhythm');
    expect(STAGE_NAMES.threshold.en).toBe('Stage 3: Threshold');
    expect(STAGE_NAMES.rhythm.es).toBe('Etapa 2: Ritmo');
    expect(STAGE_NAMES.threshold.es).toBe('Etapa 3: Umbral');
  });
});

describe('Rhythm is built from what exists (F40)', () => {
  it('uses real practices, in every language', () => {
    for (const l of LANGS) for (const s of [RHYTHM_READ, ...RHYTHM_REST]) expect(getPractice(s, l), `${s} ${l}`).not.toBeNull();
  });
  it('lists real Hard Questions, in English and Spanish', () => {
    for (const l of ['en', 'es'] as const) {
      const slugs = new Set(getQuestions(l).map((q) => q.slug));
      for (const s of OPEN_QUESTIONS) expect(slugs.has(s), `${s} ${l}`).toBe(true);
    }
  });
  it('keeps its notebook fields in the notebook, under keys saveNote accepts', () => {
    const actions = read('src/app/actions.ts');
    const re = new RegExp(actions.match(/const ITEM_KEY = \/(.+)\/;/)![1]);
    for (const k of [THRESHOLD_KEY, SERVE_KEY]) {
      expect(re.test(k), k).toBe(true);
      const d = describeItem(k, 'es');
      expect(d.href.startsWith(k === SERVE_KEY ? RHYTHM_HREF : THRESHOLD_HREF), k).toBe(true);
      expect(d.title).not.toBe(k);
    }
  });
});

describe('someone who said yes can reach /follow (F170)', () => {
  it('from the offer’s Yes answer, the stage panel, the finish pages and the end of Session 13', () => {
    for (const f of ['src/components/offer-answers.tsx', 'src/components/stage-picker.tsx', 'src/components/finish-page.tsx', 'src/app/course/[n]/page.tsx']) {
      expect(read(f), f).toMatch(/href=\{FOLLOW_HREF\}/);
    }
  });
  it('makes Rhythm the first way on from Session 13 and from the finished home', () => {
    const s13 = read('src/app/course/[n]/page.tsx');
    expect(s13.indexOf('href: RHYTHM_HREF')).toBeLessThan(s13.indexOf("href: '/study'"));
    const home = read('src/components/home/member-home.tsx');
    expect(home.indexOf('href={RHYTHM_HREF}')).toBeGreaterThan(-1);
    expect(home.indexOf('href={RHYTHM_HREF}')).toBeLessThan(home.indexOf('<Link href="/library" className="btn btn-ghost">'));
  });
  it('puts the offer and After the yes in the footer and the palette, and links every offer through OFFER_HREF', () => {
    const footer = read('src/components/site-footer.tsx');
    expect(footer).toContain('[OFFER_HREF, pick(OFFER_NAME, lang)]');
    expect(footer).toContain('[FOLLOW_HREF, pick(FOLLOW.name, lang)]');
    const header = read('src/components/site-header.tsx');
    for (const h of ['OFFER_HREF', 'FOLLOW_HREF', 'RHYTHM_HREF', 'THRESHOLD_HREF']) expect(header).toContain(`href: ${h}`);
    for (const f of ['src/app/page.tsx', 'src/app/you/page.tsx', 'src/app/talk/page.tsx', 'src/app/course/[n]/page.tsx', 'src/components/stage-picker.tsx']) {
      expect(read(f), f).not.toContain('href="/course/pathway/offer"');
    }
    expect(OFFER_HREF).toBe('/course/pathway/offer');
    expect(read('src/app/course/pathway/[slug]/page.tsx')).toContain("parent={{ href: '/', label: t('navHome', lang) }}");
  });
});

describe('the group pathway pages PR #58 links to', () => {
  it('keeps /facilitate/pathway/stage2 and stage3, and points them at the learner versions', () => {
    expect(GROUP_PATHWAY_SLUGS).toEqual(expect.arrayContaining(['stage2', 'stage3']));
    const page = read('src/app/facilitate/pathway/[slug]/page.tsx');
    expect(page).toMatch(/stage2: \{ href: RHYTHM_HREF/);
    expect(page).toMatch(/stage3: \{ href: THRESHOLD_HREF/);
  });
});
