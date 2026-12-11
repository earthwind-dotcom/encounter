import type { Lang } from './i18n';

/** The private in-app nudge on the member home (src/components/home/home-nudge.tsx). */
export const NUDGE_COPY = {
  read: { en: 'You read Session {n} {when}.', es: 'Leíste la sesión {n} {when}.', pt: 'Você leu a sessão {n} {when}.' },
  days: { en: '{d} days ago', es: 'hace {d} días', pt: 'há {d} dias' },
  lastWeek: { en: 'last week', es: 'la semana pasada', pt: 'na semana passada' },
  while: { en: 'a little while ago', es: 'hace un tiempo', pt: 'há algum tempo' },
  practice: { en: 'This week’s practice is', es: 'La práctica de esta semana es', pt: 'A prática desta semana é' },
  practiceIn: { en: 'This week’s practice is waiting in Session {n}.', es: 'La práctica de esta semana te espera en la sesión {n}.', pt: 'A prática desta semana espera por você na sessão {n}.' },
  next: { en: 'Session {n} is ready whenever you are.', es: 'La sesión {n} está lista cuando tú lo estés.', pt: 'A sessão {n} está pronta quando você estiver.' },
  private: { en: 'Only you see this. No email, no notifications.', es: 'Solo tú ves esto. Sin correos ni notificaciones.', pt: 'Só você vê isto. Sem e-mails nem notificações.' },
  hide: { en: 'Hide this reminder', es: 'Ocultar este recordatorio', pt: 'Ocultar este lembrete' },
  label: { en: 'A reminder for you', es: 'Un recordatorio para ti', pt: 'Um lembrete para você' },
} satisfies Record<string, Record<Lang, string>>;
