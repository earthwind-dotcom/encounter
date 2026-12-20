import 'server-only';
import { sendEmail, siteUrl, type Email } from './email';
import { talkNotifyRecipients } from './talk-notify';

export const REPORTS_HREF = '/facilitate/forum-reports';

/**
 * Tell the admins a forum post was reported: the same people who are told about Talk. Only a link:
 * no names, no group, no reason and nothing anyone wrote. Those stay in the app.
 */
export async function notifyForumReport(send: (e: Email) => Promise<{ sent: boolean }> = sendEmail, env: NodeJS.ProcessEnv = process.env): Promise<number> {
  const to = talkNotifyRecipients(env);
  const text = 'Someone reported a post in a group’s forum. The report, the post and who is involved stay in the app. They are not in this email.';
  for (const addr of to) await send({ to: addr, subject: 'Please check soon: a forum post was reported', text, action: { label: 'Open the reports', href: `${siteUrl()}${REPORTS_HREF}` } });
  return to.length;
}
