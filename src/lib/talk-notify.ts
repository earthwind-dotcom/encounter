import 'server-only';
import { sendEmail, siteUrl, type Email } from './email';

const TOPIC: Record<string, string> = {
  '': 'just want to talk',
  question: 'a question',
  follow: 'thinks they want to follow Jesus',
  church: 'finding a church or a group',
  hurt: 'something painful',
  course: 'joining or running the course',
};

/** Who is told a message arrived: TALK_NOTIFY_EMAILS, else the admins. */
export const talkNotifyRecipients = (env: NodeJS.ProcessEnv = process.env): string[] =>
  (env.TALK_NOTIFY_EMAILS || env.ADMIN_EMAILS || '').split(',').map((s) => s.trim()).filter(Boolean);

/**
 * Tell the people who answer Talk that a message is waiting. Only the topic and language go in
 * the email, never the name, contact or message: those stay in the app.
 */
export async function notifyNewTalk(
  { topic, lang }: { topic: string; lang: string },
  send: (e: Email) => Promise<{ sent: boolean }> = sendEmail,
  env: NodeJS.ProcessEnv = process.env,
): Promise<number> {
  const to = talkNotifyRecipients(env);
  const about = TOPIC[topic] ?? 'other';
  const urgent = topic === 'hurt' || topic === 'follow';
  const subject = `${urgent ? 'Please check soon: ' : ''}a new Encounter message (${about})`;
  const text = [
    'A new message is waiting on the facilitator desk.',
    `Topic: ${about}\nLanguage: ${lang.toUpperCase()}`,
    'The message itself stays in the app. It is not in this email.',
  ].join('\n\n');
  let sent = 0;
  for (const addr of to) {
    await send({ to: addr, subject, text, action: { label: 'Open the desk', href: `${siteUrl()}/facilitate` } });
    sent++;
  }
  return sent;
}
