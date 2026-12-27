import { describe, expect, it } from 'vitest';
import { voieConseillee } from '../../src/domaine/suites';

const base = { type: 'entreprise' as const, totalCentimes: 125101, commercants: false, conteste: false, procedureCollective: false };

describe('voie conseillée après la mise en demeure', () => {
  it('fait déclarer la créance si le client est en redressement ou en liquidation, quoi qu’il arrive', () => {
    expect(voieConseillee({ ...base, procedureCollective: true, commercants: true, conteste: true }).id).toBe('declaration');
  });
  it('n’envoie pas une facture contestée vers une procédure simplifiée', () => {
    expect(voieConseillee({ ...base, conteste: true, commercants: true }).id).toBe('contestee');
  });
  it('oriente deux commerçants vers la procédure de 2026, sans plafond', () => {
    expect(voieConseillee({ ...base, commercants: true }).id).toBe('commerciale');
    expect(voieConseillee({ ...base, commercants: true, totalCentimes: 9000000 }).id).toBe('commerciale');
  });
  it('oriente les autres vers les petites créances jusqu’à 5 000 € inclus', () => {
    expect(voieConseillee({ ...base, totalCentimes: 500000 }).id).toBe('petites');
    expect(voieConseillee({ ...base, totalCentimes: 500001 }).id).toBe('injonction');
  });
  it('n’applique jamais la voie entre commerçants à un particulier', () => {
    expect(voieConseillee({ ...base, type: 'particulier', commercants: true }).id).toBe('petites');
  });
});
