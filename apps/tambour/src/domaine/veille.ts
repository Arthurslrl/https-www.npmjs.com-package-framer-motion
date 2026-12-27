import { normaliser } from './langue';
import type { FormuleId, Inspiration, ReseauId } from './types';

const INDICES: [FormuleId, RegExp][] = [
  ['pov', /^\s*(pov|imagine|il est \d|tu es|you['’]?re)\b/i],
  ['arret', /\b(arr[eê]te[zr]?|stop|ne fai(s|tes) plus|cesse|don['’]t)\b/i],
  ['mythe', /\b(mythe|id[ée]e re[çc]ue|on (t|vous) a menti|faux|vraiment \?|myth|lie[sd]?|actually)\b/i],
  ['erreur', /\b(erreurs?|tu te trompes|mal|jamais|mistakes?|wrong)\b/i],
  ['tuto', /\b(comment|[ée]tapes?|en \d+ (minutes?|[ée]tapes?)|how to|steps?|guide|astuces?|hacks?)\b/i],
  ['recap', /^\s*(\d+|trois|quatre|cinq|three|five)\s+\p{L}+/iu],
  ['preuve', /\d[\d\s.,]*\s?(%|€|\$|k|m|abonn|vues|users|clients)/i],
  ['histoire', /\b(j[’'e]\s?ai|il y a \d|quand j|mon premier|i (quit|built|made|was)|my first|story)\b/i],
  ['avant_apres', /\b(avant|apr[èe]s|before|after)\b/i],
  ['et_si', /\b(et si|what if)\b/i],
  ['parole_client', /[«"“].{12,}[»"”]/],
  ['reponse', /\?\s*$/],
];

/** Reconnaît la formule derrière une accroche. */
export function reconnaitre(accroche: string): FormuleId {
  return INDICES.find(([, r]) => r.test(accroche))?.[0] ?? 'attendu';
}

export function reseauDuLien(lien: string): ReseauId | null {
  let hote: string;
  try {
    hote = new URL(lien).hostname.replace(/^www\.|^m\.|^vm\./, '');
  } catch {
    return null;
  }
  const table: [RegExp, ReseauId][] = [[/tiktok\.com$/, 'tiktok'], [/instagram\.com$/, 'instagram'], [/youtu(\.be|be\.com)$/, 'youtube'], [/(facebook\.com|fb\.watch)$/, 'facebook'], [/linkedin\.com$/, 'linkedin'], [/(^|\.)x\.com$|twitter\.com$/, 'x'], [/threads\.(net|com)$/, 'threads'], [/bsky\.app$/, 'bluesky']];
  return table.find(([r]) => r.test(hote))?.[1] ?? null;
}

export function auteurDuLien(lien: string): string {
  return /@([\w.]+)/.exec(lien)?.[0] ?? /instagram\.com\/([\w.]+)\/(?:reel|p)\//.exec(lien)?.[1] ?? '';
}

/** Combien de fois la vidéo dépasse l'habitude du compte. */
export const ecart = (i: Pick<Inspiration, 'vues' | 'habitude'>) => (i.vues && i.habitude ? i.vues / i.habitude : null);

export const sortDuLot = (i: Pick<Inspiration, 'vues' | 'habitude'>) => (ecart(i) ?? 0) >= 3;

/** Formules les plus présentes parmi les vidéos qui sortent du lot. */
export function tendances(liste: Inspiration[]): { formule: FormuleId; nombre: number; meilleur: number }[] {
  const par = new Map<FormuleId, Inspiration[]>();
  for (const i of liste) par.set(i.formule, [...(par.get(i.formule) ?? []), i]);
  return [...par].map(([formule, l]) => ({ formule, nombre: l.length, meilleur: Math.max(0, ...l.map((x) => ecart(x) ?? 0)) })).sort((a, b) => b.meilleur - a.meilleur || b.nombre - a.nombre);
}

/** Refuse de recopier l'accroche d'un autre créateur : on reprend la formule, pas les mots. */
export function tropProche(accroche: string, inspiration: string): boolean {
  const a = new Set(normaliser(accroche).split(' ').filter((m) => m.length > 3));
  const b = normaliser(inspiration).split(' ').filter((m) => m.length > 3);
  return b.length >= 3 && b.filter((m) => a.has(m)).length / b.length > 0.6;
}
