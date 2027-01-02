import type { UiCopy } from './i18n';

/** Interface copy for the second sign-in step: the page that asks for it, and the page that sets it up. */
export const STEP = {
  // /second-step
  title: { en: 'One more step', es: 'Un paso más', pt: 'Mais uma etapa' },
  again: { en: 'Is it you?', es: '¿Eres tú?', pt: 'É você?' },
  codeIntro: {
    en: 'Type the six digits your authenticator app shows for Encounter.',
    es: 'Escribe los seis dígitos que tu aplicación de autenticación muestra para Encounter.',
    pt: 'Digite os seis dígitos que seu aplicativo autenticador mostra para o Encounter.',
  },
  againIntro: {
    en: 'You’re about to change something that matters, so we ask again. After this, you go back and make your change.',
    es: 'Estás por cambiar algo importante, así que te lo volvemos a pedir. Después regresas y haces tu cambio.',
    pt: 'Você vai mudar algo importante, então pedimos de novo. Depois você volta e faz a mudança.',
  },
  code: { en: 'Six-digit code', es: 'Código de seis dígitos', pt: 'Código de seis dígitos' },
  password: { en: 'Your password', es: 'Tu contraseña', pt: 'Sua senha' },
  go: { en: 'Continue', es: 'Continuar', pt: 'Continuar' },
  noPhone: { en: 'I don’t have my phone', es: 'No tengo mi teléfono', pt: 'Estou sem meu celular' },
  recovery: { en: 'Recovery code', es: 'Código de recuperación', pt: 'Código de recuperação' },
  recoveryHint: {
    en: 'One of the ten you saved when you set this up. Each works once.',
    es: 'Uno de los diez que guardaste al configurar esto. Cada uno sirve una sola vez.',
    pt: 'Um dos dez que você guardou ao configurar isto. Cada um funciona uma vez.',
  },
  useRecovery: { en: 'Use this code', es: 'Usar este código', pt: 'Usar este código' },
  lostBoth: {
    en: 'No phone and no codes? The person who runs Encounter’s server can turn this step off for you.',
    es: '¿Sin teléfono y sin códigos? La persona que administra el servidor de Encounter puede desactivar este paso por ti.',
    pt: 'Sem celular e sem códigos? A pessoa que cuida do servidor do Encounter pode desativar esta etapa para você.',
  },
  noPassword: {
    en: 'Your account has no password yet. We can email you a link to choose one. Then you’re signed in again and can make your change.',
    es: 'Tu cuenta todavía no tiene contraseña. Podemos enviarte por correo un enlace para elegir una. Después quedas dentro de nuevo y puedes hacer tu cambio.',
    pt: 'Sua conta ainda não tem senha. Podemos enviar por e-mail um link para você escolher uma. Depois você já entra de novo e pode fazer a mudança.',
  },
  getLink: { en: 'Get the link', es: 'Pedir el enlace', pt: 'Pedir o link' },
  allSet: { en: 'You’re all set', es: 'Todo listo', pt: 'Tudo certo' },
  allSetIntro: { en: 'There’s nothing to confirm right now.', es: 'No hay nada que confirmar por ahora.', pt: 'Não há nada para confirmar agora.' },

  // what can go wrong
  wrongCode: {
    en: 'That code didn’t work. Wait for the next one and try again.',
    es: 'Ese código no funcionó. Espera el siguiente e inténtalo de nuevo.',
    pt: 'Esse código não funcionou. Espere o próximo e tente de novo.',
  },
  wrongRecovery: {
    en: 'That recovery code didn’t work. Check it, or use one you haven’t used.',
    es: 'Ese código de recuperación no funcionó. Revísalo, o usa uno que no hayas usado.',
    pt: 'Esse código de recuperação não funcionou. Confira, ou use um que você ainda não usou.',
  },
  wrongPassword: { en: 'That password isn’t right.', es: 'Esa contraseña no es correcta.', pt: 'Essa senha não está correta.' },
  locked: {
    en: 'Too many wrong codes, so codes from the app are paused for a while. A recovery code still works.',
    es: 'Demasiados códigos equivocados; los códigos de la aplicación están en pausa por un rato. Un código de recuperación todavía sirve.',
    pt: 'Códigos errados demais; os códigos do aplicativo estão pausados por um tempo. Um código de recuperação ainda funciona.',
  },
  tooMany: { en: 'Too many attempts. Please wait a few minutes.', es: 'Demasiados intentos. Espera unos minutos, por favor.', pt: 'Tentativas demais. Espere alguns minutos, por favor.' },
  cantCheck: {
    en: 'The server can’t check codes from the app right now. Use a recovery code.',
    es: 'El servidor no puede revisar los códigos de la aplicación en este momento. Usa un código de recuperación.',
    pt: 'O servidor não consegue conferir os códigos do aplicativo agora. Use um código de recuperação.',
  },

  // /account/second-step
  name: { en: 'Second sign-in step', es: 'Segundo paso para entrar', pt: 'Segunda etapa para entrar' },
  dek: {
    en: 'Admins can read private messages and change people’s roles. With this on, a stolen password isn’t enough to do that: it also takes a code from your phone, about once a day.',
    es: 'Los administradores pueden leer mensajes privados y cambiar los roles de las personas. Con esto activado, una contraseña robada no basta para hacerlo: también hace falta un código de tu teléfono, más o menos una vez al día.',
    pt: 'Administradores podem ler mensagens privadas e mudar os papéis das pessoas. Com isto ativado, uma senha roubada não basta para fazer isso: também é preciso um código do seu celular, mais ou menos uma vez por dia.',
  },
  hint: {
    en: 'A code from your phone, as well as your password or Google.',
    es: 'Un código de tu teléfono, además de tu contraseña o Google.',
    pt: 'Um código do seu celular, além da sua senha ou do Google.',
  },
  open: { en: 'Open', es: 'Abrir', pt: 'Abrir' },
  deskAsk: { en: 'Protect your admin account', es: 'Protege tu cuenta de administrador', pt: 'Proteja sua conta de administrador' },
  deskAskBody: {
    en: 'Add a code from your phone when you sign in. It takes about two minutes.',
    es: 'Agrega un código de tu teléfono al entrar. Toma unos dos minutos.',
    pt: 'Acrescente um código do seu celular ao entrar. Leva uns dois minutos.',
  },
  setUp: { en: 'Set it up', es: 'Configurarlo', pt: 'Configurar' },
  required: {
    en: 'This server asks every admin for it. Set it up to open the admin pages.',
    es: 'Este servidor se lo pide a cada administrador. Configúralo para abrir las páginas de administración.',
    pt: 'Este servidor pede isso a todo administrador. Configure para abrir as páginas de administração.',
  },
  unavailable: {
    en: 'This can’t be set up yet: the server doesn’t have its key. The person who runs it can add one.',
    es: 'Esto todavía no se puede configurar: al servidor le falta su clave. La persona que lo administra puede agregarla.',
    pt: 'Isto ainda não pode ser configurado: falta a chave no servidor. A pessoa que cuida dele pode adicioná-la.',
  },
  need: {
    en: 'You need an authenticator app on your phone. The Passwords app on an iPhone, Google Authenticator and 1Password all work.',
    es: 'Necesitas una aplicación de autenticación en tu teléfono. Sirven Contraseñas del iPhone, Google Authenticator y 1Password.',
    pt: 'Você precisa de um aplicativo autenticador no celular. Servem o Senhas do iPhone, o Google Authenticator e o 1Password.',
  },
  effects: {
    en: 'Turning it on asks for a code in every browser where you’re signed in, and disconnects Claude. You can connect it again after.',
    es: 'Al activarlo se pide un código en cada navegador donde tengas la sesión abierta, y se desconecta Claude. Después puedes conectarlo de nuevo.',
    pt: 'Ao ativar, um código é pedido em cada navegador em que você está conectado, e o Claude é desconectado. Depois você pode conectá-lo de novo.',
  },
  start: { en: 'Start', es: 'Empezar', pt: 'Começar' },
  scan: { en: 'Scan this with your authenticator app', es: 'Escanea esto con tu aplicación de autenticación', pt: 'Escaneie isto com seu aplicativo autenticador' },
  qr: { en: 'QR code for your authenticator app', es: 'Código QR para tu aplicación de autenticación', pt: 'Código QR para seu aplicativo autenticador' },
  byHand: { en: 'Or type this key into it:', es: 'O escribe esta clave en ella:', pt: 'Ou digite esta chave nele:' },
  thenCode: { en: 'Then type the six digits it shows', es: 'Después escribe los seis dígitos que muestra', pt: 'Depois digite os seis dígitos que ele mostra' },
  turnOn: { en: 'Turn it on', es: 'Activarlo', pt: 'Ativar' },
  setupWrong: {
    en: 'That code didn’t match. Check that the app shows Encounter and try the next one. After 15 minutes, start again.',
    es: 'Ese código no coincidió. Revisa que la aplicación muestre Encounter e intenta con el siguiente. Después de 15 minutos, empieza de nuevo.',
    pt: 'Esse código não bateu. Confira se o aplicativo mostra o Encounter e tente o próximo. Depois de 15 minutos, comece de novo.',
  },
  startAgain: { en: 'Start again', es: 'Empezar de nuevo', pt: 'Começar de novo' },
  isOn: { en: 'It’s on', es: 'Está activado', pt: 'Está ativado' },
  since: { en: 'Since', es: 'Desde el', pt: 'Desde' },
  left: { en: 'Recovery codes left: {n} of 10', es: 'Códigos de recuperación que quedan: {n} de 10', pt: 'Códigos de recuperação restantes: {n} de 10' },
  newCodes: { en: 'Make new recovery codes', es: 'Crear códigos de recuperación nuevos', pt: 'Criar novos códigos de recuperação' },
  newPhone: { en: 'Move to a new phone', es: 'Cambiar a otro teléfono', pt: 'Mudar para outro celular' },
  offWarn: {
    en: 'After this, your password or Google alone opens the admin pages. Your recovery codes are deleted.',
    es: 'Después de esto, tu contraseña o Google bastan para abrir las páginas de administración. Tus códigos de recuperación se borran.',
    pt: 'Depois disso, sua senha ou o Google bastam para abrir as páginas de administração. Seus códigos de recuperação são apagados.',
  },
  turnOffYes: { en: 'Yes, turn it off', es: 'Sí, desactivarlo', pt: 'Sim, desativar' },
  turnOff: { en: 'Turn it off', es: 'Desactivarlo', pt: 'Desativar' },
  recovered: {
    en: 'That recovery code is used up now. If you’ve lost your phone, move to a new one here.',
    es: 'Ese código de recuperación ya se gastó. Si perdiste tu teléfono, cambia a otro aquí.',
    pt: 'Esse código de recuperação já foi gasto. Se você perdeu o celular, mude para outro aqui.',
  },
  saveThese: { en: 'Save your recovery codes', es: 'Guarda tus códigos de recuperación', pt: 'Guarde seus códigos de recuperação' },
  saveWhy: {
    en: 'If you lose your phone, one of these gets you in. Each works once. Keep them somewhere other than your phone. We can’t show them again.',
    es: 'Si pierdes tu teléfono, uno de estos te deja entrar. Cada uno sirve una sola vez. Guárdalos en un lugar que no sea tu teléfono. No podemos mostrarlos otra vez.',
    pt: 'Se você perder o celular, um destes permite entrar. Cada um funciona uma vez. Guarde-os em um lugar que não seja o celular. Não podemos mostrá-los de novo.',
  },
  copy: { en: 'Copy', es: 'Copiar', pt: 'Copiar' },
  copied: { en: 'Copied', es: 'Copiado', pt: 'Copiado' },
  download: { en: 'Download', es: 'Descargar', pt: 'Baixar' },
  saved: { en: 'I’ve saved them', es: 'Ya los guardé', pt: 'Já guardei' },
} satisfies UiCopy;
