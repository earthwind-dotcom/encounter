'use server';

import { cookies, headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { noteActivity } from '@/lib/activity';
import { afterAnswer } from '@/lib/after-answer';
import { askAgain, sessionToken } from '@/lib/ask-again';
import { safeNext } from '@/lib/access';
import { SESSION_COOKIE, sessionCookieOptions, throttle, type User } from '@/lib/auth';
import { clientIpFrom } from '@/lib/client-ip';
import { getDb } from '@/lib/db';
import { pick } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { readTyped, RECENT_MINUTES_AWAY, stepHref, STEP_SETUP_PATH } from '@/lib/second-step';
import { enterCode, enterPassword, finishSetup, replaceRecoveryCodes, startSetup, turnOff } from '@/lib/second-step-db';
import { getCurrentUser } from '@/lib/session';
import { STEP } from '@/lib/step-copy';

/** The second sign-in step (src/lib/second-step.ts): doing it, and setting it up. */
export type StepState = { error?: string; codes?: string[] } | undefined;

const say = async (k: keyof typeof STEP): Promise<StepState> => ({ error: pick(STEP[k], await getLang()) });
const keep = async (token: string) => void (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions());

/** /second-step: a code from the app, a recovery code, or (without the second step) the password again. */
export async function confirmItsYouAction(_: StepState, form: FormData): Promise<StepState> {
  const user = await getCurrentUser();
  const token = await sessionToken();
  if (!user || !token) redirect('/signin');
  const db = await getDb();
  const next = safeNext(form.get('next'));
  const ip = clientIpFrom(await headers());

  if (form.has('password')) {
    // The same limits as signing in, and the same row when it's refused.
    if (throttle.isBlocked(ip, user.email) || throttle.accountBlocked(user.email)) return say('tooMany');
    const r = await enterPassword(db, token, String(form.get('password')).slice(0, 200));
    if (!r.ok) {
      if (r.why === 'signed_out') redirect('/signin');
      throttle.fail(ip, user.email);
      throttle.accountFail(user.email);
      afterAnswer(() => noteActivity(db, 'sign_in_refused', null, user.id));
      return say('wrongPassword');
    }
    throttle.succeed(ip, user.email);
    await keep(r.token);
    redirect(next);
  }

  const typed = form.get('code');
  const read = readTyped(typed);
  const recovery = form.has('recovery') || (!!read && 'recovery' in read);
  // App codes are counted in the database, for the account; checking a recovery code is slow work, so that is counted here.
  const key = `step:${user.id}`;
  if (recovery && throttle.isBlocked(ip, key)) return say('tooMany');
  const r = read && (await enterCode(db, token, typed));
  if (!r || !r.ok) {
    if (r?.why === 'signed_out') redirect('/signin');
    if (r?.why === 'locked') return say('locked');
    if (r?.why === 'unavailable') return say('cantCheck');
    // Only a real try is counted or written down: not something that couldn't be a code, nor an account without the step.
    const tried = r?.why === 'wrong';
    if (tried && recovery) throttle.fail(ip, key);
    if (tried) afterAnswer(() => noteActivity(db, 'second_step_refused', null, user.id));
    return say(recovery ? 'wrongRecovery' : 'wrongCode');
  }
  await keep(r.token);
  afterAnswer(() => noteActivity(db, r.recovery ? 'recovery_code_used' : 'second_step_passed', user.id));
  redirect(r.recovery ? `${STEP_SETUP_PATH}?recovered=1&next=${encodeURIComponent(next)}` : next);
}

/** An admin who may change the step: done with it, or asked by this server to set it up. */
async function admin(): Promise<User | null> {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  if (user.step === 'enter') redirect(stepHref('enter', STEP_SETUP_PATH));
  return user.role === 'admin' || user.step === 'setup' ? user : null;
}

/** A new QR code, for the first phone or the next one. */
export async function startSecondStepAction(): Promise<void> {
  const user = await admin();
  if (!user) return;
  await askAgain(STEP_SETUP_PATH);
  await startSetup(await getDb(), user.id);
  revalidatePath(STEP_SETUP_PATH);
}

/** The first code turns it on. The recovery codes are in the answer, and nowhere else. */
export async function finishSecondStepAction(_: StepState, form: FormData): Promise<StepState> {
  const user = await admin();
  const token = await sessionToken();
  if (!user || !token) return undefined;
  await askAgain(STEP_SETUP_PATH, RECENT_MINUTES_AWAY);
  const done = await finishSetup(await getDb(), token, form.get('code'));
  if (!done) return say('setupWrong');
  await keep(done.token);
  return { codes: done.codes };
}

export async function newRecoveryCodesAction(): Promise<StepState> {
  const user = await admin();
  if (!user) return undefined;
  await askAgain(STEP_SETUP_PATH);
  const codes = await replaceRecoveryCodes(await getDb(), user.id);
  revalidatePath(STEP_SETUP_PATH);
  return codes ? { codes } : undefined;
}

export async function turnOffSecondStepAction(): Promise<void> {
  const user = await admin();
  if (!user) return;
  await askAgain(STEP_SETUP_PATH);
  await turnOff(await getDb(), user.id);
  revalidatePath(STEP_SETUP_PATH);
}
