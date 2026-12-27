import { useSyncExternalStore } from 'react';
import { CLES, ecrire, garderDurablement, lire } from '../appareil/coffre';
import { EST_NATIF } from '../appareil/partage';
import { LIMITE_GRATUITE, SITE } from '../config';
import { jourDepuisDate, type Jour } from '../domaine/dates';
import { decompte } from '../domaine/penalites';
import { lireTable, TAUX_OFFICIELS, type TauxSemestre } from '../domaine/taux';
import type { Canal, EtapeId, Facture } from '../domaine/types';
import { DONNEES_VIDES, lireDonnees, type Donnees, type Reglages } from './donnees';

export interface Etat {
  pret: boolean;
  donnees: Donnees;
  taux: TauxSemestre[];
  aujourdhui: Jour;
  pro: boolean;
  /** Message à afficher en haut de l'écran quand l'enregistrement ne marche pas. */
  alerte: string | null;
}

let etat: Etat = { pret: false, donnees: DONNEES_VIDES, taux: TAUX_OFFICIELS, aujourdhui: jourDepuisDate(new Date()), pro: false, alerte: null };

const abonnes = new Set<() => void>();

function changer(modif: Partial<Etat>): void {
  etat = { ...etat, ...modif };
  for (const prevenir of abonnes) prevenir();
}

export const lireEtat = (): Etat => etat;

export function abonner(rappel: () => void): () => void {
  abonnes.add(rappel);
  return () => abonnes.delete(rappel);
}

export function useEtat<T>(choisir: (e: Etat) => T): T {
  return useSyncExternalStore(abonner, () => choisir(etat));
}

const ECHEC_ECRITURE = 'Vos factures ne s’enregistrent pas sur cet appareil. Exportez une sauvegarde dans les réglages avant de fermer.';

function enregistrer(donnees: Donnees): void {
  changer({ donnees });
  void ecrire(CLES.donnees, JSON.stringify(donnees)).then((ok) => {
    if (!ok) changer({ alerte: ECHEC_ECRITURE });
    else if (etat.alerte === ECHEC_ECRITURE) changer({ alerte: null });
  });
}

export async function demarrer(): Promise<void> {
  const [brut, tauxBruts] = await Promise.all([lire(CLES.donnees), lire(CLES.taux)]);
  let donnees = DONNEES_VIDES;
  let alerte: string | null = null;
  if (brut) {
    const lues = lireDonnees(analyser(brut));
    if (lues) donnees = lues;
    else {
      // On garde l'original de côté : rien n'est perdu, même si l'app ne sait pas le relire.
      await ecrire(CLES.abimees, brut);
      alerte = 'Vos factures enregistrées sont illisibles. Importez votre dernière sauvegarde dans les réglages.';
    }
  }
  const taux = (tauxBruts && lireTable(analyser(tauxBruts))) || TAUX_OFFICIELS;
  changer({ pret: true, donnees, taux, alerte });
  garderDurablement();
  void actualiserTaux();
  suivreLeJour();
}

function analyser(texte: string): unknown {
  try {
    return JSON.parse(texte);
  } catch {
    return null;
  }
}

/** Les applis des stores vivent plus longtemps qu'un semestre : elles relisent la table publiée sur le site. */
async function actualiserTaux(): Promise<void> {
  if (!EST_NATIF || !SITE) return;
  try {
    const table = lireTable(await (await fetch(`${SITE}/taux.json`, { cache: 'no-cache' })).json());
    if (!table || table.length <= etat.taux.length) return;
    changer({ taux: table });
    await ecrire(CLES.taux, JSON.stringify({ semestres: table }));
  } catch {
    /* Hors connexion : on garde les taux connus. */
  }
}

/** Recalcule les sommes quand la date change, même si l'app est restée ouverte toute la nuit. */
function suivreLeJour(): void {
  const verifier = () => {
    const aujourdhui = jourDepuisDate(new Date());
    if (aujourdhui !== etat.aujourdhui) changer({ aujourdhui });
  };
  document.addEventListener('visibilitychange', verifier);
  setInterval(verifier, 60_000);
}

export function nouvelIdentifiant(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), (o) => (o % 36).toString(36)).join('');
}

const majFactures = (factures: Facture[]): void => enregistrer({ ...etat.donnees, factures });

function majFacture(id: string, modifier: (f: Facture) => Facture): void {
  majFactures(etat.donnees.factures.map((f) => (f.id === id ? modifier(f) : f)));
}

export const facturesOuvertes = (d: Donnees): Facture[] => d.factures.filter((f) => !f.soldeeLe);

export const peutAjouter = (e: Etat): boolean => e.pro || facturesOuvertes(e.donnees).length < LIMITE_GRATUITE;

export const ajouterFacture = (f: Facture): void => majFactures([f, ...etat.donnees.factures]);

export const remplacerFacture = (f: Facture): void => majFacture(f.id, () => f);

/** Supprime une facture et rend de quoi annuler, à sa place d'origine. */
export function supprimerFacture(id: string): () => void {
  const rang = etat.donnees.factures.findIndex((f) => f.id === id);
  const retiree = etat.donnees.factures[rang];
  majFactures(etat.donnees.factures.filter((f) => f.id !== id));
  return () => {
    if (retiree && !etat.donnees.factures.some((f) => f.id === id)) majFactures(etat.donnees.factures.toSpliced(rang, 0, retiree));
  };
}

/** Note une démarche faite. Une nouvelle démarche remplace la promesse en cours. */
export function noterAction(id: string, etape: EtapeId, canal: Canal, date: Jour): void {
  majFacture(id, (f) => ({ ...f, promesse: null, actions: [...f.actions, { id: nouvelIdentifiant(), etape, canal, date }] }));
}

export const retirerAction = (id: string, actionId: string): void => majFacture(id, (f) => ({ ...f, actions: f.actions.filter((a) => a.id !== actionId) }));

export const noterPromesse = (id: string, promesse: Jour | null): void => majFacture(id, (f) => ({ ...f, promesse }));

/** Enregistre une somme reçue. Rend true si plus rien n'est dû : la facture est alors réglée. */
export function noterPaiement(id: string, montant: number, date: Jour): boolean {
  let reglee = false;
  majFacture(id, (f) => {
    const suivante = { ...f, promesse: null, paiements: [...f.paiements, { id: nouvelIdentifiant(), montant, date }] };
    reglee = decompte(suivante, suivante.paiements.reduce((j, p) => (p.date > j ? p.date : j), date), etat.taux).total === 0;
    return reglee ? { ...suivante, soldeeLe: date } : suivante;
  });
  return reglee;
}

export const retirerPaiement = (id: string, paiementId: string): void =>
  majFacture(id, (f) => ({ ...f, soldeeLe: null, paiements: f.paiements.filter((p) => p.id !== paiementId) }));

/** Classe la facture sans réclamer ce qui reste. */
export const clore = (id: string, date: Jour): void => majFacture(id, (f) => ({ ...f, promesse: null, soldeeLe: date }));

export const rouvrir = (id: string): void => majFacture(id, (f) => ({ ...f, soldeeLe: null }));

export const majReglages = (modif: Partial<Reglages>): void => enregistrer({ ...etat.donnees, reglages: { ...etat.donnees.reglages, ...modif } });

export const remplacerDonnees = (donnees: Donnees): void => {
  changer({ alerte: null });
  enregistrer(donnees);
};

export const definirPro = (pro: boolean): void => {
  if (pro !== etat.pro) changer({ pro });
};
