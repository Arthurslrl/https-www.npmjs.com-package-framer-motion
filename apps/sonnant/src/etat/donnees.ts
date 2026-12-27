import { estJour } from '../domaine/dates';
import type { Emetteur } from '../domaine/messages';
import type { Action, Canal, Client, EtapeId, Facture, Paiement, Rythme } from '../domaine/types';

export interface Reglages {
  emetteur: Emetteur;
  rythme: Rythme;
  /** Taux annuel des CGV proposé par défaut, en centièmes de pour cent. */
  tauxContrat: number | null;
  /** Notifications sur l'appareil quand une étape arrive. */
  rappels: boolean;
}

export interface Donnees {
  version: 1;
  factures: Facture[];
  reglages: Reglages;
}

export const EMETTEUR_VIDE: Emetteur = { nom: '', adresse: '', siret: '', email: '', telephone: '', iban: '' };

export const DONNEES_VIDES: Donnees = {
  version: 1,
  factures: [],
  reglages: { emetteur: EMETTEUR_VIDE, rythme: 'normal', tauxContrat: null, rappels: false },
};

type Objet = Record<string, unknown>;

const ETAPES: EtapeId[] = ['rappel', 'relance', 'ferme', 'demeure', 'suites'];
const CANAUX: Canal[] = ['email', 'sms', 'whatsapp', 'copie', 'courrier', 'recommande', 'autre'];
const RYTHMES: Rythme[] = ['souple', 'normal', 'rapide'];

const estObjet = (x: unknown): x is Objet => typeof x === 'object' && x !== null && !Array.isArray(x);
const estIdentifiant = (x: unknown): x is string => typeof x === 'string' && /^[\w-]{1,64}$/.test(x);
const estCentimes = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) > 0;
const estTaux = (x: unknown): x is number => Number.isInteger(x) && (x as number) > 0 && (x as number) <= 10_000;
const estJourOuVide = (x: unknown): x is string | null => x === null || estJour(x);
const texte = (x: unknown): string => (typeof x === 'string' ? x.slice(0, 2000) : '');

/** Une seule entrée abîmée fait échouer toute la lecture : mieux vaut refuser que perdre une facture en silence. */
class Illisible extends Error {}

function exiger(condition: boolean): asserts condition {
  if (!condition) throw new Illisible();
}

function lireClient(x: unknown): Client {
  exiger(estObjet(x) && typeof x.nom === 'string' && (x.type === 'entreprise' || x.type === 'particulier'));
  return { nom: texte(x.nom), type: x.type, email: texte(x.email), telephone: texte(x.telephone), adresse: texte(x.adresse) };
}

function lirePaiement(x: unknown): Paiement {
  exiger(estObjet(x) && estIdentifiant(x.id) && estJour(x.date) && estCentimes(x.montant));
  return { id: x.id, date: x.date, montant: x.montant };
}

function lireAction(x: unknown): Action {
  exiger(estObjet(x) && estIdentifiant(x.id) && estJour(x.date));
  exiger(ETAPES.includes(x.etape as EtapeId) && CANAUX.includes(x.canal as Canal));
  return { id: x.id, etape: x.etape as EtapeId, date: x.date, canal: x.canal as Canal };
}

function lireFacture(x: unknown): Facture {
  exiger(estObjet(x) && estIdentifiant(x.id) && estCentimes(x.montant) && estJour(x.echeance) && estJour(x.creeLe));
  exiger(estJourOuVide(x.emission) && estJourOuVide(x.promesse) && estJourOuVide(x.soldeeLe));
  exiger((x.tauxContrat === null || estTaux(x.tauxContrat)) && Array.isArray(x.paiements) && Array.isArray(x.actions));
  return {
    id: x.id,
    numero: texte(x.numero),
    objet: texte(x.objet),
    client: lireClient(x.client),
    montant: x.montant,
    emission: x.emission,
    echeance: x.echeance,
    tauxContrat: x.tauxContrat,
    paiements: x.paiements.map(lirePaiement),
    actions: x.actions.map(lireAction),
    promesse: x.promesse,
    soldeeLe: x.soldeeLe,
    creeLe: x.creeLe,
  };
}

function lireReglages(x: unknown): Reglages {
  const r = estObjet(x) ? x : {};
  const e = estObjet(r.emetteur) ? r.emetteur : {};
  return {
    emetteur: {
      nom: texte(e.nom),
      adresse: texte(e.adresse),
      siret: texte(e.siret),
      email: texte(e.email),
      telephone: texte(e.telephone),
      iban: texte(e.iban),
    },
    rythme: RYTHMES.includes(r.rythme as Rythme) ? (r.rythme as Rythme) : 'normal',
    tauxContrat: estTaux(r.tauxContrat) ? r.tauxContrat : null,
    rappels: r.rappels === true,
  };
}

/** Lit une sauvegarde (stockage local ou fichier importé). null si elle n'est pas fiable. */
export function lireDonnees(x: unknown): Donnees | null {
  try {
    exiger(estObjet(x) && x.version === 1 && Array.isArray(x.factures));
    const factures = x.factures.map(lireFacture);
    exiger(new Set(factures.map((f) => f.id)).size === factures.length);
    return { version: 1, factures, reglages: lireReglages(x.reglages) };
  } catch (erreur) {
    if (erreur instanceof Illisible) return null;
    throw erreur;
  }
}
