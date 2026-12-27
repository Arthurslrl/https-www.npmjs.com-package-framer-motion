import { describe, expect, it } from 'vitest';
import { decompte, prescription } from '../../src/domaine/penalites';
import { TAUX_OFFICIELS, tauxPenalites } from '../../src/domaine/taux';
import { facture } from './usine';

const T = TAUX_OFFICIELS;

describe('taux par semestre', () => {
  it('reprend le taux de la BCE au 1er jour du semestre, plus 10 points', () => {
    const attendu: [number, 1 | 2, number][] = [
      [2022, 2, 1000], [2023, 1, 1250], [2023, 2, 1400], [2024, 1, 1450], [2024, 2, 1425],
      [2025, 1, 1315], [2025, 2, 1215], [2026, 1, 1215], [2026, 2, 1240], [2027, 1, 1290],
    ];
    for (const [annee, s, bp] of attendu) expect(tauxPenalites({ annee, s }, T)).toEqual({ bp, provisoire: false });
  });
  it('signale comme provisoire un semestre qui n’est pas encore publié', () => {
    expect(tauxPenalites({ annee: 2027, s: 2 }, T)).toEqual({ bp: 1290, provisoire: true });
  });
  it('n’a aucun trou entre le premier et le dernier semestre', () => {
    for (let i = 1; i < T.length; i++) {
      const [a, b] = [T[i - 1], T[i]];
      expect(b.annee * 2 + b.s).toBe(a.annee * 2 + a.s + 1);
    }
  });
});

describe('client professionnel', () => {
  it('ne réclame rien avant et le jour de l’échéance', () => {
    const d = decompte(facture(), '2026-11-30', T);
    expect(d.joursRetard).toBe(0);
    expect(d.penalites).toBe(0);
    expect(d.indemnite).toBe(0);
    expect(d.total).toBe(120000);
  });
  it('fait courir les pénalités et les 40 € dès le lendemain', () => {
    const d = decompte(facture(), '2026-12-01', T);
    expect(d.joursRetard).toBe(1);
    expect(d.penalites).toBe(41);
    expect(d.indemnite).toBe(4000);
    expect(d.total).toBe(120000 + 41 + 4000);
  });
  it('calcule 27 jours à 12,40 %', () => {
    const d = decompte(facture(), '2026-12-27', T);
    expect(d.penalites).toBe(1101);
    expect(d.total).toBe(125101);
    expect(d.parJour).toBe(41);
  });
  it('change de taux au 1er janvier 2027', () => {
    const d = decompte(facture({ montant: 245050, echeance: '2026-12-15' }), '2027-01-20', T);
    expect(d.lignes.map((l) => [l.du, l.au, l.jours, l.taux, l.montant])).toEqual([
      ['2026-12-16', '2026-12-31', 16, 1240, 1332],
      ['2027-01-01', '2027-01-20', 20, 1290, 1732],
    ]);
    expect(d.penalites).toBe(3064);
  });
  it('tient sur plus de deux ans et cinq semestres', () => {
    const d = decompte(facture({ montant: 1000000, echeance: '2024-11-30' }), '2026-12-27', T);
    expect(d.joursRetard).toBe(757);
    expect(d.penalites).toBe(259964);
  });
  it('calcule sur le reste dû après un acompte, dès le lendemain du versement', () => {
    const d = decompte(facture({ paiements: [{ id: 'p', date: '2026-12-15', montant: 50000 }] }), '2026-12-27', T);
    expect(d.lignes.map((l) => [l.base, l.jours, l.montant])).toEqual([[120000, 15, 612], [70000, 12, 285]]);
    expect(d.resteFacture).toBe(70000);
    expect(d.total).toBe(70000 + 612 + 285 + 4000);
  });
  it('arrête les pénalités quand le principal est payé, sans effacer ce qui a couru', () => {
    const f = facture({ paiements: [{ id: 'p', date: '2026-12-15', montant: 120000 }] });
    expect(decompte(f, '2026-12-27', T).total).toBe(612 + 4000);
    expect(decompte(f, '2027-03-27', T).total).toBe(612 + 4000);
    expect(decompte(f, '2027-03-27', T).parJour).toBe(0);
  });
  it('ne tombe jamais sous zéro si le client verse trop', () => {
    const d = decompte(facture({ paiements: [{ id: 'p', date: '2026-12-15', montant: 999999 }] }), '2026-12-27', T);
    expect(d.total).toBe(0);
    expect(d.resteFacture).toBe(0);
  });
  it('n’ajoute aucune pénalité si l’acompte est arrivé avant l’échéance et couvre tout', () => {
    const d = decompte(facture({ paiements: [{ id: 'p', date: '2026-11-20', montant: 120000 }] }), '2026-12-27', T);
    expect(d.penalites).toBe(0);
    expect(d.indemnite).toBe(0);
    expect(d.total).toBe(0);
    expect(d.joursRetard).toBe(0);
  });
  it('utilise le taux du contrat s’il y en a un', () => {
    const d = decompte(facture({ tauxContrat: 1500 }), '2026-12-27', T);
    expect(d.penalites).toBe(1332);
    expect(d.lignes).toHaveLength(1);
  });
  it('gèle le compte à la date de règlement', () => {
    const f = facture({ soldeeLe: '2026-12-10' });
    expect(decompte(f, '2027-06-01', T).joursRetard).toBe(10);
  });
  it('reste exact sur de très gros montants', () => {
    const d = decompte(facture({ montant: 99_999_999_99, echeance: '2025-12-31' }), '2026-06-30', T);
    expect(d.penalites).toBe(Number((9999999999n * 181n * 1215n * 2n + 3650000n) / 7300000n));
  });
});

describe('client particulier', () => {
  const particulier = (m = {}) => facture({ montant: 80000, client: { type: 'particulier' }, ...m });
  it('n’a ni 40 € ni intérêts tant qu’il n’y a pas de mise en demeure', () => {
    const d = decompte(particulier(), '2027-01-20', T);
    expect(d.joursRetard).toBe(51);
    expect(d.penalites).toBe(0);
    expect(d.indemnite).toBe(0);
    expect(d.total).toBe(80000);
    expect(d.parJour).toBe(0);
  });
  it('fait courir le taux légal à partir de la mise en demeure', () => {
    const f = particulier({ actions: [{ id: 'a', etape: 'demeure', date: '2026-12-10', canal: 'recommande' }] });
    const d = decompte(f, '2027-01-20', T);
    expect(d.lignes.map((l) => [l.jours, l.taux, l.montant])).toEqual([[21, 275, 127], [20, 333, 146]]);
    expect(d.penalites).toBe(273);
    expect(d.indemnite).toBe(0);
  });
  it('ignore un taux de contrat prévu pour les professionnels', () => {
    expect(decompte(particulier({ tauxContrat: 1500 }), '2027-01-20', T).penalites).toBe(0);
  });
});

describe('prescription', () => {
  it('laisse 5 ans pour un professionnel, 2 ans pour un particulier', () => {
    expect(prescription(facture())).toBe('2031-11-30');
    expect(prescription(facture({ client: { type: 'particulier' } }))).toBe('2028-10-31');
    expect(prescription(facture({ client: { type: 'particulier' }, emission: null }))).toBe('2028-11-30');
  });
});
