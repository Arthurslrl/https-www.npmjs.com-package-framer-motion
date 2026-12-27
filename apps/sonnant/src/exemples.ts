import { ajouterJours, type Jour } from './domaine/dates';
import type { Action, Canal, EtapeId, Facture } from './domaine/types';
import { DONNEES_VIDES, type Donnees } from './etat/donnees';

/** Factures fictives datées par rapport à aujourd'hui, pour découvrir l'app dans l'aperçu et la version de test. */
export function exemples(aujourdhui: Jour): Donnees {
  const ilYA = (jours: number): Jour => ajouterJours(aujourdhui, -jours);
  const faites = (...liste: [EtapeId, number, Canal][]): Action[] => liste.map(([etape, jours, canal], i) => ({ id: `d${jours}${i}`, etape, date: ilYA(jours), canal }));
  const facture = (id: string, nom: string, montant: number, echeance: Jour, plus: Partial<Omit<Facture, 'client'>> & { client?: Partial<Facture['client']> } = {}): Facture => ({
    id,
    numero: '',
    objet: '',
    montant,
    emission: ajouterJours(echeance, -30),
    echeance,
    tauxContrat: null,
    paiements: [],
    actions: [],
    promesse: null,
    soldeeLe: null,
    creeLe: ajouterJours(echeance, -30),
    ...plus,
    client: { nom, type: 'entreprise', email: '', telephone: '', adresse: '', ...plus.client },
  });

  return {
    ...DONNEES_VIDES,
    reglages: { ...DONNEES_VIDES.reglages, emetteur: { ...DONNEES_VIDES.reglages.emetteur, nom: 'Atelier Morvan', adresse: '14 rue des Tanneurs\n35000 Rennes', email: 'contact@atelier-morvan.example' } },
    factures: [
      facture('ex1', 'Garage Lemoine', 248000, ilYA(73), {
        numero: 'F-031',
        objet: 'Pose de menuiseries',
        client: { email: 'compta@garage-lemoine.example', adresse: '3 zone des Prés\n35136 Saint-Jacques' },
        actions: faites(['rappel', 69, 'email'], ['relance', 57, 'sms'], ['ferme', 41, 'email']),
      }),
      facture('ex2', 'SCI Les Trois Ormes', 512050, ilYA(118), {
        numero: 'F-019',
        objet: 'Rénovation de l’escalier',
        client: { adresse: '8 allée des Ormes\n35300 Fougères' },
        paiements: [{ id: 'v1', date: ilYA(83), montant: 150000 }],
        actions: faites(['rappel', 114, 'email'], ['relance', 103, 'email'], ['ferme', 87, 'email'], ['demeure', 17, 'recommande']),
      }),
      facture('ex3', 'Boulangerie Kerjean', 86000, ilYA(19), { numero: 'F-038', objet: 'Comptoir', actions: faites(['rappel', 15, 'whatsapp']) }),
      facture('ex4', 'Mme Delaunay', 34000, ilYA(7), { numero: 'F-041', objet: 'Étagères', client: { type: 'particulier' } }),
      facture('ex5', 'Studio Pixelle', 120000, ajouterJours(aujourdhui, 19), { numero: 'F-044' }),
      facture('ex6', 'Garage Lemoine', 90000, ilYA(210), { numero: 'F-012', paiements: [{ id: 'v2', date: ilYA(160), montant: 95500 }], soldeeLe: ilYA(160) }),
      facture('ex7', 'Boulangerie Kerjean', 42000, ilYA(271), { numero: 'F-007', paiements: [{ id: 'v3', date: ilYA(259), montant: 42000 }], soldeeLe: ilYA(259) }),
    ],
  };
}
