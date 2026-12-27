import { describe, expect, it } from 'vitest';
import { ajouterAnnees, ajouterJours, ecartJours, estJour, finDeSemestre, jourDepuisDate, semestreDe } from '../../src/domaine/dates';

describe('dates civiles', () => {
  it('compte les jours sans être décalé par le changement d’heure', () => {
    expect(ecartJours('2026-03-28', '2026-03-30')).toBe(2);
    expect(ecartJours('2026-10-24', '2026-10-26')).toBe(2);
    expect(ecartJours('2026-12-27', '2026-12-27')).toBe(0);
    expect(ecartJours('2026-12-27', '2026-12-20')).toBe(-7);
  });
  it('ajoute des jours en passant les mois, les années et les années bissextiles', () => {
    expect(ajouterJours('2026-12-31', 1)).toBe('2027-01-01');
    expect(ajouterJours('2028-02-28', 1)).toBe('2028-02-29');
    expect(ajouterJours('2027-03-01', -1)).toBe('2027-02-28');
  });
  it('ajoute des années en ramenant le 29 février au 28', () => {
    expect(ajouterAnnees('2024-02-29', 5)).toBe('2029-02-28');
    expect(ajouterAnnees('2026-11-30', 2)).toBe('2028-11-30');
  });
  it('rattache chaque jour à son semestre', () => {
    expect(semestreDe('2026-06-30')).toEqual({ annee: 2026, s: 1 });
    expect(semestreDe('2026-07-01')).toEqual({ annee: 2026, s: 2 });
    expect(finDeSemestre('2026-07-01')).toBe('2026-12-31');
    expect(finDeSemestre('2027-02-10')).toBe('2027-06-30');
  });
  it('refuse les dates qui n’existent pas', () => {
    expect(estJour('2026-02-30')).toBe(false);
    expect(estJour('2026-13-01')).toBe(false);
    expect(estJour('30/11/2026')).toBe(false);
    expect(estJour('2026-02-28')).toBe(true);
  });
  it('prend la date locale, pas la date UTC', () => {
    expect(jourDepuisDate(new Date(2026, 11, 27, 0, 30))).toBe('2026-12-27');
    expect(jourDepuisDate(new Date(2026, 11, 27, 23, 59))).toBe('2026-12-27');
  });
});
