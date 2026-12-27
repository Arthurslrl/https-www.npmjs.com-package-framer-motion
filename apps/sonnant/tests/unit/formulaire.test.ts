import { describe, expect, it } from 'vitest';
import { lireTaux, verifier } from '../../src/domaine/saisie';

const saisie = (modif: Partial<Parameters<typeof verifier>[0]> = {}) => ({
  nom: 'Garage Lemoine', type: 'entreprise' as const, montant: '1 200,50', echeance: '2026-11-30', numero: '', objet: '', emission: '', email: '', telephone: '', adresse: '', taux: '', avancement: 'jamais' as const, dateAvancement: '', ...modif,
});
const erreurs = (modif: Parameters<typeof saisie>[0], connue = '') => Object.keys(verifier(saisie(modif), '2026-12-27', 825, connue));

describe('contrôle du formulaire', () => {
  it('accepte une facture minimale', () => expect(erreurs({})).toEqual([]));

  it('refuse ce qui manque ou n’existe pas', () => {
    expect(erreurs({ nom: ' ' })).toEqual(['nom']);
    for (const montant of ['', '0', '-5', 'abc', '12,345']) expect(erreurs({ montant })).toEqual(['montant']);
    for (const echeance of ['', '2026-02-30']) expect(erreurs({ echeance })).toEqual(['echeance']);
  });

  it('refuse une facture prescrite, mais laisse corriger une facture déjà suivie', () => {
    expect(erreurs({ echeance: '2021-12-26' })).toEqual(['echeance']);
    expect(erreurs({ echeance: '2021-12-27' })).toEqual([]);
    expect(erreurs({ echeance: '2021-12-26' }, '2021-12-26')).toEqual([]);
  });

  it('refuse des dates incohérentes', () => {
    expect(erreurs({ emission: '2026-12-01' })).toEqual(['emission']);
    expect(erreurs({ avancement: 'relance', dateAvancement: '2026-12-28' })).toEqual(['dateAvancement']);
  });

  it('refuse un taux sous le minimum légal, et l’ignore pour un particulier', () => {
    expect(erreurs({ taux: '8,24' })).toEqual(['taux']);
    expect(erreurs({ taux: '8,25' })).toEqual([]);
    expect(erreurs({ taux: '1', type: 'particulier' })).toEqual([]);
  });

  it('lit un taux tapé de plusieurs façons', () => {
    expect(['15', '12,4', '12.45 %', '8%'].map(lireTaux)).toEqual([1500, 1240, 1245, 800]);
    expect(['', '0', '120', '1,234', 'x'].map(lireTaux)).toEqual([null, null, null, null, null]);
  });
});
