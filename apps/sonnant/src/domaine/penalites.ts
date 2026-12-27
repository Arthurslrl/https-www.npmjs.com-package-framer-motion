import { ajouterAnnees, ajouterJours, ecartJours, finDeSemestre, maxJour, minJour, semestreDe, type Jour } from './dates';
import { tauxLegal, tauxPenalites, type TauxRetenu, type TauxSemestre } from './taux';
import type { Facture } from './types';

/** Indemnité forfaitaire pour frais de recouvrement, article D441-5 du code de commerce. */
export const INDEMNITE = 4000;

/** Période pendant laquelle ni la somme due ni le taux ne changent. */
export interface LigneDecompte {
  du: Jour;
  au: Jour;
  jours: number;
  base: number;
  taux: number;
  montant: number;
  provisoire: boolean;
}

export interface Decompte {
  joursRetard: number;
  facture: number;
  verse: number;
  resteFacture: number;
  penalites: number;
  indemnite: number;
  total: number;
  /** Ce que la journée suivante ajoutera. */
  parJour: number;
  lignes: LigneDecompte[];
  provisoire: boolean;
}

/** base × jours × taux / 365, arrondi au centime le plus proche, sans virgule flottante. */
function interets(base: number, jours: number, taux: number): number {
  const numerateur = BigInt(base) * BigInt(jours) * BigInt(taux);
  const diviseur = 3_650_000n;
  return Number((numerateur * 2n + diviseur) / (diviseur * 2n));
}

/** Reste dû sur le principal un jour donné. Un versement compte à partir du lendemain. */
function baseDuJour(f: Facture, jour: Jour): number {
  const verse = f.paiements.reduce((s, p) => (p.date < jour ? s + p.montant : s), 0);
  return Math.max(0, f.montant - verse);
}

/** Premier jour où des pénalités courent, ou null si rien ne court encore. */
function debutDesPenalites(f: Facture): Jour | null {
  const lendemain = ajouterJours(f.echeance, 1);
  if (f.client.type === 'entreprise') return lendemain;
  const demeure = f.actions.filter((a) => a.etape === 'demeure').map((a) => a.date).sort()[0];
  return demeure ? maxJour(lendemain, ajouterJours(demeure, 1)) : null;
}

function tauxDuJour(f: Facture, jour: Jour, table: TauxSemestre[]): TauxRetenu {
  const semestre = semestreDe(jour);
  if (f.client.type === 'particulier') return tauxLegal(semestre, table);
  if (f.tauxContrat !== null) return { bp: f.tauxContrat, provisoire: false };
  return tauxPenalites(semestre, table);
}

/** Tout ce que le client doit au jour demandé, ligne par ligne. */
export function decompte(f: Facture, auJour: Jour, table: TauxSemestre[]): Decompte {
  const fin = f.soldeeLe ? minJour(f.soldeeLe, auJour) : auJour;
  const professionnel = f.client.type === 'entreprise';
  const debut = debutDesPenalites(f);
  const lignes: LigneDecompte[] = [];

  for (let jour = debut; jour !== null && jour <= fin; ) {
    const base = baseDuJour(f, jour);
    if (base === 0) break;
    const depart: Jour = jour;
    const tauxFixe = professionnel && f.tauxContrat !== null;
    let au = tauxFixe ? fin : minJour(fin, finDeSemestre(depart));
    for (const p of f.paiements) if (p.date >= depart && p.date < au) au = p.date;
    const jours = ecartJours(depart, au) + 1;
    const { bp, provisoire } = tauxDuJour(f, depart, table);
    lignes.push({ du: depart, au, jours, base, taux: bp, montant: interets(base, jours, bp), provisoire });
    jour = ajouterJours(au, 1);
  }

  const verse = f.paiements.reduce((s, p) => (p.date <= auJour ? s + p.montant : s), 0);
  const penalites = lignes.reduce((s, l) => s + l.montant, 0);
  const enRetard = fin > f.echeance && baseDuJour(f, ajouterJours(f.echeance, 1)) > 0;
  const indemnite = professionnel && enRetard ? INDEMNITE : 0;

  const demain = ajouterJours(auJour, 1);
  const court = f.soldeeLe === null && debut !== null && demain >= debut;
  const parJour = court ? interets(baseDuJour(f, demain), 1, tauxDuJour(f, demain, table).bp) : 0;

  return {
    joursRetard: enRetard ? joursDeRetard(f, fin) : 0,
    facture: f.montant,
    verse,
    resteFacture: Math.max(0, f.montant - verse),
    penalites,
    indemnite,
    total: Math.max(0, f.montant + penalites + indemnite - verse),
    parJour,
    lignes,
    provisoire: lignes.some((l) => l.provisoire),
  };
}

/** Jours écoulés depuis l'échéance, arrêtés au jour où le principal a été payé en entier. */
function joursDeRetard(f: Facture, fin: Jour): number {
  let cumul = 0;
  for (const p of [...f.paiements].sort((a, b) => a.date.localeCompare(b.date))) {
    cumul += p.montant;
    if (cumul >= f.montant) return Math.max(0, ecartJours(f.echeance, minJour(p.date, fin)));
  }
  return ecartJours(f.echeance, fin);
}

/**
 * Dernier jour pour agir en justice : 5 ans entre professionnels, 2 ans contre un particulier.
 * Pour un particulier, on part de la date d'émission quand on la connaît : c'est la lecture la plus prudente.
 */
export function prescription(f: Facture): Jour {
  return f.client.type === 'entreprise' ? ajouterAnnees(f.echeance, 5) : ajouterAnnees(f.emission ?? f.echeance, 2);
}
