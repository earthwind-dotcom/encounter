import { pick, type Lang } from './i18n';

/** What every autosaving field says about its text, in the three languages. */
const COPY = {
  saving: { en: 'Saving', es: 'Guardando', pt: 'Salvando' },
  saved: { en: 'Saved', es: 'Guardado', pt: 'Salvo' },
  error: { en: 'Not saved yet. Trying again.', es: 'Aún no se guardó. Intentando de nuevo.', pt: 'Ainda não foi salvo. Tentando de novo.' },
  errorShort: { en: 'Not saved yet', es: 'Aún sin guardar', pt: 'Ainda não salvo' },
  retry: { en: 'Save now', es: 'Guardar ahora', pt: 'Salvar agora' },
  offline: {
    en: 'You’re offline. Your words are kept on this device and will save when you reconnect.',
    es: 'Estás sin conexión. Tus palabras se guardan en este dispositivo y se subirán cuando vuelvas a conectarte.',
    pt: 'Você está sem conexão. Suas palavras ficam neste aparelho e serão salvas quando você se reconectar.',
  },
  offlineShort: { en: 'Kept on this device', es: 'Guardado en este dispositivo', pt: 'Guardado neste aparelho' },
  signedOut: {
    en: 'You’ve been signed out, so this can’t save. Copy your text, then sign in.',
    es: 'Se cerró tu sesión, así que esto no se puede guardar. Copia tu texto y luego inicia sesión.',
    pt: 'Sua sessão terminou, então isto não pode ser salvo. Copie seu texto e depois entre.',
  },
  signedOutShort: { en: 'Signed out', es: 'Sesión cerrada', pt: 'Sessão encerrada' },
  signIn: { en: 'Sign in (new tab)', es: 'Iniciar sesión (nueva pestaña)', pt: 'Entrar (nova aba)' },
  copy: { en: 'Copy text', es: 'Copiar texto', pt: 'Copiar texto' },
  copied: { en: 'Copied', es: 'Copiado', pt: 'Copiado' },
  tooLong: {
    en: 'Too long to save: {n} characters over the {max} limit. Shorten it and it will save.',
    es: 'Demasiado largo para guardar: {n} caracteres más que el límite de {max}. Acórtalo y se guardará.',
    pt: 'Longo demais para salvar: {n} caracteres acima do limite de {max}. Encurte e ele será salvo.',
  },
  tooLongShort: { en: 'Too long to save', es: 'Demasiado largo', pt: 'Longo demais' },
  restored: {
    en: 'Restored from this device. Saving it now.',
    es: 'Recuperado de este dispositivo. Guardándolo ahora.',
    pt: 'Recuperado deste aparelho. Salvando agora.',
  },
  count: { en: '{n} of {max} characters', es: '{n} de {max} caracteres', pt: '{n} de {max} caracteres' },
} satisfies Record<string, Record<Lang, string>>;

export type AutosaveLabels = { [K in keyof typeof COPY]: string } & { lang: Lang };

export function autosaveLabels(lang: Lang): AutosaveLabels {
  const out = { lang } as AutosaveLabels;
  for (const k of Object.keys(COPY) as (keyof typeof COPY)[]) out[k] = pick(COPY[k], lang);
  return out;
}

/** Fills {n} and {max} with numbers written the local way (20,000 / 20.000). */
export function fill(text: string, lang: Lang, vars: Record<string, number>): string {
  const nf = new Intl.NumberFormat(lang === 'en' ? 'en-US' : lang === 'es' ? 'es-MX' : 'pt-BR');
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? nf.format(vars[k]) : m));
}
