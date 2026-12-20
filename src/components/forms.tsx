'use client';

import Link from 'next/link';
import { CheckCircle2, Send } from 'lucide-react';
import { useActionState, useEffect, useId, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { requestConversation, requestPasswordReset, signIn, signUp, type FormState } from '@/app/actions';
import type { Lang } from '@/lib/i18n';
import { lhref } from '@/lib/lang-url';
import type { TalkTopic } from '@/lib/talk-topics';

const COPY = {
  email: { en: 'Email', es: 'Correo', pt: 'E-mail' },
  password: { en: 'Password', es: 'Contraseña', pt: 'Senha' },
  signIn: { en: 'Sign in', es: 'Entrar', pt: 'Entrar' },
  signingIn: { en: 'Signing in…', es: 'Entrando…', pt: 'Entrando…' },
  newHere: { en: 'New here?', es: '¿Eres nuevo?', pt: 'É novo aqui?' },
  createOne: { en: 'Create free account', es: 'Crear cuenta gratis', pt: 'Criar conta grátis' },
  noNeed: { en: 'It’s free.', es: 'Es gratis.', pt: 'É grátis.' },
  forgot: { en: 'Forgot your password?', es: '¿Olvidaste tu contraseña?', pt: 'Esqueceu a senha?' },
  tellUs: { en: 'Tell us', es: 'Avísanos', pt: 'Avise-nos' },
  resetIt: { en: 'Reset it by email', es: 'Restablécela por correo', pt: 'Redefina por e-mail' },
  sendLink: { en: 'Email me a link', es: 'Envíame un enlace', pt: 'Envie-me um link' },
  checkInbox: { en: 'Check your inbox.', es: 'Revisa tu correo.', pt: 'Confira seu e-mail.' },
  checkInboxBody: {
    en: 'If that address has an Encounter account, a link to choose a new password is on its way. It works once, for an hour. Nothing there after a few minutes? Check spam, or try again.',
    es: 'Si ese correo tiene una cuenta en Encounter, va en camino un enlace para elegir una contraseña nueva. Funciona una vez, durante una hora. ¿No llega en unos minutos? Revisa el spam o inténtalo de nuevo.',
    pt: 'Se esse e-mail tem uma conta no Encounter, um link para escolher uma nova senha está a caminho. Funciona uma vez, por uma hora. Não chegou em alguns minutos? Confira o spam ou tente de novo.',
  },
  backToSignIn: { en: 'Back to sign in', es: 'Volver a entrar', pt: 'Voltar para entrar' },
  forgotRest: { en: 'and we’ll send you a link to choose a new one.', es: 'y te enviaremos un enlace para elegir una nueva.', pt: 'e enviaremos um link para escolher uma nova.' },
  callYou: { en: 'What should we call you?', es: '¿Cómo te llamamos?', pt: 'Como devemos chamar você?' },
  pw10: { en: 'Password (10+ characters)', es: 'Contraseña (10 caracteres o más)', pt: 'Senha (10 caracteres ou mais)' },
  agreeData: { en: 'I agree to how Encounter handles my data, as set out in the', es: 'Acepto cómo Encounter maneja mis datos, según el', pt: 'Concordo com a forma como o Encounter trata meus dados, conforme o' },
  privacyNotice: { en: 'privacy notice', es: 'aviso de privacidad', pt: 'aviso de privacidade' },
  notesPrivate: { en: 'Your notes are private to you.', es: 'Tus notas son privadas.', pt: 'Suas notas são privadas.' },
  create: { en: 'Create free account', es: 'Crear cuenta gratis', pt: 'Criar conta grátis' },
  creating: { en: 'Creating…', es: 'Creando…', pt: 'Criando…' },
  haveOne: { en: 'Already have one?', es: '¿Ya tienes una?', pt: 'Já tem uma?' },
  thanks: { en: 'Thank you. Irwin will read this himself and usually replies within about 24 hours.', es: 'Gracias. Irwin lo va a leer él mismo y normalmente responde en unas 24 horas.', pt: 'Obrigado. O Irwin vai ler pessoalmente e normalmente responde em cerca de 24 horas.' },
  danger: {
    en: 'If you’re in danger or thinking about ending your life, please don’t wait for us: call or text your local emergency number, or 988 in the United States.',
    es: 'Si estás en peligro o pensando en quitarte la vida, por favor no esperes nuestra respuesta: llama a tu número local de emergencias (911 en México), o al 988 en Estados Unidos.',
    pt: 'Se você está em perigo ou pensando em tirar a própria vida, não espere por nós: ligue para o número de emergência local, ou para o CVV (188) no Brasil.',
  },
  yourName: { en: 'Your name (or what we should call you)', es: 'Tu nombre (o cómo te llamamos)', pt: 'Seu nome (ou como devemos chamar você)' },
  contact: { en: 'Email or phone, so we can reply', es: 'Correo o teléfono, para poder responderte', pt: 'E-mail ou telefone, para podermos responder' },
  about: { en: 'What’s it about? (optional)', es: '¿De qué se trata? (opcional)', pt: 'Sobre o que é? (opcional)' },
  message: { en: 'Your message', es: 'Tu mensaje', pt: 'Sua mensagem' },
  agreeMsg: { en: 'I agree that Encounter can store this message to reply to me, as set out in the', es: 'Acepto que Encounter guarde este mensaje para responderme, según el', pt: 'Concordo que o Encounter guarde esta mensagem para me responder, conforme o' },
  send: { en: 'Send', es: 'Enviar', pt: 'Enviar' },
  sending: { en: 'Sending…', es: 'Enviando…', pt: 'Enviando…' },
  leaveEmpty: { en: 'Leave this empty', es: 'Deja esto vacío', pt: 'Deixe isto vazio' },
} satisfies Record<string, Record<Lang, string>>;

const TOPICS: [TalkTopic, Record<Lang, string>][] = [
  ['', { en: 'Just want to talk', es: 'Solo quiero platicar', pt: 'Só quero conversar' }],
  ['question', { en: 'A question I can’t get past', es: 'Una pregunta que no logro superar', pt: 'Uma pergunta que não consigo superar' }],
  ['follow', { en: 'I think I want to follow Jesus', es: 'Creo que quiero seguir a Jesús', pt: 'Acho que quero seguir Jesus' }],
  ['church', { en: 'Finding a church or a group', es: 'Encontrar una iglesia o un grupo', pt: 'Encontrar uma igreja ou um grupo' }],
  ['hurt', { en: 'Something painful', es: 'Algo doloroso', pt: 'Algo doloroso' }],
  ['course', { en: 'Joining or running the course', es: 'Unirme al curso o dirigirlo', pt: 'Participar ou conduzir o curso' }],
];

type Action = (prev: FormState, data: FormData) => Promise<FormState>;

/**
 * useActionState for these forms, plus: React resets a form after its action runs, which would wipe
 * what someone typed when the server says no. On an error we keep every field except passwords and
 * remount the inputs with those values, then move focus to the error so it's read out.
 */
function useKeptForm(serverAction: Action) {
  const [kept, setKept] = useState<Record<string, string>>({});
  const [round, setRound] = useState(0);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, data) => {
    const res = await serverAction(prev, data);
    if (res?.error) {
      setKept(Object.fromEntries([...data.entries()].filter(([k, v]) => typeof v === 'string' && !/password/i.test(k)) as [string, string][]));
      setRound((r) => r + 1);
    }
    return res;
  }, undefined);
  const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state?.error) alert.current?.focus();
  }, [state, round]);
  const v = (name: string, fallback = '') => kept[name] ?? fallback;
  // The error is tied to every field (aria-describedby), so moving back to a field after a failed
  // submit still says what went wrong (F185, without changing how the form behaves).
  const errId = useId();
  const describe = state?.error ? errId : undefined;
  const error = state?.error ? <p ref={alert} id={errId} tabIndex={-1} className="error" role="alert">{state.error}</p> : null;
  return { state, action, pending, v, round, error, describe, checked: (name: string) => kept[name] === 'on' };
}

export function SignInForm({ next, lang }: { next: string; lang: Lang }) {
  const c = (k: keyof typeof COPY) => COPY[k][lang];
  const { action, pending, v, round, error, describe } = useKeptForm(signIn);
  return (
    <form action={action} className="mt-8 lg:mt-0" key={round}>
      <input type="hidden" name="next" value={next} />
      <label className="field"><span>{c('email')}</span><input aria-describedby={describe} className="input" name="email" type="email" autoComplete="email" required defaultValue={v('email')} /></label>
      <label className="field"><span>{c('password')}</span><input aria-describedby={describe} className="input" name="password" type="password" autoComplete="current-password" required /></label>
      {error}
      <button className="btn mt-2 w-full" disabled={pending}>{pending ? c('signingIn') : c('signIn')}</button>
      <p className="sans mt-6 text-small text-[var(--ink-soft)]">
        {c('newHere')} <Link href={lhref(lang, `/signup?next=${encodeURIComponent(next)}`)}>{c('createOne')}</Link>. {c('noNeed')}
      </p>
      <p className="sans mt-2 text-small text-[var(--ink-soft)]">
        {c('forgot')} <Link href={lhref(lang, '/forgot')}>{c('resetIt')}</Link>.
      </p>
    </form>
  );
}

export function ForgotForm({ lang }: { lang: Lang }) {
  const c = (k: keyof typeof COPY) => COPY[k][lang];
  const { state, action, pending, v, round, error, describe } = useKeptForm(requestPasswordReset);
  if (state?.ok) {
    return (
      <div className="mt-8 lg:mt-0" role="status">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-[var(--ok-soft)] text-[var(--ok)]"><Send size={24} /></span>
        <p className="mt-5 text-title leading-snug">{c('checkInbox')}</p>
        <p className="sans mt-3 text-small leading-relaxed text-[var(--ink-soft)]">{c('checkInboxBody')}</p>
        <p className="sans mt-6 text-small"><Link href={lhref(lang, '/signin')}>{c('backToSignIn')}</Link></p>
      </div>
    );
  }
  return (
    <form action={action} className="mt-8 lg:mt-0" key={round}>
      <label className="field"><span>{c('email')}</span><input aria-describedby={describe} className="input" name="email" type="email" autoComplete="email" required defaultValue={v('email')} /></label>
      {error}
      <button className="btn mt-2 w-full" disabled={pending}>{pending ? c('sending') : c('sendLink')}</button>
      <p className="sans mt-6 text-small text-[var(--ink-soft)]"><Link href={lhref(lang, '/signin')}>{c('backToSignIn')}</Link></p>
    </form>
  );
}

export function SignUpForm({ next, lang }: { next: string; lang: Lang }) {
  const c = (k: keyof typeof COPY) => COPY[k][lang];
  const { action, pending, v, round, error, describe, checked } = useKeptForm(signUp);
  return (
    <form action={action} className="mt-8 lg:mt-0" key={round}>
      <input type="hidden" name="next" value={next} />
      <label className="field"><span>{c('callYou')}</span><input aria-describedby={describe} className="input" name="name" autoComplete="given-name" required maxLength={80} defaultValue={v('name')} /></label>
      <label className="field"><span>{c('email')}</span><input aria-describedby={describe} className="input" name="email" type="email" autoComplete="email" required defaultValue={v('email')} /></label>
      <label className="field"><span>{c('pw10')}</span><input aria-describedby={describe} className="input" name="password" type="password" autoComplete="new-password" minLength={10} required /></label>
      <label className="sans mb-5 flex min-h-11 gap-3 text-small leading-snug text-[var(--ink-soft)]">
        <input type="checkbox" name="consent" required className="mt-1" defaultChecked={checked('consent')} />
        <span>
          {c('agreeData')} <Link href={lhref(lang, '/privacy')}>{c('privacyNotice')}</Link>. {c('notesPrivate')}
        </span>
      </label>
      {error}
      <button className="btn mt-2 w-full" disabled={pending}>{pending ? c('creating') : c('create')}</button>
      <p className="sans mt-6 text-small text-[var(--ink-soft)]">
        {c('haveOne')} <Link href={lhref(lang, `/signin?next=${encodeURIComponent(next)}`)}>{c('signIn')}</Link>.
      </p>
    </form>
  );
}

export function TalkForm({ defaultName = '', defaultContact = '', lang }: { defaultName?: string; defaultContact?: string; lang: Lang }) {
  const c = (k: keyof typeof COPY) => COPY[k][lang];
  const { state, action, pending, v, round, error, describe, checked } = useKeptForm(requestConversation);
  // /talk?topic=follow (the stage panel's opt-in button) preselects that topic; anything unknown is ignored.
  const asked = useSearchParams().get('topic') ?? '';
  const preset = TOPICS.some(([k]) => k === asked) ? asked : '';
  if (state?.ok) {
    return (
      <div className="py-6 text-center" role="status">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--ok-soft)] text-[var(--ok)]"><CheckCircle2 size={28} /></span>
        <p className="mt-5 text-body leading-snug">{c('thanks')}</p>
        <p className="sans mx-auto mt-3 max-w-sm text-small text-[var(--ink-soft)]">{c('danger')}</p>
      </div>
    );
  }
  return (
    <form action={action} key={round}>
      <label className="field"><span>{c('yourName')}</span><input aria-describedby={describe} className="input" name="name" defaultValue={v('name', defaultName)} required maxLength={80} /></label>
      <label className="field"><span>{c('contact')}</span><input aria-describedby={describe} className="input" name="contact" defaultValue={v('contact', defaultContact)} required maxLength={160} /></label>
      <label className="field">
        <span>{c('about')}</span>
        <select aria-describedby={describe} className="input" name="topic" defaultValue={v('topic', preset)}>
          {TOPICS.map(([v, l]) => (
            <option key={v} value={v}>{l[lang]}</option>
          ))}
        </select>
      </label>
      <label className="field"><span>{c('message')}</span><textarea aria-describedby={describe} className="input" name="message" required maxLength={5000} defaultValue={v('message')} /></label>
      <label className="hidden" aria-hidden="true">{c('leaveEmpty')}<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <label className="sans mb-5 flex min-h-11 gap-3 text-small leading-snug text-[var(--ink-soft)]">
        <input type="checkbox" name="consent" required className="mt-1" defaultChecked={checked('consent')} />
        <span>{c('agreeMsg')} <Link href={lhref(lang, '/privacy')}>{c('privacyNotice')}</Link>.</span>
      </label>
      {error}
      <button className="btn w-full sm:w-auto" disabled={pending}><Send size={15} /> {pending ? c('sending') : c('send')}</button>
    </form>
  );
}
