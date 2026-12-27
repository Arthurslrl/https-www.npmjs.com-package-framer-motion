import type { Diapo, Scenario, SonId } from './types';

export const BPM: Record<SonId, number> = {
  marche: 112,
  soleil: 106,
  club: 124,
  nuit: 86,
  tension: 98,
  muet: 108,
};

export interface Scene {
  debut: number;
  duree: number;
}

export interface Chronologie {
  scenes: Scene[];
  duree: number;
  /** Durée d'un temps musical, en secondes. */
  temps: number;
}

export function textesDe(d: Diapo): string[] {
  switch (d.genre) {
    case 'accroche':
      return [d.sur ?? '', d.texte];
    case 'point':
      return [d.texte, d.detail ?? ''];
    case 'bascule':
      return [d.avant, d.apres];
    case 'chiffre':
      return [d.valeur, d.legende];
    case 'avis':
      return [d.texte, d.auteur];
    case 'liste':
      return [d.titre, ...d.lignes];
    case 'dialogue':
      return d.lignes.map((l) => l.texte);
    case 'ecran':
      return [d.texte];
    case 'livraison':
      return [d.commande, d.texte];
    case 'appel':
      return [d.texte, d.mention ?? ''];
  }
}

const MINIMUM: Partial<Record<Diapo['genre'], number>> = {
  accroche: 2.1,
  chiffre: 2.4,
  ecran: 2.8,
  livraison: 3,
  bascule: 3,
  appel: 2.8,
};

/** Temps de lecture, arrondi à un nombre pair de temps : les coupes tombent sur la musique. */
export function dureeScene(d: Diapo, temps: number): number {
  const mots = textesDe(d).join(' ').split(/\s+/).filter(Boolean).length;
  const lecture = Math.max(MINIMUM[d.genre] ?? 2, 0.95 + mots * 0.29);
  return Math.ceil(lecture / (temps * 2)) * temps * 2;
}

export function chronologie(s: Pick<Scenario, 'diapos' | 'son'>): Chronologie {
  const temps = 60 / BPM[s.son];
  let debut = 0;
  const scenes = s.diapos.map((d) => {
    const duree = dureeScene(d, temps);
    const scene = { debut, duree };
    debut += duree;
    return scene;
  });
  return { scenes, duree: debut, temps };
}

export const borne = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x));
export const sortie = (x: number) => 1 - (1 - borne(x)) ** 3;
export const sortieForte = (x: number) => (borne(x) >= 1 ? 1 : 1 - 2 ** (-10 * borne(x)));
export const entreeSortie = (x: number) => {
  const b = borne(x);
  return b < 0.5 ? 4 * b ** 3 : 1 - (-2 * b + 2) ** 3 / 2;
};
export const rebond = (x: number) => {
  const b = borne(x);
  const c = 1.9;
  return 1 + (c + 1) * (b - 1) ** 3 + c * (b - 1) ** 2;
};

/** Hasard reproductible : la même vidéo rendue deux fois est identique. */
export function hasard(graine: string | number): () => number {
  let a = 2166136261;
  for (const c of String(graine)) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
