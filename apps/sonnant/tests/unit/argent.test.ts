import { describe, expect, it } from 'vitest';
import { formaterEuros, formaterTaux, lireMontant } from '../../src/domaine/argent';

const net = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

describe('montants', () => {
  it('lit ce que les gens tapent vraiment', () => {
    expect(lireMontant('1200')).toBe(120000);
    expect(lireMontant('1 200,50')).toBe(120050);
    expect(lireMontant('1200.5')).toBe(120050);
    expect(lireMontant('1.200,50')).toBe(120050);
    expect(lireMontant('1,200.50')).toBe(120050);
    expect(lireMontant(' 1\u202f200,00 € ')).toBe(120000);
    expect(lireMontant('0,07')).toBe(7);
    expect(lireMontant('1.200')).toBe(120000);
    expect(lireMontant('12.000.000')).toBe(1200000000);
  });
  it('refuse le reste', () => {
    for (const mauvais of ['', 'abc', '-5', '0', '0,00', '12,345,6', '1,2,3', '1200,505', '12,345', '1,200', '1e9']) expect(lireMontant(mauvais)).toBeNull();
  });
  it('n’introduit pas d’erreur de virgule flottante', () => {
    expect(lireMontant('1,15')).toBe(115);
    expect(lireMontant('8,29')).toBe(829);
    expect(lireMontant('4,35')).toBe(435);
  });
  it('affiche à la française', () => {
    expect(net(formaterEuros(125101))).toBe('1 251,01 €');
    expect(net(formaterEuros(120000))).toBe('1 200,00 €');
    expect(net(formaterTaux(1240))).toBe('12,40 %');
  });
});
