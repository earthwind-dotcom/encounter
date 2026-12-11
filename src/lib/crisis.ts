import type { Lang } from './i18n';

/**
 * Crisis lines shown on /talk BEFORE anyone writes. Every number here must be checked against the
 * service's own official site before it changes (EDITORIAL: never invent). Last checked 2026-12-10:
 *   988 Suicide & Crisis Lifeline (US, call or text, Spanish available): 988lifeline.org
 *   Línea de la Vida (Mexico, 24 h, free): 800 911 2000, gob.mx/salud/conasama
 *   CVV, Centro de Valorização da Vida (Brazil, 24 h, free): 188, cvv.org.br
 *   Emergency: 911 in the US and Mexico; 192 (SAMU) and 190 (police) in Brazil.
 */
export interface CrisisLine {
  label: string;
  number: string;
  /** tel: target, digits only */
  tel: string;
  /** Also takes text messages. */
  sms?: boolean;
}

export const CRISIS: Record<Lang, { title: string; lead: string; lines: CrisisLine[]; elsewhere: string }> = {
  en: {
    title: 'Need help right now?',
    lead: 'If you’re in danger or thinking about ending your life, please don’t wait for a reply from us.',
    lines: [
      { label: 'Suicide & Crisis Lifeline (US), call or text', number: '988', tel: '988', sms: true },
      { label: 'Emergency (US)', number: '911', tel: '911' },
    ],
    elsewhere: 'Anywhere else, call your local emergency number.',
  },
  es: {
    title: '¿Necesitas ayuda ahora mismo?',
    lead: 'Si estás en peligro o pensando en quitarte la vida, por favor no esperes nuestra respuesta.',
    lines: [
      { label: 'Línea de la Vida (México), 24 horas, gratis', number: '800 911 2000', tel: '8009112000' },
      { label: 'Emergencias (México y Estados Unidos)', number: '911', tel: '911' },
      { label: 'Línea de crisis en Estados Unidos, llamada o texto (atienden en español)', number: '988', tel: '988', sms: true },
    ],
    elsewhere: 'En otro país, llama a tu número local de emergencias.',
  },
  pt: {
    title: 'Precisa de ajuda agora?',
    lead: 'Se você está em perigo ou pensando em tirar a própria vida, por favor não espere nossa resposta.',
    lines: [
      { label: 'CVV, Centro de Valorização da Vida (Brasil), 24 horas, gratuito', number: '188', tel: '188' },
      { label: 'SAMU, emergência médica (Brasil)', number: '192', tel: '192' },
    ],
    elsewhere: 'Em outro país, ligue para o número de emergência local.',
  },
};
