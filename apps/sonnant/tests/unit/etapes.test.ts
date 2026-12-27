import { describe, expect, it } from 'vitest';
import { prochaineEtape } from '../../src/domaine/etapes';
import type { Action, EtapeId } from '../../src/domaine/types';
import { facture } from './usine';

const fait = (etape: EtapeId, date: string): Action => ({ id: etape + date, etape, date, canal: 'email' });

describe('prochaine étape, rythme normal', () => {
  it('attend l’échéance', () => {
    expect(prochaineEtape(facture({ echeance: '2027-01-15' }), '2026-12-27', 'normal')).toMatchObject({ etape: 'rappel', date: '2027-01-16', due: false });
  });
  it('propose le rappel dès le lendemain de l’échéance', () => {
    expect(prochaineEtape(facture({ echeance: '2026-12-26' }), '2026-12-27', 'normal')).toMatchObject({ etape: 'rappel', due: true });
  });
  it('n’envoie pas un petit rappel poli à un client très en retard jamais relancé', () => {
    expect(prochaineEtape(facture({ echeance: '2026-12-15' }), '2026-12-27', 'normal')).toMatchObject({ etape: 'relance', due: true });
    expect(prochaineEtape(facture({ echeance: '2026-10-01' }), '2026-12-27', 'normal')).toMatchObject({ etape: 'ferme', due: true });
  });
  it('laisse le temps au client de répondre avant l’étape suivante', () => {
    const f = facture({ echeance: '2026-10-01', actions: [fait('relance', '2026-12-26')] });
    expect(prochaineEtape(f, '2026-12-27', 'normal')).toMatchObject({ etape: 'ferme', date: '2027-01-02', due: false });
  });
  it('suit l’ordre rappel, relance, ferme, demeure, suites', () => {
    const f = facture({ echeance: '2026-11-30', actions: [fait('rappel', '2026-12-01')] });
    expect(prochaineEtape(f, '2026-12-08', 'normal')).toMatchObject({ etape: 'relance', date: '2026-12-08', due: true });
    f.actions.push(fait('relance', '2026-12-08'));
    expect(prochaineEtape(f, '2026-12-15', 'normal')).toMatchObject({ etape: 'ferme', date: '2026-12-15', due: true });
    f.actions.push(fait('ferme', '2026-12-15'));
    expect(prochaineEtape(f, '2026-12-27', 'normal')).toMatchObject({ etape: 'demeure', date: '2026-12-30', due: false });
    f.actions.push(fait('demeure', '2026-12-30'));
    expect(prochaineEtape(f, '2027-01-14', 'normal')).toMatchObject({ etape: 'suites', date: '2027-01-14', due: true });
    f.actions.push(fait('suites', '2027-01-14'));
    expect(prochaineEtape(f, '2027-01-20', 'normal')).toBeNull();
  });
  it('respecte une promesse de paiement puis reprend le lendemain', () => {
    const f = facture({ actions: [fait('rappel', '2026-12-01')], promesse: '2027-01-05' });
    expect(prochaineEtape(f, '2026-12-27', 'normal')).toMatchObject({ etape: 'relance', date: '2027-01-06', due: false, promesse: 'en_cours' });
    expect(prochaineEtape(f, '2027-01-06', 'normal')).toMatchObject({ etape: 'relance', due: true, promesse: 'non_tenue' });
  });
  it('s’arrête quand la facture est réglée', () => {
    expect(prochaineEtape(facture({ soldeeLe: '2026-12-10' }), '2026-12-27', 'normal')).toBeNull();
  });
  it('change de cadence selon le réglage', () => {
    const f = facture({ echeance: '2026-12-25' });
    expect(prochaineEtape(f, '2026-12-27', 'souple')).toMatchObject({ etape: 'rappel', date: '2026-12-30', due: false });
    expect(prochaineEtape(f, '2026-12-27', 'rapide')).toMatchObject({ etape: 'rappel', date: '2026-12-26', due: true });
  });
});
