import { describe, expect, it } from 'vitest';
import { DONNEES_VIDES, lireDonnees } from '../../src/etat/donnees';
import { facture } from './usine';

describe('lecture d’une sauvegarde', () => {
  it('relit à l’identique ce qu’on a écrit', () => {
    const d = { ...DONNEES_VIDES, factures: [facture({ paiements: [{ id: 'p', date: '2026-12-15', montant: 50000 }], actions: [{ id: 'a', etape: 'rappel', date: '2026-12-01', canal: 'email' }] })] };
    expect(lireDonnees(JSON.parse(JSON.stringify(d)))).toEqual(d);
  });
  it('refuse un fichier qui n’est pas une sauvegarde Sonnant', () => {
    for (const x of [null, 42, 'texte', [], {}, { version: 99, factures: [] }, { version: 1, factures: 'non' }]) expect(lireDonnees(x)).toBeNull();
  });
  it('refuse tout le fichier si une facture est abîmée, plutôt que d’en perdre une en silence', () => {
    const bonne = facture();
    for (const mauvaise of [{ ...bonne, montant: -5 }, { ...bonne, montant: 12.5 }, { ...bonne, echeance: '2026-02-30' }, { ...bonne, client: null }, { ...bonne, paiements: [{ id: 'p', date: 'hier', montant: 1 }] }, { ...bonne, actions: [{ id: 'a', etape: 'x', date: '2026-12-01', canal: 'email' }] }]) {
      expect(lireDonnees({ ...DONNEES_VIDES, factures: [bonne, mauvaise] })).toBeNull();
    }
  });
  it('refuse deux factures portant le même identifiant', () => {
    expect(lireDonnees({ ...DONNEES_VIDES, factures: [facture(), facture()] })).toBeNull();
  });
  it('complète les réglages manquants avec les valeurs par défaut', () => {
    expect(lireDonnees({ version: 1, factures: [], reglages: { rythme: 'rapide' } })?.reglages).toMatchObject({ rythme: 'rapide', rappels: false, tauxContrat: null });
  });
});
