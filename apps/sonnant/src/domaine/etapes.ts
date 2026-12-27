import { ajouterJours, ecartJours, maxJour, type Jour } from './dates';
import type { EtapeId, Facture, Rythme } from './types';

export const ORDRE: EtapeId[] = ['rappel', 'relance', 'ferme', 'demeure', 'suites'];

export const NOM_ETAPE: Record<EtapeId, string> = {
  rappel: 'Rappel amical',
  relance: 'Relance',
  ferme: 'Relance ferme',
  demeure: 'Mise en demeure',
  suites: 'Procédure',
};

/** Jours après l'échéance où chaque étape devient utile. */
export const CALENDRIER: Record<Rythme, Record<EtapeId, number>> = {
  souple: { rappel: 5, relance: 15, ferme: 30, demeure: 45, suites: 60 },
  normal: { rappel: 1, relance: 8, ferme: 15, demeure: 30, suites: 45 },
  rapide: { rappel: 1, relance: 5, ferme: 10, demeure: 15, suites: 23 },
};

/** Délai laissé au client dans la mise en demeure, en jours. */
export const delaiDemeure = (rythme: Rythme): number => CALENDRIER[rythme].suites - CALENDRIER[rythme].demeure;

export interface ProchaineEtape {
  etape: EtapeId;
  date: Jour;
  /** Vrai si c'est à faire aujourd'hui ou si c'est en attente depuis plus longtemps. */
  due: boolean;
  promesse: 'en_cours' | 'non_tenue' | null;
}

export function prochaineEtape(f: Facture, aujourdhui: Jour, rythme: Rythme): ProchaineEtape | null {
  if (f.soldeeLe) return null;
  const jours = CALENDRIER[rythme];
  const etape = etapeSuivante(f, aujourdhui, rythme);
  if (!etape) return null;

  if (f.promesse) {
    const date = ajouterJours(f.promesse, 1);
    const due = date <= aujourdhui;
    return { etape, date, due, promesse: due ? 'non_tenue' : 'en_cours' };
  }

  let date = ajouterJours(f.echeance, jours[etape]);
  const derniere = f.actions.map((a) => a.date).sort().at(-1);
  if (derniere) {
    const precedente = ORDRE[ORDRE.indexOf(etape) - 1];
    date = maxJour(date, ajouterJours(derniere, jours[etape] - jours[precedente]));
  }
  return { etape, date, due: date <= aujourdhui, promesse: null };
}

function etapeSuivante(f: Facture, aujourdhui: Jour, rythme: Rythme): EtapeId | null {
  if (f.actions.length > 0) {
    const plusLoin = Math.max(...f.actions.map((a) => ORDRE.indexOf(a.etape)));
    return ORDRE[plusLoin + 1] ?? null;
  }
  // Un client jamais relancé et déjà très en retard ne reçoit pas un petit rappel poli.
  const retard = ecartJours(f.echeance, aujourdhui);
  if (retard < CALENDRIER[rythme].relance) return 'rappel';
  if (retard < CALENDRIER[rythme].demeure) return 'relance';
  return 'ferme';
}
