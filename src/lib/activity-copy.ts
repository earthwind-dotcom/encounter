import type { Activity, ActivityKind } from './activity';
import type { UiCopy, UiText } from './i18n';

/** Interface copy for /facilitate/activity. Admins only see it. */
export const ACTIVITY_COPY = {
  kicker: { en: 'Admin', es: 'Admin', pt: 'Admin' },
  title: { en: 'Activity record', es: 'Registro de actividad', pt: 'Registro de atividade' },
  link: { en: 'Activity record →', es: 'Registro de actividad →', pt: 'Registro de atividade →' },
  dek: {
    en: 'Who signed in, who was refused, and what admins did with other people’s accounts. Newest first.',
    es: 'Quién entró, a quién se le negó la entrada y qué hicieron los administradores con las cuentas de otros. Lo más nuevo primero.',
    pt: 'Quem entrou, quem foi recusado e o que os administradores fizeram com as contas de outras pessoas. Os mais novos primeiro.',
  },
  privacy: {
    en: 'Only account numbers are kept here, for a year. The names are looked up as you read. No page here can change a row, and opening this one adds one. What an admin reads through Claude is in Claude’s own log, not here.',
    es: 'Aquí solo se guardan números de cuenta, durante un año. Los nombres se buscan mientras lees. Ninguna página de aquí puede cambiar una línea, y abrir esta agrega una. Lo que un administrador lee con Claude queda en el registro de Claude, no aquí.',
    pt: 'Aqui só ficam números de conta, por um ano. Os nomes são buscados enquanto você lê. Nenhuma página daqui pode mudar uma linha, e abrir esta acrescenta uma. O que um administrador lê com o Claude fica no registro do Claude, não aqui.',
  },
  show: { en: 'Show', es: 'Mostrar', pt: 'Mostrar' },
  all: { en: 'Everything', es: 'Todo', pt: 'Tudo' },
  none: { en: 'Nothing here yet.', es: 'Todavía no hay nada aquí.', pt: 'Ainda não há nada aqui.' },
  account: { en: 'Account', es: 'Cuenta', pt: 'Conta' },
  deleted: { en: 'deleted', es: 'borrada', pt: 'excluída' },
  nobody: { en: 'No account matched', es: 'Ninguna cuenta coincidió', pt: 'Nenhuma conta correspondeu' },
  older: { en: 'Older', es: 'Más antiguos', pt: 'Mais antigos' },
  newest: { en: 'Back to the newest', es: 'Volver a los más nuevos', pt: 'Voltar aos mais novos' },
} satisfies UiCopy;

export const ACTIVITY_KIND_LABEL: Record<ActivityKind, UiText> = {
  signins: { en: 'Sign-ins and accounts', es: 'Entradas y cuentas', pt: 'Acessos e contas' },
  refused: { en: 'Refused', es: 'Negadas', pt: 'Recusados' },
  admins: { en: 'Admins', es: 'Administradores', pt: 'Administradores' },
};

export const ACTIVITY_LABEL: Record<Activity, UiText> = {
  sign_in_password: { en: 'Signed in with a password', es: 'Entró con contraseña', pt: 'Entrou com senha' },
  sign_in_google: { en: 'Signed in with Google', es: 'Entró con Google', pt: 'Entrou com o Google' },
  sign_in_refused: { en: 'Sign-in refused', es: 'Entrada negada', pt: 'Acesso recusado' },
  password_reset: { en: 'Chose a new password, signed out everywhere', es: 'Eligió una contraseña nueva; se cerraron todas sus sesiones', pt: 'Escolheu uma nova senha; todos os acessos foram encerrados' },
  google_connected: { en: 'Connected Google', es: 'Conectó Google', pt: 'Conectou o Google' },
  google_disconnected: { en: 'Google disconnected', es: 'Google desconectado', pt: 'Google desconectado' },
  account_deleted: { en: 'Deleted their account', es: 'Borró su cuenta', pt: 'Excluiu a própria conta' },
  role_learner: { en: 'Changed a role to learner', es: 'Cambió un rol a participante', pt: 'Mudou um papel para participante' },
  role_facilitator: { en: 'Changed a role to facilitator', es: 'Cambió un rol a facilitador', pt: 'Mudou um papel para facilitador' },
  role_admin: { en: 'Changed a role to admin', es: 'Cambió un rol a admin', pt: 'Mudou um papel para admin' },
  admin_by_settings: { en: 'Made an account as an admin, by the server’s settings', es: 'Creó una cuenta como admin, por los ajustes del servidor', pt: 'Criou uma conta como admin, pelas configurações do servidor' },
  reset_link_made: { en: 'Made a password reset link', es: 'Creó un enlace para restablecer la contraseña', pt: 'Criou um link para redefinir a senha' },
  learner_opened: { en: 'Opened a person’s progress page', es: 'Abrió la página de progreso de una persona', pt: 'Abriu a página de progresso de uma pessoa' },
  talk_opened: { en: 'Opened the Talk messages', es: 'Abrió los mensajes de Habla con alguien', pt: 'Abriu as mensagens do Fale com alguém' },
  second_step_passed: { en: 'Passed the second step', es: 'Pasó el segundo paso', pt: 'Passou pela segunda etapa' },
  second_step_refused: { en: 'Second step refused', es: 'Segundo paso negado', pt: 'Segunda etapa recusada' },
  recovery_code_used: { en: 'Used a recovery code', es: 'Usó un código de recuperación', pt: 'Usou um código de recuperação' },
  second_step_on: { en: 'Set up the second step', es: 'Configuró el segundo paso', pt: 'Configurou a segunda etapa' },
  second_step_off: { en: 'Turned off the second step', es: 'Desactivó el segundo paso', pt: 'Desativou a segunda etapa' },
  recovery_codes_made: { en: 'Made new recovery codes', es: 'Creó códigos de recuperación nuevos', pt: 'Criou novos códigos de recuperação' },
  second_step_reset: { en: 'Second step turned off from the server', es: 'Segundo paso desactivado desde el servidor', pt: 'Segunda etapa desativada pelo servidor' },
  activity_opened: { en: 'Opened this record', es: 'Abrió este registro', pt: 'Abriu este registro' },
};
