import { describe, expect, it } from 'vitest';
import { lettreDemeure, redigerMessage, type Emetteur } from '../../src/domaine/messages';
import { decompte } from '../../src/domaine/penalites';
import { TAUX_OFFICIELS } from '../../src/domaine/taux';
import type { EtapeId, Facture } from '../../src/domaine/types';
import { facture } from './usine';

const moi: Emetteur = { nom: 'Lina Ferrand', adresse: '4 rue des Lilas\n35000 Rennes', siret: '812 345 678 00012', email: 'lina@ferrand.test', telephone: '', iban: 'FR76 3000 4000 0100 0001 2345 678' };
const net = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');
const jour = '2026-12-27';
const ecrire = (etape: Exclude<EtapeId, 'demeure' | 'suites'>, f: Facture = facture(), geste = false) => {
  const m = redigerMessage({ etape, facture: f, compte: decompte(f, jour, TAUX_OFFICIELS), emetteur: moi, aujourdhui: jour, geste });
  return { objet: net(m.objet), corps: net(m.corps), court: net(m.court) };
};

describe('messages au client', () => {
  it('le rappel réclame la facture, jamais les frais', () => {
    const m = ecrire('rappel');
    expect(m.objet).toBe('Facture 2026-041, échue le 30 novembre 2026');
    expect(m.corps).toContain('1 200,00 €');
    expect(m.corps).not.toContain('1 251,01');
    expect(m.corps).not.toContain('40,00 €');
    expect(m.corps).toContain('FR76 3000 4000 0100 0001 2345 678');
    expect(m.corps.trimEnd().endsWith('Lina Ferrand')).toBe(true);
  });
  it('la relance ferme chiffre les frais au centime', () => {
    const m = ecrire('ferme');
    expect(m.corps).toContain('11,01 €');
    expect(m.corps).toContain('40,00 €');
    expect(m.corps).toContain('1 251,01 €');
    expect(m.court).toContain('1 251,01 €');
  });
  it('la relance ferme peut renoncer aux frais contre un paiement rapide', () => {
    const m = ecrire('ferme', facture(), true);
    expect(m.corps).toContain('je renonce');
    expect(m.corps).toContain('4 janvier 2027');
    expect(m.corps).toContain('1 200,00 €');
  });
  it('ne parle ni de 40 € ni de pénalités à un particulier', () => {
    const f = facture({ client: { type: 'particulier', nom: 'Paul Rey' } });
    for (const etape of ['rappel', 'relance', 'ferme'] as const) {
      const m = ecrire(etape, f);
      expect(m.corps + m.court).not.toMatch(/40,00|L441|pénalité/);
      expect(m.corps).toContain('1 200,00 €');
    }
  });
  it('réclame le reste après un acompte', () => {
    const f = facture({ paiements: [{ id: 'p', date: '2026-12-15', montant: 50000 }] });
    expect(ecrire('rappel', f).corps).toContain('700,00 €');
    expect(ecrire('rappel', f).corps).toContain('500,00 €');
  });
  it('reste correct sans numéro de facture, sans IBAN et sans nom', () => {
    const f = facture({ numero: '', objet: '' });
    const m = redigerMessage({ etape: 'relance', facture: f, compte: decompte(f, jour, TAUX_OFFICIELS), emetteur: { nom: '', adresse: '', siret: '', email: '', telephone: '', iban: '' }, aujourdhui: jour, geste: false });
    for (const texte of [m.objet, m.corps, m.court]) {
      expect(texte).not.toMatch(/undefined|null|NaN| {2}|\n{3}/);
      expect(texte).not.toMatch(/facture ,|: *\n/);
    }
  });
  it('tient dans un SMS raisonnable', () => {
    for (const etape of ['rappel', 'relance', 'ferme'] as const) expect(ecrire(etape).court.length).toBeLessThanOrEqual(320);
  });
});

describe('mise en demeure', () => {
  const lettre = (f: Facture, delai = 15) => {
    const l = lettreDemeure({ facture: f, compte: decompte(f, jour, TAUX_OFFICIELS), emetteur: moi, aujourdhui: jour, delai });
    return net([l.objet, ...l.paragraphes].join('\n'));
  };
  it('contient l’interpellation, les références, les sommes, le délai et la suite', () => {
    const t = lettre(facture());
    expect(t).toContain('mets en demeure');
    expect(t).toContain('2026-041');
    expect(t).toContain('1 251,01 €');
    expect(t).toContain('L441-10');
    expect(t).toContain('D441-5');
    expect(t).toContain('15 jours');
    expect(t).toMatch(/justice/);
  });
  it('cite le code civil et non le code de commerce pour un particulier', () => {
    const t = lettre(facture({ client: { type: 'particulier' } }));
    expect(t).toContain('1231-6');
    expect(t).not.toMatch(/L441-10|D441-5|40,00/);
    expect(t).toContain('1 200,00 €');
  });
});
