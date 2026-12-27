// Jeu de données fictif partagé par les tests de bout en bout et les captures. Horloge fixée au 27 décembre 2026.
export const AUJOURDHUI = '2026-12-27T10:00:00';

const client = (nom, type = 'entreprise', plus = {}) => ({ nom, type, email: '', telephone: '', adresse: '', ...plus });
const facture = (id, plus) => ({ id, numero: '', objet: '', montant: 100000, emission: null, echeance: '2026-12-01', tauxContrat: null, paiements: [], actions: [], promesse: null, soldeeLe: null, creeLe: '2026-10-01', ...plus });

export const REGLAGES = {
  emetteur: { nom: 'Atelier Morvan', adresse: '14 rue des Tanneurs\n35000 Rennes', siret: '', email: 'contact@exemple.fr', telephone: '', iban: '' },
  rythme: 'normal',
  tauxContrat: null,
  rappels: false,
};

export const DONNEES = {
  version: 1,
  reglages: REGLAGES,
  factures: [
    facture('f1', { numero: 'F-2026-031', objet: 'Pose de menuiseries', client: client('Garage Lemoine', 'entreprise', { email: 'compta@exemple.fr', telephone: '06 12 34 56 78', adresse: '3 zone des Prés\n35136 Saint-Jacques' }), montant: 248000, emission: '2026-09-15', echeance: '2026-10-15', actions: [{ id: 'a1', etape: 'rappel', date: '2026-10-19', canal: 'email' }, { id: 'a2', etape: 'relance', date: '2026-10-31', canal: 'sms' }, { id: 'a3', etape: 'ferme', date: '2026-11-16', canal: 'email' }] }),
    facture('f2', { numero: 'F-2026-038', client: client('Boulangerie Kerjean'), montant: 86000, echeance: '2026-12-08', actions: [{ id: 'b1', etape: 'rappel', date: '2026-12-12', canal: 'whatsapp' }] }),
    facture('f3', { numero: 'F-2026-019', client: client('SCI Les Trois Ormes de la Vallée du Couesnon'), montant: 512050, echeance: '2026-08-31', paiements: [{ id: 'p1', date: '2026-10-05', montant: 150000 }], actions: [{ id: 'c1', etape: 'rappel', date: '2026-09-04', canal: 'email' }, { id: 'c2', etape: 'relance', date: '2026-09-15', canal: 'email' }, { id: 'c3', etape: 'ferme', date: '2026-10-01', canal: 'email' }, { id: 'c4', etape: 'demeure', date: '2026-12-10', canal: 'recommande' }] }),
    facture('f4', { numero: 'F-2026-041', client: client('Mme Delaunay', 'particulier', { telephone: '0698765432' }), montant: 34000, echeance: '2026-12-20' }),
    facture('f5', { numero: 'F-2026-044', client: client('Studio Pixelle'), montant: 120000, echeance: '2027-01-15' }),
    facture('f6', { numero: 'F-2026-012', client: client('Garage Lemoine'), montant: 90000, echeance: '2026-05-31', paiements: [{ id: 'p2', date: '2026-07-20', montant: 95500 }], soldeeLe: '2026-07-20' }),
    facture('f7', { numero: 'F-2026-007', client: client('Boulangerie Kerjean'), montant: 42000, echeance: '2026-03-31', paiements: [{ id: 'p3', date: '2026-04-12', montant: 42000 }], soldeeLe: '2026-04-12' }),
  ],
};
