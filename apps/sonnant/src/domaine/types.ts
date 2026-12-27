import type { Jour } from './dates';

export type TypeClient = 'entreprise' | 'particulier';
export type EtapeId = 'rappel' | 'relance' | 'ferme' | 'demeure' | 'suites';
export type Canal = 'email' | 'sms' | 'whatsapp' | 'copie' | 'courrier' | 'recommande' | 'autre';
export type Rythme = 'souple' | 'normal' | 'rapide';

export interface Client {
  nom: string;
  type: TypeClient;
  email: string;
  telephone: string;
  adresse: string;
}

/** Somme reçue du client, en centimes. */
export interface Paiement {
  id: string;
  date: Jour;
  montant: number;
}

/** Démarche déjà faite auprès du client. */
export interface Action {
  id: string;
  etape: EtapeId;
  date: Jour;
  canal: Canal;
}

export interface Facture {
  id: string;
  numero: string;
  objet: string;
  client: Client;
  /** Montant TTC, en centimes. */
  montant: number;
  emission: Jour | null;
  echeance: Jour;
  /** Taux annuel prévu par le contrat ou les CGV, en centièmes de pour cent. null : taux légal par défaut. */
  tauxContrat: number | null;
  paiements: Paiement[];
  actions: Action[];
  promesse: Jour | null;
  soldeeLe: Jour | null;
  creeLe: Jour;
}
