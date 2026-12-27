import type { Message } from './messages';

/** « 06 12 34 56 78 » devient « +33612345678 ». null si le numéro n'est pas exploitable. */
export function numeroInternational(saisie: string): string | null {
  const net = saisie.replace(/\(0\)/g, '').replace(/[^\d+]/g, '');
  const numero = net.replace(/^00/, '+').replace(/^0(?=[1-9]\d{8}$)/, '+33');
  return /^\+[1-9]\d{7,14}$/.test(numero) ? numero : null;
}

export const estEmail = (saisie: string): boolean => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]{2,}$/.test(saisie.trim());

export function lienEmail(email: string, m: Pick<Message, 'objet' | 'corps'>): string {
  const adresse = encodeURIComponent(email.trim()).replace(/%40/g, '@');
  return `mailto:${adresse}?subject=${encodeURIComponent(m.objet)}&body=${encodeURIComponent(m.corps.replace(/\n/g, '\r\n'))}`;
}

/** La forme « ?& » est comprise à la fois par iOS et par Android. */
export const lienSms = (numero: string, texte: string): string => `sms:${numero}?&body=${encodeURIComponent(texte)}`;

export const lienWhatsapp = (numero: string, texte: string): string => `https://wa.me/${numero.slice(1)}?text=${encodeURIComponent(texte)}`;
