import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ASK_ABOUT_GROUP, GROUP_PRIVACY, firstName, joinPath, joinUrl, shortJoinUrl } from '@/lib/join';
import { isPublic, signupHref, unlockCopy } from '@/lib/access';

describe('group join links', () => {
  it('build one link for the QR code, the card and sign-up', () => {
    expect(joinPath('ABC234')).toBe('/join/ABC234');
    expect(joinUrl('https://encounter.understaffed.tech/', 'ABC234')).toBe('https://encounter.understaffed.tech/join/ABC234');
    expect(shortJoinUrl('https://encounter.understaffed.tech', 'ABC234')).toBe('encounter.understaffed.tech/join/ABC234');
    expect(signupHref(joinPath('ABC234'))).toBe('/signup?next=%2Fjoin%2FABC234');
  });

  it('are open to anyone, and sign-up names the group step and links back', () => {
    expect(isPublic('/join/ABC234')).toBe(true);
    expect(unlockCopy('/join/ABC234', 'en')).toEqual({ heading: 'Make your free account, then join your group', back: { href: '/join/ABC234', label: 'Back to the invitation' } });
    expect(unlockCopy('/join/ABC234', 'es')?.heading).toBe('Crea tu cuenta gratis y luego únete a tu grupo');
    expect(unlockCopy('/join/ABC234', 'pt')?.back?.label).toBe('Voltar para o convite');
  });

  it('show a leader by first name only', () => {
    expect(firstName('Maria de la Cruz')).toBe('Maria');
    expect(firstName('  Irwin  ')).toBe('Irwin');
    expect(firstName(null)).toBe('');
  });

  it('use the privacy notice’s own sentence, in all three languages', () => {
    const privacy = readFileSync('src/app/[lang]/privacy/page.tsx', 'utf8');
    expect(privacy).toContain('groupP: GROUP_PRIVACY');
    for (const s of Object.values(GROUP_PRIVACY)) expect(s.length).toBeGreaterThan(80);
    expect(GROUP_PRIVACY.en).toMatch(/Not your notes/);
  });

  it('send "ask us about a group" to Talk with the church topic chosen', () => {
    expect(ASK_ABOUT_GROUP).toBe('/talk?topic=church');
    for (const f of ['src/app/[lang]/course/page.tsx', 'src/app/[lang]/course/[n]/page.tsx']) expect(readFileSync(f, 'utf8')).toMatch(/href(=\{|: )(lhref\(lang, )?ASK_ABOUT_GROUP/);
    expect(readFileSync('src/app/[lang]/course/[n]/page.tsx', 'utf8')).not.toContain('Ask us about one near you');
  });
});
