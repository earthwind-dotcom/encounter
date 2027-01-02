import type { Lang } from '@/lib/i18n';
import type { GoogleError } from '@/lib/google';
import { lhref } from '@/lib/lang-url';

const COPY = {
  continue: { en: 'Continue with Google', es: 'Continuar con Google', pt: 'Continuar com o Google' },
  connect: { en: 'Connect Google', es: 'Conectar Google', pt: 'Conectar o Google' },
  or: { en: 'or with your email', es: 'o con tu correo', pt: 'ou com seu e-mail' },
  agree: { en: 'Continuing with Google means you agree to', es: 'Al continuar con Google aceptas', pt: 'Ao continuar com o Google, você aceita' },
  notice: { en: 'how we handle your data', es: 'cómo manejamos tus datos', pt: 'como tratamos seus dados' },
  only: {
    en: 'We get your name and email from Google, nothing else.',
    es: 'De Google recibimos tu nombre y tu correo, nada más.',
    pt: 'Do Google recebemos seu nome e seu e-mail, nada mais.',
  },
} satisfies Record<string, Record<Lang, string>>;

export const GOOGLE_CONNECT = COPY.connect;

export const GOOGLE_MESSAGES: Record<GoogleError | 'connected', Record<Lang, string>> = {
  connected: {
    en: 'Google is connected. You can use it to sign in from now on.',
    es: 'Google quedó conectado. Desde ahora puedes usarlo para entrar.',
    pt: 'O Google foi conectado. A partir de agora você pode usá-lo para entrar.',
  },
  cancelled: {
    en: 'Google sign-in was cancelled. Nothing was changed.',
    es: 'Se canceló la entrada con Google. No se cambió nada.',
    pt: 'A entrada com o Google foi cancelada. Nada foi alterado.',
  },
  failed: {
    en: 'Google sign-in didn’t work this time. Please try again.',
    es: 'La entrada con Google no funcionó esta vez. Inténtalo de nuevo, por favor.',
    pt: 'A entrada com o Google não funcionou desta vez. Tente de novo, por favor.',
  },
  email_exists: {
    en: 'You already have an account with that email. Sign in with your password once, then connect Google from your page.',
    es: 'Ya tienes una cuenta con ese correo. Entra una vez con tu contraseña y luego conecta Google desde tu página.',
    pt: 'Você já tem uma conta com esse e-mail. Entre uma vez com sua senha e depois conecte o Google pela sua página.',
  },
  linked_elsewhere: {
    en: 'That Google account is already connected to a different Encounter account.',
    es: 'Esa cuenta de Google ya está conectada a otra cuenta de Encounter.',
    pt: 'Essa conta do Google já está conectada a outra conta do Encounter.',
  },
  already_linked: {
    en: 'A different Google account is already connected here. Disconnect it on your page first, then connect this one. If you can’t sign in, reset your password by email.',
    es: 'Aquí ya hay otra cuenta de Google conectada. Primero desconéctala en tu página y luego conecta esta. Si no puedes entrar, restablece tu contraseña por correo.',
    pt: 'Já existe outra conta do Google conectada aqui. Primeiro desconecte-a na sua página e depois conecte esta. Se não conseguir entrar, redefina sua senha por e-mail.',
  },
  unverified: {
    en: 'Google hasn’t verified that email address yet, so we can’t use it. Use your email and a password instead.',
    es: 'Google todavía no ha verificado ese correo, así que no podemos usarlo. Usa tu correo y una contraseña.',
    pt: 'O Google ainda não verificou esse e-mail, então não podemos usá-lo. Use seu e-mail e uma senha.',
  },
  confirm_first: {
    en: 'Please confirm it’s you first, then connect Google again. Nothing was connected.',
    es: 'Primero confirma que eres tú y luego conecta Google otra vez. No se conectó nada.',
    pt: 'Primeiro confirme que é você e depois conecte o Google de novo. Nada foi conectado.',
  },
  signed_out: {
    en: 'You were signed out before Google finished, so nothing was connected. Sign in and try again.',
    es: 'Tu sesión se cerró antes de que Google terminara, así que no se conectó nada. Entra e inténtalo de nuevo.',
    pt: 'Sua sessão foi encerrada antes de o Google terminar, então nada foi conectado. Entre e tente de novo.',
  },
};

/** Google's four-color "G", as their branding guidelines ask for. */
function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/**
 * A plain link, no script: the server handles the whole flow. `connect` is the account-page
 * version for someone already signed in.
 */
export function GoogleButton({ next = '/', lang, connect = false }: { next?: string; lang: Lang; connect?: boolean }) {
  return (
    <a href={lhref(lang, `/auth/google?next=${encodeURIComponent(next)}`)} className="btn btn-ghost google-btn w-full" rel="nofollow">
      <GoogleG />
      {connect ? COPY.connect[lang] : COPY.continue[lang]}
    </a>
  );
}

/** The Google button with an "or" rule under it, for the top of the sign-in and sign-up cards. */
export function GoogleChoice({ next, lang, signup = false }: { next: string; lang: Lang; signup?: boolean }) {
  return (
    <div className="mt-8 lg:mt-0">
      <GoogleButton next={next} lang={lang} />
      {signup && (
        <p className="sans mt-3 text-center text-micro leading-snug text-[var(--faint)]">
          {COPY.agree[lang]} <a href={lhref(lang, '/privacy')}>{COPY.notice[lang]}</a>. {COPY.only[lang]}
        </p>
      )}
      <div className="sans my-6 flex items-center gap-3 text-micro text-[var(--faint)]" role="separator">
        <span className="h-px flex-1 bg-[var(--rule)]" />
        {COPY.or[lang]}
        <span className="h-px flex-1 bg-[var(--rule)]" />
      </div>
    </div>
  );
}

export function GoogleNotice({ code, lang }: { code: GoogleError | 'connected'; lang: Lang }) {
  const ok = code === 'connected';
  return (
    <p className={ok ? 'notice-ok sans mb-5 rounded-control px-4 py-3 text-small' : 'error mb-5'} role={ok ? 'status' : 'alert'}>
      {GOOGLE_MESSAGES[code][lang]}
    </p>
  );
}
