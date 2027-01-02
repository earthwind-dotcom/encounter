'use server';

import { cleanStep, recordStep } from '@/lib/last-visited';
import { isItemKey, parseCourseKey } from '@/lib/courses';
import { clearStage, saveStage } from '@/lib/journey';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { refresh, revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDb, type Db } from '@/lib/db';
import { noteActivity, writeActivity } from '@/lib/activity';
import { afterAnswer } from '@/lib/after-answer';
import { endConnections } from '@/lib/connector/oauth';
import { TALK_TOPICS } from '@/lib/talk-topics';
import { TALK_STATUS, isPracticeDay, setDone, setPracticeDay, setTalkStatus, writeNote } from '@/lib/member-writes';
import {
  MIN_PASSWORD_LENGTH,
  SESSION_COOKIE,
  checkPassword,
  createSession,
  deleteSession,
  findUserByEmail,
  maybePurge,
  normalizeEmail,
  registerAccount,
  sessionCookieOptions,
  signupNoticeEmail,
  signupSameAnswer,
  startSession,
  throttle,
  unlinkGoogle,
  canReadTalk,
  type Role,
} from '@/lib/auth';
import { safeNext } from '@/lib/access';
import { afterSignIn, clearStep } from '@/lib/second-step-db';
import { askAgain } from '@/lib/ask-again';
import { clientIpFrom } from '@/lib/client-ip';
import { isDeleteConfirmation } from '@/lib/delete-confirm';
import { after } from 'next/server';
import { getCurrentUser } from '@/lib/session';
import { LANG_COOKIE, LANG_COOKIE_OPTIONS, isLang } from '@/lib/i18n';
import { getLang, restoreSavedLang } from '@/lib/lang';
import { appendLine, deleteStudy, getEntries, normalizePassage, resumeStudy, saveEntry, startStudy } from '@/lib/notebook';
import { studyPassage } from '@/lib/bible';
import { doneEvent } from '@/lib/measures';
import { recordMeasure } from '@/lib/measures-server';

export type FormState = { error?: string; ok?: boolean } | undefined;

/** Error messages, written in English here and shown in the reader's language. */
const ERRORS: Record<string, { es: string; pt: string }> = {
  'Tell us what to call you.': { es: 'Dinos cómo llamarte.', pt: 'Diga como devemos chamar você.' },
  'That email address does not look right.': { es: 'Ese correo no parece correcto.', pt: 'Esse e-mail não parece correto.' },
  [`Use at least ${MIN_PASSWORD_LENGTH} characters.`]: { es: `Usa al menos ${MIN_PASSWORD_LENGTH} caracteres.`, pt: `Use pelo menos ${MIN_PASSWORD_LENGTH} caracteres.` },
  'Please agree to how we handle your data.': { es: 'Por favor acepta cómo manejamos tus datos.', pt: 'Por favor, aceite como tratamos seus dados.' },
  'Too many attempts. Please wait a few minutes.': { es: 'Demasiados intentos. Espera unos minutos, por favor.', pt: 'Tentativas demais. Espere alguns minutos, por favor.' },
  'An account with that email already exists. Try signing in.': { es: 'Ya existe una cuenta con ese correo. Intenta entrar.', pt: 'Já existe uma conta com esse e-mail. Tente entrar.' },
  'That email and password do not match.': { es: 'El correo y la contraseña no coinciden.', pt: 'O e-mail e a senha não correspondem.' },
  'Leave an email or phone number so someone can reply.': { es: 'Deja un correo o un teléfono para que alguien pueda responderte.', pt: 'Deixe um e-mail ou telefone para que alguém possa responder.' },
  'Write a sentence or two, whatever you want to say.': { es: 'Escribe una o dos frases, lo que quieras decir.', pt: 'Escreva uma ou duas frases, o que quiser dizer.' },
  'Please agree to how we handle your message.': { es: 'Por favor acepta cómo manejamos tu mensaje.', pt: 'Por favor, aceite como tratamos sua mensagem.' },
  'Thanks. We have your earlier messages; please give us a little time.': { es: 'Gracias. Ya tenemos tus mensajes anteriores; danos un poco de tiempo, por favor.', pt: 'Obrigado. Já temos suas mensagens anteriores; dê-nos um pouco de tempo, por favor.' },
  'Only facilitators can start a group.': { es: 'Solo los facilitadores pueden crear un grupo.', pt: 'Só facilitadores podem criar um grupo.' },
  'Give the group a name.': { es: 'Ponle un nombre al grupo.', pt: 'Dê um nome ao grupo.' },
  'Sign in first.': { es: 'Primero entra a tu cuenta.', pt: 'Entre na sua conta primeiro.' },
  'That code doesn’t match a group. Check it with your facilitator.': { es: 'Ese código no corresponde a ningún grupo. Revísalo con tu facilitador.', pt: 'Esse código não corresponde a nenhum grupo. Confira com seu facilitador.' },
  'Only this group’s leaders can do that.': { es: 'Solo quienes dirigen este grupo pueden hacer eso.', pt: 'Só quem conduz este grupo pode fazer isso.' },
  'Only the group’s leader can change its co-leaders.': { es: 'Solo quien dirige el grupo puede cambiar a sus colíderes.', pt: 'Só quem conduz o grupo pode mudar os colíderes.' },
  'Pick a start date.': { es: 'Elige una fecha de inicio.', pt: 'Escolha uma data de início.' },
  'Finish On Its Own Terms first. Then you can join.': { es: 'Primero termina En sus propios términos. Después puedes unirte.', pt: 'Primeiro termine Nos termos dela. Depois você pode entrar.' },
  'That group isn’t open any more. Try another, or ask us about one.': { es: 'Ese grupo ya no está abierto. Prueba con otro o pregúntanos por uno.', pt: 'Esse grupo não está mais aberto. Tente outro ou pergunte para nós sobre um.' },
  'Pick a session.': { es: 'Elige una sesión.', pt: 'Escolha uma sessão.' },
  'No account uses that email yet. Ask them to make a free account first.': { es: 'Ninguna cuenta usa ese correo todavía. Pídele que primero cree una cuenta gratis.', pt: 'Nenhuma conta usa esse e-mail ainda. Peça que primeiro crie uma conta grátis.' },
  'They already lead this group.': { es: 'Esa persona ya dirige este grupo.', pt: 'Essa pessoa já conduz este grupo.' },
  'This link has expired or was already used. Ask for a new one.': { es: 'Este enlace venció o ya se usó. Pide uno nuevo.', pt: 'Este link expirou ou já foi usado. Peça um novo.' },
};

async function fail(message: string): Promise<FormState> {
  const lang = await getLang();
  return { error: lang === 'en' ? message : (ERRORS[message]?.[lang] ?? message) };
}

/** The address the brake counts against: x-real-ip or the hop our edge appended, never the spoofable leftmost. */
async function clientIp() {
  return clientIpFrom(await headers());
}

const userAgent = async () => (await headers()).get('user-agent') ?? '';

async function keepSession(token: string) {
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions());
}

// ---------- language ----------

export async function setLanguage(lang: string) {
  if (!isLang(lang)) return;
  (await cookies()).set(LANG_COOKIE, lang, LANG_COOKIE_OPTIONS);
  const user = await getCurrentUser();
  if (user) await (await getDb()).query('UPDATE users SET lang = $1 WHERE id = $2', [lang, user.id]);
  // Refresh this reader's screens only: revalidatePath('/', 'layout') would also throw away every
  // cached public page (src/lib/public-cache.ts) each time anyone changed language.
  refresh();
}

// ---------- accounts ----------

const SignUp = z.object({
  name: z.string().trim().min(1, 'Tell us what to call you.').max(80),
  email: z.email('That email address does not look right.'),
  password: z.string().min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`).max(200),
  consent: z.literal('on', { error: 'Please agree to how we handle your data.' }),
});

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const parsed = SignUp.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const ip = await clientIp();
  if (throttle.isBlocked(ip, 'signup')) return fail('Too many attempts. Please wait a few minutes.');
  const db = await getDb();
  // The language the reader is actually seeing: their choice, else their browser's (F94).
  const lang = await getLang();
  const result = await registerAccount(db, { ...parsed.data, lang }, { sameAnswer: signupSameAnswer() });
  if (result.kind === 'exists') {
    throttle.fail(ip, 'signup');
    return fail('An account with that email already exists. Try signing in.');
  }
  if (result.kind === 'exists_quiet') {
    // SIGNUP_SAME_ANSWER=1: answer as a new sign-up would and tell the owner by email, sent after
    // the response so the send time can't be measured.
    throttle.fail(ip, 'signup');
    const { owner } = result;
    after(async () => {
      const { sendEmail, siteUrl } = await import('@/lib/email');
      await sendEmail(signupNoticeEmail(owner, lang, siteUrl()));
    });
    redirect(safeNext(form.get('next')));
  }
  const token = await createSession(db, result.user.id, await userAgent());
  await keepSession(token);
  afterAnswer(() => noteActivity(db, 'sign_in_password', result.user.id));
  redirect(await afterSignIn(db, token, safeNext(form.get('next'))));
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = normalizeEmail(form.get('email'));
  const password = String(form.get('password') ?? '');
  const ip = await clientIp();
  if (throttle.isBlocked(ip, email) || throttle.accountBlocked(email)) return fail('Too many attempts. Please wait a few minutes.');
  const db = await getDb();
  await maybePurge(db); // housekeeping, at most once an hour; never blocks sign-in on failure
  const { verified, accountId } = await checkPassword(db, email, password);
  const token = verified && (await startSession(db, verified, await userAgent()));
  if (!token) {
    throttle.fail(ip, email);
    throttle.accountFail(email);
    // One row either way, after the answer: neither says whether the email has an account. Tries the brake stops
    // above aren't written, so a flood of them can't fill the record.
    afterAnswer(() => noteActivity(db, 'sign_in_refused', null, accountId));
    return fail('That email and password do not match.');
  }
  throttle.succeed(ip, email);
  await keepSession(token);
  afterAnswer(() => noteActivity(db, 'sign_in_password', verified.user.id));
  await restoreSavedLang(verified.user.lang);
  redirect(await afterSignIn(db, token, safeNext(form.get('next'))));
}

export async function signOut() {
  const jar = await cookies();
  await deleteSession(await getDb(), jar.get(SESSION_COOKIE)?.value);
  jar.delete(SESSION_COOKIE);
  redirect('/');
}

/** Renames the signed-in account: what the site calls them. */
export async function updateName(form: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect('/signin?next=/account');
  const name = String(form.get('name') ?? '').trim().replace(/\s+/g, ' ').slice(0, 80);
  if (name) await (await getDb()).query('UPDATE users SET name = $1 WHERE id = $2', [name, user.id]);
  // The header shows the name: refresh this reader's screens, not the cached public pages.
  refresh();
  redirect('/account?saved=name');
}

/** Disconnects Google from the signed-in account. Refused (silently) if it's their only way in. */
export async function unlinkGoogleAction() {
  const user = await getCurrentUser();
  if (!user) redirect('/signin');
  await askAgain('/account');
  const db = await getDb();
  if (await unlinkGoogle(db, user.id)) afterAnswer(() => noteActivity(db, 'google_disconnected', user.id));
  revalidatePath('/account');
}

/** Deletes the account and everything attached to it. Conversation requests are unlinked, not kept against the person. */
export async function deleteAccount(form: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect('/');
  // Typed confirmation, so a session left open on a shared device can't wipe it with two clicks.
  if (!isDeleteConfirmation(form.get('confirm'))) redirect('/account?delete=confirm#delete');
  await askAgain('/account?delete=open#delete');
  const db = await getDb();
  await db.query('DELETE FROM users WHERE id = $1', [user.id]);
  afterAnswer(() => noteActivity(db, 'account_deleted', user.id));
  (await cookies()).delete(SESSION_COOKIE);
  redirect('/?deleted=1');
}

// ---------- progress, notes, stage ----------

// What a progress, practice or note key may be: a registered course's prefix (src/lib/courses.ts)
// or one of the other kinds (question, library, practice, follow, leader).

export async function toggleProgress(itemKey: string, done: boolean): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user || !isItemKey(itemKey)) return false;
  const db = await getDb();
  // A lesson of a course that isn't open to this reader can't be marked done: doing one keeps the course open.
  if (done && !(await lessonIsOpen(db, user, itemKey))) return false;
  if (done) {
    const fresh = await setDone(db, user.id, itemKey, true);
    // An anonymous daily count, the first time only (unticking and ticking again isn't a second one).
    const ev = doneEvent(itemKey);
    if (fresh && ev) await recordMeasure(db, ev, itemKey, await getLang());
  } else {
    await setDone(db, user.id, itemKey, false);
  }
  revalidatePath('/account');
  return done;
}

/** False only for a lesson of one of the six courses this reader can't open (src/lib/course-access.ts). */
async function lessonIsOpen(db: Db, user: { id: number; role: string }, itemKey: string): Promise<boolean> {
  // A lesson's key can carry a sub-key (study:15/...); the number is what counts.
  const k = parseCourseKey(itemKey.split('/')[0]);
  if (k?.course !== 'study') return true;
  const [{ getLessons }, { isKindTrack }] = await Promise.all([import('@/lib/study'), import('@/lib/study-tracks')]);
  const lessons = getLessons('en');
  const part = lessons.find((l) => l.n === k.n)?.part;
  if (!isKindTrack(part)) return true;
  const [{ completedKeys }, { openCourses }] = await Promise.all([import('@/lib/learner'), import('@/lib/course-access')]);
  return (await openCourses(db, user, await completedKeys(user.id), lessons)).has(part);
}

/**
 * "I did the practice today." The day is the reader's own calendar day, sent from their device,
 * and must be within a day of the server's so nobody back-fills a streak.
 */
export async function logPractice(itemKey: string, day: string, on: boolean): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user || !isItemKey(itemKey) || !isPracticeDay(day)) return !on;
  const db = await getDb();
  // Counted once per person per day, anonymously: the first "I did it today".
  if (await setPracticeDay(db, user.id, itemKey, day, on)) await recordMeasure(db, 'practice_checkin', itemKey, await getLang());
  revalidatePath('/account');
  return on;
}

/** The step a member is reading in a lesson, for "Pick up where you left off" on their home. */
export async function saveStep(itemKey: string, step: { id: string; index: number; label: string; lang: string }): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user) return false;
  const clean = cleanStep(step);
  if (!clean) return false;
  return recordStep(await getDb(), user.id, itemKey, clean);
}

export async function saveNote(itemKey: string, body: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user || !isItemKey(itemKey)) return false;
  return writeNote(await getDb(), user.id, itemKey, body);
}

// ---------- study notebook (On Its Own Terms) ----------

/** Starts a notebook on a passage. Unknown or empty references are refused, so the reader can show it. */
export async function startStudyAction(passage: string): Promise<number | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const ref = studyPassage(normalizePassage(passage));
  if (!ref) return null;
  const study = await startStudy(await getDb(), user.id, ref);
  revalidatePath('/study', 'layout');
  return study?.id ?? null;
}

export async function resumeStudyAction(studyId: number): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user) return false;
  const ok = await resumeStudy(await getDb(), user.id, studyId);
  revalidatePath('/study', 'layout');
  return ok;
}

export async function deleteStudyAction(studyId: number): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user) return false;
  const ok = await deleteStudy(await getDb(), user.id, studyId);
  revalidatePath('/study', 'layout');
  return ok;
}

export async function saveNotebookEntry(studyId: number, field: string, body: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user) return false;
  return saveEntry(await getDb(), user.id, studyId, field, body);
}

/** Adds a line to the end of a notebook answer (the word study's "save to notebook"). */
export async function appendNotebookEntry(studyId: number, field: string, text: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user || typeof text !== 'string' || !text.trim()) return false;
  const db = await getDb();
  const existing = (await getEntries(db, user.id, studyId))[field] ?? '';
  return saveEntry(db, user.id, studyId, field, appendLine(existing, text));
}

// No revalidatePath here on purpose: it re-renders the page the picker sits on, and the session end
// card and member home drop the question once it's answered, which would unmount the panel that
// answers the choice. Those pages are dynamic, so the next visit reads the new answer anyway.
export async function setStage(stage: string) {
  const user = await getCurrentUser();
  if (!user) return;
  await saveStage(await getDb(), user.id, stage);
}

/** "I'd rather not say": deletes the answer. */
export async function clearStageAction() {
  const user = await getCurrentUser();
  if (!user) return;
  await clearStage(await getDb(), user.id);
}

// ---------- talk to someone ----------

const Talk = z.object({
  name: z.string().trim().min(1, 'Tell us what to call you.').max(80),
  contact: z.string().trim().min(3, 'Leave an email or phone number so someone can reply.').max(160),
  topic: z.enum(TALK_TOPICS).catch(''), // the form's own list; anything else is dropped, never a reason to turn a message away
  message: z.string().trim().min(1, 'Write a sentence or two, whatever you want to say.').max(5000),
  consent: z.literal('on', { error: 'Please agree to how we handle your message.' }),
  website: z.string().max(0).optional(), // honeypot: people leave it empty, bots fill it in
});

export async function requestConversation(_: FormState, form: FormData): Promise<FormState> {
  const parsed = Talk.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const ip = await clientIp();
  if (throttle.isBlocked(ip, 'talk')) return fail('Thanks. We have your earlier messages; please give us a little time.');
  throttle.fail(ip, 'talk'); // counts every request, so one IP can send at most five per 15 minutes
  const user = await getCurrentUser();
  const lang = await getLang(); // the page they wrote from, else their choice, else their browser's
  await (await getDb()).query(
    'INSERT INTO conversation_requests (user_id, name, contact, topic, message, lang) VALUES ($1, $2, $3, $4, $5, $6)',
    [user?.id ?? null, parsed.data.name, parsed.data.contact, parsed.data.topic, parsed.data.message, lang],
  );
  // Fire and forget: the person sees "sent" whether or not the alert email goes out.
  const { notifyNewTalk } = await import('@/lib/talk-notify');
  void notifyNewTalk({ topic: parsed.data.topic, lang }).catch((err) => console.error('[talk] notify failed', err));
  return { ok: true };
}

/** A row number. An action's arguments come from the browser, whatever their types say here. */
const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0 && (v as number) <= 2_147_483_647;

export async function setRequestStatus(id: number, status: 'new' | 'replied' | 'closed') {
  const user = await getCurrentUser();
  if (!canReadTalk(user) || !isId(id) || !TALK_STATUS.includes(status)) return;
  await setTalkStatus(await getDb(), id, status);
  revalidatePath('/facilitate');
}

const ROLES: readonly Role[] = ['learner', 'facilitator', 'admin'];
export async function setRole(userId: number, role: 'learner' | 'facilitator' | 'admin') {
  const user = await getCurrentUser();
  if (!user || user.role !== 'admin' || user.id === userId || !isId(userId) || !ROLES.includes(role)) return;
  await askAgain('/facilitate');
  // One transaction: a role never changes without its row in the activity record.
  await (await getDb()).tx(async (t) => {
    const changed = await t.query('UPDATE users SET role = $1 WHERE id = $2 AND role <> $1 RETURNING 1', [role, userId]);
    if (changed.length) await writeActivity(t, `role_${role}`, user.id, userId);
    if (role !== 'admin') {
      await endConnections(t, userId); // only admins may have Claude connected
      if (await clearStep(t, userId)) await writeActivity(t, 'second_step_off', user.id, userId); // nor the second step
    }
  });
  revalidatePath('/facilitate');
}

// ---------- cohorts ----------

export async function createCohortAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user || (user.role !== 'facilitator' && user.role !== 'admin')) return fail('Only facilitators can start a group.');
  const name = String(form.get('name') ?? '').trim();
  if (!name) return fail('Give the group a name.');
  const startsOn = String(form.get('starts_on') ?? '');
  const { createCohort } = await import('@/lib/cohorts');
  const { asGroupCourse } = await import('@/lib/group-course');
  await createCohort(await getDb(), name, user.id, /^\d{4}-\d{2}-\d{2}$/.test(startsOn) ? startsOn : null, asGroupCourse(form.get('course')));
  revalidatePath('/facilitate/groups');
  return { ok: true };
}

export async function joinCohortAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return fail('Sign in first.');
  const ip = await clientIp();
  if (throttle.isBlocked(ip, 'join')) return fail('Too many attempts. Please wait a few minutes.');
  const { joinCohort } = await import('@/lib/cohorts');
  const cohort = await joinCohort(await getDb(), user.id, String(form.get('code') ?? ''));
  if (!cohort) {
    throttle.fail(ip, 'join');
    return fail('That code doesn’t match a group. Check it with your facilitator.');
  }
  revalidatePath('/account');
  // From a join link (/join/CODE), go back to it: it now says "You're in" and where to start.
  if (form.get('from') === 'link') redirect(`/join/${cohort.code}?joined=1`);
  return { ok: true };
}

/** Join a group its leader has listed on one of the six courses' pages. Takes On Its Own Terms finished. */
export async function joinOpenGroupAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return fail('Sign in first.');
  const db = await getDb();
  const [{ joinOpenGroup }, { completedKeys }, { getLessons }, { basicsDone }] = await Promise.all([
    import('@/lib/cohorts'),
    import('@/lib/learner'),
    import('@/lib/study'),
    import('@/lib/study-tracks'),
  ]);
  if (!basicsDone(getLessons('en'), await completedKeys(user.id))) return fail('Finish On Its Own Terms first. Then you can join.');
  const cohort = await joinOpenGroup(db, user.id, Number(form.get('group')));
  if (!cohort) return fail('That group isn’t open any more. Try another, or ask us about one.');
  revalidatePath('/account');
  redirect(safeNext(form.get('return')));
}

/** Leaves the group; `posts=delete` (the leave page's choice) also deletes what the person wrote in its forum. */
export async function leaveCohortAction(cohortId: number, form?: FormData) {
  const user = await getCurrentUser();
  if (!user) return;
  const { leaveGroup } = await import('@/lib/forum');
  await leaveGroup(await getDb(), user.id, cohortId, form?.get('posts') === 'delete');
  revalidatePath('/account');
  if (form?.has('posts')) redirect('/account?left=1#group');
}

export async function archiveCohortAction(cohortId: number, archived: boolean) {
  const user = await getCurrentUser();
  if (!user) return;
  const { canManageCohort } = await import('@/lib/cohorts');
  const db = await getDb();
  if (!(await canManageCohort(db, user, cohortId))) return;
  await db.query('UPDATE cohorts SET archived = $1 WHERE id = $2', [archived, cohortId]);
  revalidatePath('/facilitate/groups');
}

/** The group's leader (or an admin) switches the course it runs. Members' own progress is untouched. */
export async function setCohortCourseAction(cohortId: number, form: FormData) {
  const user = await getCurrentUser();
  if (!user) return;
  const { canManageCohort, setCohortCourse } = await import('@/lib/cohorts');
  const { isGroupCourse } = await import('@/lib/group-course');
  const course = form.get('course');
  if (!isGroupCourse(course)) return;
  const db = await getDb();
  if (!(await canManageCohort(db, user, cohortId))) return;
  await setCohortCourse(db, cohortId, course);
  revalidatePath('/facilitate/groups');
  revalidatePath(`/facilitate/groups/${cohortId}/week`);
}

// ---------- group leaders' tools (schedule, register, co-leaders, members, code) ----------
// Every check of who may do what lives in src/lib/cohorts.ts (groupRole), tested in tests/groups.test.ts.

async function groupDone(cohortId: number, r: import('@/lib/cohorts').GroupResult): Promise<FormState> {
  if ('error' in r) return fail(r.error);
  revalidatePath('/facilitate/groups');
  revalidatePath(`/facilitate/groups/${cohortId}`);
  return { ok: true };
}

async function leaderContext() {
  const user = await getCurrentUser();
  return user ? { user, db: await getDb(), lib: await import('@/lib/cohorts') } : null;
}

export async function scheduleAction(cohortId: number, _: FormState, form: FormData): Promise<FormState> {
  const c = await leaderContext();
  if (!c) return fail('Sign in first.');
  const startsOn = String(form.get('starts_on') ?? '').trim();
  const wd = String(form.get('weekday') ?? '');
  return groupDone(
    cohortId,
    await c.lib.setSchedule(c.db, c.user, cohortId, {
      startsOn: startsOn || null,
      weekday: /^[0-6]$/.test(wd) ? Number(wd) : null,
      meetsAt: String(form.get('meets_at') ?? '').trim() || null,
      place: String(form.get('place') ?? ''),
    }),
  );
}

export async function skipWeekAction(cohortId: number, date: string, skip: boolean): Promise<FormState> {
  const c = await leaderContext();
  if (!c) return fail('Sign in first.');
  return groupDone(cohortId, await c.lib.setSkip(c.db, c.user, cohortId, date, skip));
}

export async function attendanceAction(cohortId: number, _: FormState, form: FormData): Promise<FormState> {
  const c = await leaderContext();
  if (!c) return fail('Sign in first.');
  // The register is kept by meeting number: meeting N is the Nth session or lesson of the group's course.
  const { groupUnits } = await import('@/lib/group-units');
  const cohort = await c.lib.getCohort(c.db, cohortId);
  const count = cohort ? groupUnits(cohort.course, 'en').length : 0;
  const present = form.getAll('present').map(Number).filter(Number.isInteger);
  return groupDone(cohortId, await c.lib.recordAttendance(c.db, c.user, cohortId, Number(form.get('session_n')), present, count));
}

export async function removeMemberAction(cohortId: number, userId: number): Promise<FormState> {
  const c = await leaderContext();
  if (!c) return fail('Sign in first.');
  return groupDone(cohortId, await c.lib.removeMember(c.db, c.user, cohortId, userId));
}

/** List a group on its course's page, or take it off (its leader or an admin). */
export async function openToJoinAction(cohortId: number, open: boolean): Promise<FormState> {
  const c = await leaderContext();
  if (!c) return fail('Sign in first.');
  return groupDone(cohortId, await c.lib.setOpenToJoin(c.db, c.user, cohortId, open === true));
}

export async function newCodeAction(cohortId: number): Promise<FormState> {
  const c = await leaderContext();
  if (!c) return fail('Sign in first.');
  return groupDone(cohortId, await c.lib.regenerateCode(c.db, c.user, cohortId));
}

export async function addCoLeaderAction(cohortId: number, _: FormState, form: FormData): Promise<FormState> {
  const c = await leaderContext();
  if (!c) return fail('Sign in first.');
  // The answer says whether an account exists, so the same brake as sign-in applies.
  const ip = await clientIp();
  if (throttle.isBlocked(ip, 'coleader')) return fail('Too many attempts. Please wait a few minutes.');
  const r = await c.lib.addCoLeader(c.db, c.user, cohortId, String(form.get('email') ?? ''));
  if ('error' in r && r.error.startsWith('No account')) throttle.fail(ip, 'coleader');
  return groupDone(cohortId, r);
}

export async function removeCoLeaderAction(cohortId: number, userId: number): Promise<FormState> {
  const c = await leaderContext();
  if (!c) return fail('Sign in first.');
  const r = await c.lib.removeCoLeader(c.db, c.user, cohortId, userId);
  // A co-leader who steps down can no longer see the group: send them back to their page.
  if ('ok' in r && userId === c.user.id && !(await c.lib.groupRole(c.db, c.user, cohortId))) redirect('/');
  return groupDone(cohortId, r);
}

// ---------- password reset ----------

const RESET_MAIL = {
  subject: { en: 'Choose a new password', es: 'Elige una contraseña nueva', pt: 'Escolha uma nova senha' },
  body: {
    en: 'Hi {name},\n\nSomeone (hopefully you) asked to reset the password for your Encounter account. The link below works once, for the next hour.\n\nIf it wasn’t you, ignore this email and nothing changes.',
    es: 'Hola, {name}:\n\nAlguien (ojalá tú) pidió restablecer la contraseña de tu cuenta de Encounter. El enlace de abajo funciona una sola vez, durante la próxima hora.\n\nSi no fuiste tú, ignora este correo y nada cambia.',
    pt: 'Olá, {name}:\n\nAlguém (esperamos que você) pediu para redefinir a senha da sua conta no Encounter. O link abaixo funciona uma vez, durante a próxima hora.\n\nSe não foi você, ignore este e-mail e nada muda.',
  },
  button: { en: 'Choose a new password', es: 'Elegir contraseña nueva', pt: 'Escolher nova senha' },
};

/**
 * "Forgot your password?": always answers the same way, whether or not the address has an
 * account, so the form can't be used to find out who uses Encounter.
 */
export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const email = normalizeEmail(String(form.get('email') ?? ''));
  if (!z.email().safeParse(email).success) return fail('That email address does not look right.');
  const ip = await clientIp();
  if (throttle.isBlocked(ip, 'forgot')) return fail('Too many attempts. Please wait a few minutes.');
  throttle.fail(ip, 'forgot'); // every request counts toward the limit, found or not
  const db = await getDb();
  const user = await findUserByEmail(db, email);
  // One inbox gets at most twenty an hour, wherever they're asked from. Upper case: sign-in counts under the lower-cased email.
  const inbox = `FORGOT:${email}`;
  if (!user || throttle.accountBlocked(inbox)) return { ok: true };
  throttle.accountFail(inbox);
  // The language of the page they asked from: they are reading it right now. The account's saved
  // language can be stale (e.g. set while browsing in another language).
  const lang = await getLang();
  // After the answer, so how long it takes says nothing about who has an account.
  after(async () => {
    const { createPasswordReset, EMAILED_RESET_HOURS } = await import('@/lib/auth');
    const { sendEmail, siteUrl } = await import('@/lib/email');
    const token = await createPasswordReset(db, user.id, null, EMAILED_RESET_HOURS);
    await sendEmail({
      to: user.email,
      subject: RESET_MAIL.subject[lang],
      text: RESET_MAIL.body[lang].replace('{name}', user.name),
      action: { label: RESET_MAIL.button[lang], href: `${siteUrl()}/reset/${token}` },
    });
  });
  return { ok: true };
}

// ---------- password reset (admin-issued link) ----------

export async function issueResetLink(userId: number): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user || user.role !== 'admin' || !isId(userId)) return null;
  await askAgain('/facilitate');
  const { createPasswordReset } = await import('@/lib/auth');
  const token = await (await getDb()).tx(async (t) => {
    await writeActivity(t, 'reset_link_made', user.id, userId);
    return createPasswordReset(t, userId, user.id);
  });
  return `/reset/${token}`;
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  const token = String(form.get('token') ?? '');
  const password = String(form.get('password') ?? '');
  if (password.length < MIN_PASSWORD_LENGTH || password.length > 200) return fail(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
  const ip = await clientIp();
  if (throttle.isBlocked(ip, 'reset')) return fail('Too many attempts. Please wait a few minutes.');
  const { setPasswordWithReset } = await import('@/lib/auth');
  const db = await getDb();
  const verified = await setPasswordWithReset(db, token, password);
  const session = verified && (await startSession(db, verified, await userAgent()));
  if (!session) {
    throttle.fail(ip, 'reset');
    return fail('This link has expired or was already used. Ask for a new one.');
  }
  await keepSession(session);
  afterAnswer(async () => {
    await noteActivity(db, 'password_reset', verified.user.id);
    if (verified.googleRemoved) await noteActivity(db, 'google_disconnected', verified.user.id);
  });
  redirect(await afterSignIn(db, session, '/'));
}
