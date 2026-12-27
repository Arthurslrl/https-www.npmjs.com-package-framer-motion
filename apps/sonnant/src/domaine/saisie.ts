import { formaterTaux, lireMontant } from './argent';
import { estEmail, numeroInternational } from './contact';
import { ajouterAnnees, estJour, type Jour } from './dates';
import type { TypeClient } from './types';

export type Avancement = 'jamais' | 'relance' | 'demeure';

export interface Saisie {
  nom: string;
  type: TypeClient;
  montant: string;
  echeance: string;
  numero: string;
  objet: string;
  emission: string;
  email: string;
  telephone: string;
  adresse: string;
  taux: string;
  avancement: Avancement;
  dateAvancement: string;
}

export type Erreurs = Partial<Record<keyof Saisie, string>>;

/** « 15 » ou « 12,4 » en centièmes de pour cent. */
export function lireTaux(saisie: string): number | null {
  const m = /^(\d{1,2})(?:[.,](\d{1,2}))?\s*%?$/.exec(saisie.trim());
  if (!m) return null;
  const taux = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  return taux > 0 ? taux : null;
}

export function verifier(s: Saisie, aujourdhui: Jour, plancher: number, echeanceConnue = ''): Erreurs {
  const e: Erreurs = {};
  if (!s.nom.trim()) e.nom = 'Indiquez le nom de votre client.';
  if (lireMontant(s.montant) === null) e.montant = 'Tapez un montant, par exemple 1500 ou 1500,50.';
  if (!estJour(s.echeance)) e.echeance = 'Choisissez la date limite de paiement.';
  else if (s.echeance !== echeanceConnue && s.echeance < ajouterAnnees(aujourdhui, -5)) e.echeance = 'Cette facture a plus de cinq ans : elle ne peut plus être réclamée en justice.';
  if (s.emission && !estJour(s.emission)) e.emission = 'Cette date n’existe pas.';
  else if (s.emission && estJour(s.echeance) && s.emission > s.echeance) e.emission = 'La facture ne peut pas être émise après son échéance.';
  if (s.email.trim() && !estEmail(s.email)) e.email = 'Vérifiez l’adresse, par exemple compta@client.fr.';
  if (s.telephone.trim() && !numeroInternational(s.telephone)) e.telephone = 'Vérifiez le numéro, par exemple 06 12 34 56 78.';
  if (s.type === 'entreprise' && s.taux.trim()) {
    const taux = lireTaux(s.taux);
    if (taux === null) e.taux = 'Tapez un taux annuel, par exemple 15.';
    else if (taux < plancher) e.taux = `Le minimum légal est ${formaterTaux(plancher)}. Laissez vide pour le taux légal.`;
  }
  if (s.avancement !== 'jamais') {
    if (!estJour(s.dateAvancement)) e.dateAvancement = 'Choisissez la date d’envoi.';
    else if (s.dateAvancement > aujourdhui) e.dateAvancement = 'Cette date est dans le futur.';
  }
  return e;
}
