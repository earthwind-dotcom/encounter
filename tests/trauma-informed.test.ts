import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getSession, getQuestion } from '@/lib/content';
import { getPractice, localizeHeadings } from '@/lib/practices';
import { doubleEscape, LEAVE_URL, showsLeaveQuickly } from '@/lib/leave-quickly';

/**
 * Trauma-informed care (critic panel PR 12: F130 F132 F133 F134). Copy that a pastor signed off
 * on; these tests keep it from quietly sliding back.
 */
const ROOT = path.resolve(__dirname, '..');
const read = (p: string) => readFileSync(path.join(ROOT, p), 'utf8');

describe('Session 13: the one-to-one is an offer, and church has a gentler way in', () => {
  for (const lang of ['en', 'es'] as const) {
    const s = getSession(13, lang)!;
    it(`${lang}: no automatic one-to-one, and a no is respected`, () => {
      const all = `${s.invitation}\n${s.participant}\n${s.facilitator}`;
      expect(all).not.toMatch(/Schedule them|Agéndalas/);
      expect(all).not.toMatch(/one of us will ask each of you|uno de nosotros le va a hacer esa pregunta a cada uno/);
      expect(s.facilitator).toMatch(lang === 'en' ? /Offer them before the night ends/ : /Ofrécelas antes de que termine la noche/);
      expect(s.facilitator).toMatch(lang === 'en' ? /nobody will\s+> chase you/ : /nadie va a\s+(> )?insistir/);
    });
    it(`${lang}: the practice has a church-hurt alternative in the participant view`, () => {
      expect(s.participant).toMatch(lang === 'en' ? /watch a service\s+online/ : /mira una reunión\s+en línea/);
      expect(s.participant).toMatch(lang === 'en' ? /Your pace is right/ : /Tu ritmo está bien/);
    });
  }
});

describe('Session 6: the safety line is for everyone, and Q4 no longer argues against survivors', () => {
  for (const lang of ['en', 'es'] as const) {
    const s = getSession(6, lang)!;
    it(lang, () => {
      expect(s.participant).toMatch(lang === 'en' ? /Jesus is not telling anyone to stay in danger/ : /Jesús no le está diciendo a nadie que se quede en peligro/);
      expect(s.participant).toMatch(/\]\(\/talk\)/);
      expect(s.participant).not.toMatch(/dangerous advice for abuse victims|consejo peligroso para las víctimas de abuso/);
    });
  }
});

describe('"Your way through this": permission to stop, adapt or skip', () => {
  const PRACTICES = ['silence-after-reading', 'breath-prayer', 'walk-back'];
  for (const slug of PRACTICES) {
    for (const lang of ['en', 'es', 'pt'] as const) {
      it(`${slug} (${lang}) has it before "How to do it", shown in the reader's language`, () => {
        const raw = read(`content/practices/${slug}${lang === 'en' ? '' : `.${lang}`}.md`);
        const a = raw.indexOf('## Your way through this');
        expect(a).toBeGreaterThan(-1);
        expect(a).toBeLessThan(raw.indexOf('## How to do it'));
        expect(localizeHeadings(raw, lang)).toMatch(lang === 'en' ? /## Your way through this/ : lang === 'es' ? /## A tu manera/ : /## Do seu jeito/);
        expect(getPractice(slug, lang)!.body).toMatch(/wisdom, not failure|sabiduría, no fracaso|sabedoria, não fracasso/);
      });
    }
  }
  for (const f of ['group-kit.md', 'group-kit.es.md', 'group-kit.pt.md']) {
    it(`the group kit's silence script says it (${f})`, () => {
      const kit = read(`content/course/${f}`);
      const silence = kit.slice(kit.indexOf('### Sil'), kit.indexOf('\n## ', kit.indexOf('### Sil')));
      expect(silence).toMatch(/wisdom, not failure|sabiduría, no fracaso|sabedoria, não fracasso/);
    });
  }
});

describe('prayer and therapy are not rivals', () => {
  const RX = /therapy\s+or\s+medication\s+aren.t\s+rivals|terapia\s+o\s+un\s+medicamento\s+no\s+son\s+rivales|terapia\s+ou\s+um\s+remédio\s+não\s+são\s+rivais/;
  it('lament (en/es/pt)', () => {
    for (const lang of ['en', 'es', 'pt'] as const) expect(getPractice('lament', lang)!.body, lang).toMatch(RX);
  });
  it('doubt and unanswered prayer (en/es)', () => {
    for (const slug of ['doubt', 'unanswered-prayer']) for (const lang of ['en', 'es'] as const) expect(getQuestion(slug, lang)!.body, `${slug} ${lang}`).toMatch(RX);
  });
});

describe('privacy copy says what is true', () => {
  it('no "only you can see it" promises in the interface', () => {
    const files: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
        const p = `${d}/${e.name}`;
        if (e.isDirectory()) walk(p);
        else if (/\.tsx?$/.test(e.name)) files.push(p);
      }
    };
    walk('src');
    for (const f of files) expect(read(f), f).not.toMatch(/only you can see|nobody else can read|solo tú (lo ves|puedes verlo)|nadie más puede leer|só você (vê|pode ver)|ninguém mais pode ler/i);
  });
  it('the notebook and autosave say "stored on our server, never shared"', () => {
    expect(read('src/app/[lang]/study/copy.ts')).toMatch(/stored on our server, never shared/);
    expect(read('src/app/[lang]/study/notebook/page.tsx')).toMatch(/Stored on our server, never shared/);
  });
});

describe('Leave quickly', () => {
  it('appears on Talk, the church-hurt question, lament and the notebook, and nowhere else by default', () => {
    for (const p of ['/talk', '/questions/church-hurt-me', '/practices/lament', '/study/notebook', '/talk?topic=hurt']) expect(showsLeaveQuickly(p), p).toBe(true);
    for (const p of ['/', '/questions/doubt', '/practices/breath-prayer', '/study', '/account']) expect(showsLeaveQuickly(p), p).toBe(false);
  });
  it('each of those pages renders the button and the history advice', () => {
    for (const f of ['src/app/[lang]/talk/page.tsx', 'src/app/[lang]/questions/[slug]/page.tsx', 'src/app/[lang]/practices/[slug]/page.tsx', 'src/app/[lang]/study/notebook/page.tsx']) {
      const src = read(f);
      expect(src, f).toMatch(/<LeaveQuickly lang=\{lang\} \/>/);
      expect(src, f).toMatch(/<LeaveQuicklyNote /);
    }
  });
  it('goes somewhere neutral, with location.replace so Back does not return', () => {
    expect(LEAVE_URL).toMatch(/^https:\/\//);
    expect(LEAVE_URL).not.toMatch(/encounter|church|jesus|bible/i);
    expect(read('src/components/leave-quickly.tsx')).toMatch(/location\.replace\(LEAVE_URL\)/);
  });
  it('Esc twice leaves; once, held, or after a menu handled it does not', () => {
    const esc = doubleEscape(800);
    expect(esc(1000)).toBe(false);
    expect(esc(1500)).toBe(true);
    expect(esc(1600)).toBe(false);
    expect(esc(3000)).toBe(false); // too slow after 1600
    const held = doubleEscape(800);
    expect(held(0)).toBe(false);
    expect(held(30, { repeat: true })).toBe(false);
    expect(held(60)).toBe(false);
    const menu = doubleEscape(800);
    expect(menu(0, { handled: true })).toBe(false);
    expect(menu(200)).toBe(false);
    expect(menu(500)).toBe(true);
  });
});
