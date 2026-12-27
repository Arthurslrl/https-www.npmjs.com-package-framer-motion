import { dateCourte, type Jour } from '../domaine/dates';
import type { ProchaineEtape } from '../domaine/etapes';
import type { EtapeId, Facture } from '../domaine/types';
import type { Route } from './routes';

/** Couleur du papier : elle chauffe à mesure que les relances avancent. */
export type Teinte = 'bleu' | 'paille' | 'saumon' | 'rose' | 'encre' | 'vert';

const TEINTES: Record<EtapeId, Teinte> = { rappel: 'bleu', relance: 'paille', ferme: 'saumon', demeure: 'rose', suites: 'encre' };

export function teinte(f: Facture, suite: ProchaineEtape | null, aujourdhui: Jour): Teinte {
  if (f.soldeeLe) return 'vert';
  if (f.echeance >= aujourdhui) return 'bleu';
  return suite ? TEINTES[suite.etape] : 'encre';
}

const A_FAIRE: Record<EtapeId, string> = {
  rappel: 'Rappel amical à envoyer',
  relance: 'Relance à envoyer',
  ferme: 'Relance ferme à envoyer',
  demeure: 'Mise en demeure à envoyer',
  suites: 'Procédure à lancer',
};

const PREVUE: Record<EtapeId, string> = {
  rappel: 'Rappel amical',
  relance: 'Relance',
  ferme: 'Relance ferme',
  demeure: 'Mise en demeure',
  suites: 'Procédure',
};

export function statut(f: Facture, suite: ProchaineEtape | null, aujourdhui: Jour): string {
  if (f.soldeeLe) return `Réglée le ${dateCourte(f.soldeeLe)}`;
  if (f.echeance >= aujourdhui) return f.echeance === aujourdhui ? 'À régler aujourd’hui' : `À régler avant le ${dateCourte(f.echeance)}`;
  if (!suite) return 'Procédure en cours';
  if (suite.promesse === 'non_tenue') return `N’a pas payé le ${dateCourte(f.promesse as Jour)} comme promis`;
  if (suite.promesse === 'en_cours') return `Promet de payer le ${dateCourte(f.promesse as Jour)}`;
  return suite.due ? A_FAIRE[suite.etape] : `${PREVUE[suite.etape]} le ${dateCourte(suite.date)}`;
}

export const VERBE: Record<EtapeId, string> = {
  rappel: 'Envoyer le rappel',
  relance: 'Envoyer la relance',
  ferme: 'Envoyer la relance ferme',
  demeure: 'Préparer la mise en demeure',
  suites: 'Choisir la procédure',
};

export function routeEtape(id: string, etape: EtapeId): Route {
  if (etape === 'demeure' || etape === 'suites') return { nom: etape, id };
  return { nom: 'message', id, etape };
}

/** Empêche un numéro comme F-2026-031 d'être coupé en deux au bout d'une ligne. À l'écran seulement. */
export function insecable(texte: string): string {
  return texte.replace(/(\w)-(?=\d|dessous)/g, '$1-\u2060');
}
