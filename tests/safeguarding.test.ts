import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as S from '@/lib/safeguarding';
import { isPublic } from '@/lib/access';
import { LANGS } from '@/lib/i18n';

const read = (f: string) => readFileSync(f, 'utf8');

/** Every Record<Lang,string> the module exports, flattened. */
function allCopy(): Record<string, string>[] {
  const out: Record<string, string>[] = [];
  const walk = (v: unknown) => {
    if (!v || typeof v !== 'object') return;
    if ('en' in v && 'es' in v && 'pt' in v && typeof (v as Record<string, unknown>).en === 'string') {
      out.push(v as Record<string, string>);
      return;
    }
    for (const x of Object.values(v)) walk(x);
  };
  for (const v of Object.values(S)) walk(typeof v === 'function' ? [(v as (t: S.TalkReaders) => unknown)('facilitators'), (v as (t: S.TalkReaders) => unknown)('admins')] : v);
  return out;
}

describe('the safeguarding page tells the truth about the code', () => {
  it('says who reads Talk the way the code decides it', () => {
    // PR #36 adds canReadTalk (admin-only). When it lands, flip TALK_READ_BY to 'admins'.
    const auth = read('src/lib/auth.ts');
    const adminOnly = /export const canReadTalk = \(user[^)]*\) => user\?\.role === 'admin';/.test(auth);
    expect(S.TALK_READ_BY).toBe(adminOnly ? 'admins' : 'facilitators');
    if (!adminOnly) {
      // Today: the desk with the inbox only needs the facilitator role, and so does marking a message.
      expect(read('src/app/[lang]/facilitate/page.tsx')).toContain('requireFacilitator()');
      expect(read('src/app/actions.ts')).toMatch(/setRequestStatus[\s\S]{0,200}user\.role !== 'facilitator' && user\.role !== 'admin'/);
    }
  });

  it('keeps notes private to their owner, for every reader', () => {
    for (const t of ['facilitators', 'admins'] as const) {
      const notes = S.accessRows(t).find((r) => r.key === 'notes')!;
      expect(notes.cells).toEqual({ you: 'yes', leader: 'no', facilitators: 'no', admins: 'no' });
    }
  });

  it('matches the group privacy sentence: the leader sees names and sessions done, other facilitators don’t', () => {
    const group = S.accessRows().find((r) => r.key === 'group')!;
    expect(group.cells.leader).toBe('yes');
    expect(group.cells.facilitators).toBe('no');
  });

  it('hides Talk from group leaders once the inbox is admin-only', () => {
    const talk = S.accessRows('admins').find((r) => r.key === 'talk')!;
    expect(talk.cells).toEqual({ you: 'yes', leader: 'no', facilitators: 'no', admins: 'yes' });
    const today = S.accessRows('facilitators').find((r) => r.key === 'talk')!;
    expect(today.cells.leader).toBe('yes');
  });

  it('warns people with a concern about a leader off Talk while leaders can read it', () => {
    expect(S.leaderRoutes('facilitators')[0].body.en).toMatch(/facilitators can also see/);
    expect(S.leaderRoutes('admins')[0].body.en).toMatch(/never group leaders/);
    expect(S.leaderRoutes().some((r) => r.href === '/you')).toBe(true);
  });
});

describe('the safeguarding copy', () => {
  const copy = allCopy();
  it('is in all three languages', () => {
    expect(copy.length).toBeGreaterThan(40);
    for (const rec of copy) for (const l of LANGS) expect(rec[l]?.trim(), JSON.stringify(rec.en)).toBeTruthy();
  });
  it('has no em dashes', () => {
    for (const rec of copy) for (const l of LANGS) expect(rec[l]).not.toMatch(/—/);
  });
  it('adds no phone numbers (crisis numbers live with the Talk page)', () => {
    for (const rec of copy) for (const l of LANGS) expect(rec[l], rec.en).not.toMatch(/\d{3}/);
  });
  it('makes no promise the law might not let us keep', () => {
    for (const rec of copy) expect(rec.en).not.toMatch(/\b(always keep|never report|guarantee|confidential no matter)\b/i);
  });
});

describe('the way in', () => {
  it('is public', () => {
    expect(isPublic(S.SAFEGUARDING_PATH)).toBe(true);
  });
  it('is linked from the footer, Talk, Privacy, the join page and the facilitator desk', () => {
    for (const f of ['src/components/site-footer.tsx', 'src/app/[lang]/talk/page.tsx', 'src/app/[lang]/privacy/page.tsx', 'src/app/[lang]/join/[code]/page.tsx', 'src/app/[lang]/facilitate/page.tsx']) {
      expect(read(f), f).toContain('SAFEGUARDING_PATH');
    }
    expect(read('src/app/sitemap.ts')).toContain("'/safeguarding'");
  });
  it('is in the group night kit, in every language the kit has', () => {
    for (const f of ['group-kit.md', 'group-kit.es.md', 'group-kit.pt.md']) {
      const kit = read(`content/course/${f}`);
      expect(kit, f).toContain('(/safeguarding)');
      expect(kit, f).not.toMatch(/—/);
    }
  });
});
