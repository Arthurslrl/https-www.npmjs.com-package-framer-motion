import type { Facture } from '../../src/domaine/types';

/** Facture de référence des tests : 1 200 € TTC échue le 30 novembre 2026, client professionnel. */
export function facture(modif: Omit<Partial<Facture>, 'client'> & { client?: Partial<Facture['client']> } = {}): Facture {
  const { client, ...reste } = modif;
  return {
    id: 'f1',
    numero: '2026-041',
    objet: 'Refonte du site',
    client: { nom: 'Atelier Morvan', type: 'entreprise', email: 'compta@morvan.test', telephone: '', adresse: '', ...client },
    montant: 120000,
    emission: '2026-10-31',
    echeance: '2026-11-30',
    tauxContrat: null,
    paiements: [],
    actions: [],
    promesse: null,
    soldeeLe: null,
    creeLe: '2026-12-01',
    ...reste,
  };
}
