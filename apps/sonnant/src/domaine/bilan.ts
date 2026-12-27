import { ecartJours, type Jour } from './dates';
import { decompte } from './penalites';
import type { TauxSemestre } from './taux';
import type { Facture } from './types';

export interface Du {
  total: number;
  factures: number;
  /** Pénalités et indemnités, versements déduits du principal d'abord. */
  frais: number;
  parJour: number;
}

/** Ce que l'ensemble des clients en retard doit aujourd'hui. */
export function totalDu(factures: Facture[], aujourdhui: Jour, table: TauxSemestre[]): Du {
  const du: Du = { total: 0, factures: 0, frais: 0, parJour: 0 };
  for (const f of factures) {
    if (f.soldeeLe || f.echeance >= aujourdhui) continue;
    const d = decompte(f, aujourdhui, table);
    du.total += d.total;
    du.factures += Math.min(d.resteFacture, d.total);
    du.frais += Math.max(0, d.total - d.resteFacture);
    du.parJour += d.parJour;
  }
  return du;
}

export const recu = (f: Facture): number => f.paiements.reduce((s, p) => s + p.montant, 0);
export const fraisRecus = (f: Facture): number => Math.max(0, recu(f) - f.montant);

export interface BilanEncaisse {
  total: number;
  frais: number;
  nombre: number;
}

export function bilanEncaisse(factures: Facture[]): BilanEncaisse {
  return factures.reduce((b, f) => ({ total: b.total + recu(f), frais: b.frais + fraisRecus(f), nombre: b.nombre + (f.soldeeLe ? 1 : 0) }), { total: 0, frais: 0, nombre: 0 });
}

export interface RetardClient {
  nom: string;
  joursMoyens: number;
  nombre: number;
}

/** Retard moyen par client sur les factures réglées, du plus lent au plus ponctuel. */
export function retardsParClient(factures: Facture[]): RetardClient[] {
  const groupes = new Map<string, { nom: string; jours: number[] }>();
  for (const f of factures) {
    if (!f.soldeeLe) continue;
    const cle = f.client.nom.trim().toLocaleLowerCase('fr');
    const groupe = groupes.get(cle) ?? { nom: f.client.nom.trim(), jours: [] };
    groupe.jours.push(Math.max(0, ecartJours(f.echeance, f.soldeeLe)));
    groupes.set(cle, groupe);
  }
  return [...groupes.values()]
    .map(({ nom, jours }) => ({ nom, nombre: jours.length, joursMoyens: Math.round(jours.reduce((a, b) => a + b, 0) / jours.length) }))
    .sort((a, b) => b.joursMoyens - a.joursMoyens);
}
