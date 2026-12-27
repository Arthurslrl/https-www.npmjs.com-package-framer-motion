import { describe, expect, it } from 'vitest';
import { rappelsPrevus } from '../../src/appareil/rappels';
import { DONNEES_VIDES, type Donnees } from '../../src/etat/donnees';
import type { Action, Facture } from '../../src/domaine/types';
import { facture } from './usine';

const avec = (...factures: Facture[]): Donnees => ({ ...DONNEES_VIDES, factures });
const le = (iso: string, heure = 8) => new Date(`${iso}T${String(heure).padStart(2, '0')}:00:00`);
const faite = (etape: Action['etape'], date: string): Action => ({ id: `${etape}`, etape, date, canal: 'email' });

describe('rappels sur le téléphone', () => {
  it('prévient à 9 h le jour de l’étape, avec le bon texte et la bonne facture', () => {
    const [r] = rappelsPrevus(avec(facture({ echeance: '2026-12-28' })), '2026-12-27', le('2026-12-27'));
    expect(r.schedule.at.getHours()).toBe(9);
    expect(r.schedule.at > le('2026-12-28', 23)).toBe(true);
    expect(r.extra.facture).toBe('f1');
    expect(r.body).toContain('Atelier Morvan');
  });

  it('garde 9 h quand l’heure d’été commence entre-temps', () => {
    const [r] = rappelsPrevus(avec(facture({ echeance: '2027-03-27' })), '2027-03-20', le('2027-03-20'));
    expect(r.schedule.at.getHours()).toBe(9);
  });

  it('ne programme rien dans le passé, ni pour une facture réglée', () => {
    expect(rappelsPrevus(avec(facture()), '2026-12-27', le('2026-12-27'))).toEqual([]);
    expect(rappelsPrevus(avec(facture({ echeance: '2026-12-28', soldeeLe: '2026-12-26' })), '2026-12-27', le('2026-12-27'))).toEqual([]);
  });

  it('parle de la procédure après une mise en demeure, et du compte après une promesse', () => {
    const apresDemeure = facture({ actions: [faite('rappel', '2026-12-02'), faite('relance', '2026-12-10'), faite('ferme', '2026-12-18'), faite('demeure', '2026-12-26')] });
    expect(rappelsPrevus(avec(apresDemeure), '2026-12-27', le('2026-12-27'))[0].body).toContain('mise en demeure');
    const promesse = facture({ promesse: '2027-01-05' });
    expect(rappelsPrevus(avec(promesse), '2026-12-27', le('2026-12-27'))[0].body).toContain('Vérifiez votre compte');
  });

  it('reste sous la limite d’iOS et garde les plus proches, avec des numéros uniques', () => {
    const cent = Array.from({ length: 100 }, (_, i) => facture({ id: `f${i}`, echeance: i % 2 ? '2027-01-15' : '2027-02-15' }));
    const r = rappelsPrevus(avec(...cent), '2026-12-27', le('2026-12-27'));
    expect(r).toHaveLength(60);
    expect(new Set(r.map((x) => x.id)).size).toBe(60);
    expect(r.slice(0, 50).every((x) => x.schedule.at.getMonth() === 0)).toBe(true);
  });
});
