import type { Semestre } from './dates';
import donnees from './taux.json';

/** Taux d'un semestre, en centièmes de pour cent (240 = 2,40 %). */
export interface TauxSemestre extends Semestre {
  /** Taux des opérations principales de refinancement de la BCE au 1er jour du semestre. */
  bce: number;
  /** Taux d'intérêt légal des créances professionnelles. null : non renseigné pour les semestres anciens. */
  legal: number | null;
}

export interface TauxRetenu {
  bp: number;
  /** Vrai si le semestre n'est pas encore publié : on reprend alors le dernier taux connu. */
  provisoire: boolean;
}

/** Majoration de l'article L441-10 du code de commerce : 10 points. */
const MAJORATION = 1000;

export const TAUX_OFFICIELS: TauxSemestre[] = donnees.semestres.map((x) => ({ ...x, s: x.s === 1 ? 1 : 2 }));

const rang = ({ annee, s }: Semestre): number => annee * 2 + s;

function chercher(semestre: Semestre, table: TauxSemestre[], cle: 'bce' | 'legal'): TauxRetenu {
  const connus = table.filter((t) => t[cle] !== null);
  const exact = connus.find((t) => rang(t) === rang(semestre));
  if (exact) return { bp: exact[cle] as number, provisoire: false };
  const avant = connus.filter((t) => rang(t) < rang(semestre));
  const retenu = avant.length > 0 ? avant[avant.length - 1] : connus[0];
  return { bp: retenu[cle] as number, provisoire: true };
}

/** Pénalités entre professionnels sans taux prévu au contrat : BCE + 10 points. */
export function tauxPenalites(semestre: Semestre, table: TauxSemestre[]): TauxRetenu {
  const { bp, provisoire } = chercher(semestre, table, 'bce');
  return { bp: bp + MAJORATION, provisoire };
}

/** Intérêts dus par un particulier à un professionnel, après mise en demeure. */
export const tauxLegal = (semestre: Semestre, table: TauxSemestre[]): TauxRetenu => chercher(semestre, table, 'legal');

/** Un taux de contrat ne peut pas descendre sous trois fois le taux d'intérêt légal. */
export const plancherContrat = (semestre: Semestre, table: TauxSemestre[]): number => tauxLegal(semestre, table).bp * 3;

/** Contrôle une table reçue du réseau avant de lui faire confiance. */
export function lireTable(brut: unknown): TauxSemestre[] | null {
  const semestres = (brut as { semestres?: unknown } | null)?.semestres;
  if (!Array.isArray(semestres) || semestres.length < TAUX_OFFICIELS.length) return null;
  const valide = semestres.every((x: Record<string, unknown> | null, i) => {
    if (x === null || typeof x !== 'object') return false;
    const { annee, s, bce, legal } = x;
    const entier = (n: unknown, max: number) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= max;
    if (!entier(annee, 2100) || (s !== 1 && s !== 2) || !entier(bce, 2500) || !(legal === null || entier(legal, 2500))) return false;
    const reference = TAUX_OFFICIELS[i];
    if (!reference) {
      const precedent = semestres[i - 1] as Semestre;
      return rang({ annee: annee as number, s }) === rang(precedent) + 1;
    }
    // Le passé ne change pas : une table qui réécrit un semestre déjà connu est refusée.
    return reference.annee === annee && reference.s === s && reference.bce === bce && reference.legal === legal;
  });
  return valide ? (semestres as TauxSemestre[]) : null;
}
