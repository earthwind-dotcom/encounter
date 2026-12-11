import { describe, expect, it, vi } from 'vitest';
import { CRISIS } from '@/lib/crisis';
import { canReadTalk, canFacilitate } from '@/lib/auth';
import { notifyNewTalk, talkNotifyRecipients } from '@/lib/talk-notify';
import { createTestDb } from '@/lib/db';
import { readFileSync } from 'node:fs';

const env = (e: Record<string, string>) => e as unknown as NodeJS.ProcessEnv;
const numbers = (lang: keyof typeof CRISIS) => CRISIS[lang].lines.map((l) => l.number).join(' ');

describe('crisis help on /talk', () => {
  it('names the right lines in every language', () => {
    expect(numbers('en')).toContain('988');
    expect(numbers('en')).toContain('911');
    expect(numbers('es')).toContain('800 911 2000');
    expect(numbers('es')).toContain('911');
    expect(numbers('es')).toContain('988');
    expect(numbers('pt')).toContain('188');
    for (const c of Object.values(CRISIS)) for (const l of c.lines) expect(l.tel).toMatch(/^\d+$/);
  });
  it('renders above the form, so help shows before anyone writes', () => {
    const page = readFileSync('src/app/[lang]/talk/page.tsx', 'utf8');
    expect(page.indexOf('<CrisisHelp')).toBeGreaterThan(0);
    expect(page.indexOf('<CrisisHelp')).toBeLessThan(page.indexOf('<TalkForm'));
  });
});

describe('who reads Talk messages', () => {
  it('admins only: a facilitator can run groups but not read the inbox', () => {
    expect(canReadTalk({ role: 'admin' })).toBe(true);
    expect(canReadTalk({ role: 'facilitator' })).toBe(false);
    expect(canFacilitate({ role: 'facilitator' })).toBe(true);
    expect(canReadTalk({ role: 'learner' })).toBe(false);
    expect(canReadTalk(null)).toBe(false);
  });
});

describe('new-message alert', () => {
  it('emails each recipient once, with topic and language only', async () => {
    const send = vi.fn(async () => ({ sent: true }));
    const n = await notifyNewTalk({ topic: 'hurt', lang: 'es' }, send, env({ TALK_NOTIFY_EMAILS: 'a@example.com' }));
    expect(n).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
    const [mail] = send.mock.calls[0] as unknown as [{ to: string; subject: string; text: string }];
    expect(mail.to).toBe('a@example.com');
    expect(mail.subject).toMatch(/check soon/i);
    expect(mail.text).toContain('something painful');
    expect(mail.text).toContain('ES');
  });
  it('falls back to the admins, and sends nothing when nobody is set', async () => {
    expect(talkNotifyRecipients(env({ ADMIN_EMAILS: 'x@example.com, y@example.com' }))).toEqual(['x@example.com', 'y@example.com']);
    const send = vi.fn(async () => ({ sent: true }));
    expect(await notifyNewTalk({ topic: '', lang: 'en' }, send, env({}))).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('replied_at', () => {
  it('exists after migrations', async () => {
    const db = await createTestDb();
    await db.query("INSERT INTO conversation_requests (name, contact, message) VALUES ('a', 'b', 'c')");
    const [row] = await db.query<{ replied_at: Date | null }>('SELECT replied_at FROM conversation_requests');
    expect(row.replied_at).toBeNull();
  });
});
