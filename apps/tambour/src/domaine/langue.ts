import type { Langue } from './types';

const VOYELLE = /^[aeiouyhàâäéèêëîïôöùûüœæ]/i;
/** H aspirés courants : « de hausser », pas « d’hausser ». */
const ASPIRE = /^(hausser|hacher|harceler|hâter|hésiter à vide|heurter|hisser|hocher|huer|hurler|hall|hasard|haut|héros|honte|hors|huit)/i;

export const elider = (mot: 'de' | 'que' | 'le' | 'la', suite: string) =>
  VOYELLE.test(suite) && !ASPIRE.test(suite) ? `${mot[0] === 'q' ? 'qu' : mot[0]}’${suite}` : `${mot} ${suite}`;

export const capitale = (t: string) => t.charAt(0).toLocaleUpperCase('fr') + t.slice(1);

/** Garde les sigles et les noms propres : « PDF des factures » ne devient pas « pDF ». */
export const minuscule = (t: string) => (/^[A-ZÀ-Þ]{2}|^[A-ZÀ-Þ]’?[A-ZÀ-Þ]|^\S*\d|^\S+[A-Z]/.test(t) ? t : t.charAt(0).toLocaleLowerCase('fr') + t.slice(1));

export const sansPoint = (t: string) => t.trim().replace(/[.;,\s]+$/, '');

export const phrase = (t: string) => {
  const net = t.trim();
  return !net || /[.!?…»”]$/.test(net) ? net : `${net}.`;
};

/** Raccourcit au mot près, sans couper une phrase au milieu si on peut l'éviter. */
export function raccourcir(t: string, max: number): string {
  const net = t.replace(/\s+/g, ' ').trim();
  if (net.length <= max) return net;
  const phraseCourte = /^(.{20,}?[.!?])\s/.exec(net)?.[1];
  if (phraseCourte && phraseCourte.length <= max) return phraseCourte;
  const coupe = net.slice(0, max - 1);
  return `${coupe.slice(0, Math.max(coupe.lastIndexOf(' '), Math.floor(max * 0.6))).replace(/[\s,;:]+$/, '')}…`;
}

const MOTS: Record<Langue, RegExp> = {
  fr: /\b(le|la|les|des|une?|du|et|est|dans|pour|avec|sur|qui|que|on|pas|ne|je|tu|vous|nous|ce|il|elle|mot|ajout|nouvelle?|correction|plus|sans|ton|tes|votre|vos|depuis|au|aux)\b|[àâçéèêëîïôùûœ]/gi,
  en: /\b(the|an|and|of|to|for|with|is|are|what|this|that|it|we|add(ed|s)?|fix(ed|es)?|new|support|improve(d|ments?)?|your|you|when|from|by|now|allow|remove(d)?|update(d)?)\b/gi,
};

export function langueDe(texte: string): Langue | null {
  const fr = texte.match(MOTS.fr)?.length ?? 0;
  const en = texte.match(MOTS.en)?.length ?? 0;
  return fr === en ? null : fr > en ? 'fr' : 'en';
}

export const normaliser = (t: string) =>
  t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').replace(/[^\p{L}\p{N}%€$]+/gu, ' ').trim();

export function slug(t: string): string {
  return normaliser(t).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'app';
}
