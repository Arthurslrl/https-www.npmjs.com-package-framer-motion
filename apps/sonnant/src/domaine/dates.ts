/** Date civile au format AAAA-MM-JJ, sans heure ni fuseau. */
export type Jour = string;

export interface Semestre {
  annee: number;
  s: 1 | 2;
}

const MS_PAR_JOUR = 86_400_000;

const enMs = (jour: Jour): number => {
  const [a, m, j] = jour.split('-').map(Number);
  return Date.UTC(a, m - 1, j);
};

const depuisMs = (ms: number): Jour => new Date(ms).toISOString().slice(0, 10);

const deuxChiffres = (n: number): string => String(n).padStart(2, '0');

export function estJour(valeur: unknown): valeur is Jour {
  if (typeof valeur !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valeur)) return false;
  const ms = enMs(valeur);
  return Number.isFinite(ms) && depuisMs(ms) === valeur;
}

/** Date locale de l'appareil : à 0 h 30 à Paris, on est bien déjà le lendemain. */
export function jourDepuisDate(date: Date): Jour {
  return `${date.getFullYear()}-${deuxChiffres(date.getMonth() + 1)}-${deuxChiffres(date.getDate())}`;
}

export function ajouterJours(jour: Jour, n: number): Jour {
  return depuisMs(enMs(jour) + n * MS_PAR_JOUR);
}

export function ajouterAnnees(jour: Jour, n: number): Jour {
  const [a, m, j] = jour.split('-').map(Number);
  const dernierDuMois = new Date(Date.UTC(a + n, m, 0)).getUTCDate();
  return `${a + n}-${deuxChiffres(m)}-${deuxChiffres(Math.min(j, dernierDuMois))}`;
}

/** Nombre de jours de `debut` à `fin` (négatif si `fin` est avant). */
export function ecartJours(debut: Jour, fin: Jour): number {
  return Math.round((enMs(fin) - enMs(debut)) / MS_PAR_JOUR);
}

export function semestreDe(jour: Jour): Semestre {
  return { annee: Number(jour.slice(0, 4)), s: Number(jour.slice(5, 7)) <= 6 ? 1 : 2 };
}

export function finDeSemestre(jour: Jour): Jour {
  const { annee, s } = semestreDe(jour);
  return s === 1 ? `${annee}-06-30` : `${annee}-12-31`;
}

export const minJour = (a: Jour, b: Jour): Jour => (a < b ? a : b);
export const maxJour = (a: Jour, b: Jour): Jour => (a > b ? a : b);

const formatLong = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const formatCourt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const formatChiffres = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });

const premier = (texte: string): string => texte.replace(/^1 /, '1er ');

/** « 30 novembre 2026 », « 1er janvier 2027 » */
export const dateLongue = (jour: Jour): string => premier(formatLong.format(enMs(jour)));
/** « 30 nov. » */
export const dateCourte = (jour: Jour): string => premier(formatCourt.format(enMs(jour)));
/** « 30/11/2026 » */
export const dateChiffres = (jour: Jour): string => formatChiffres.format(enMs(jour));
