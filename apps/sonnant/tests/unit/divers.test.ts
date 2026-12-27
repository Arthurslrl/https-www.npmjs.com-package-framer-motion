import { describe, expect, it } from 'vitest';
import { evenementAgenda } from '../../src/domaine/agenda';
import { bilanEncaisse, retardsParClient, totalDu } from '../../src/domaine/bilan';
import { estEmail, lienEmail, lienSms, lienWhatsapp, numeroInternational } from '../../src/domaine/contact';
import { lireTable, plancherContrat, TAUX_OFFICIELS } from '../../src/domaine/taux';
import { facture } from './usine';

describe('contacts', () => {
  it('met les numéros au format international', () => {
    expect(numeroInternational('06 12 34 56 78')).toBe('+33612345678');
    expect(numeroInternational('+33 (0)6 12 34 56 78')).toBe('+33612345678');
    expect(numeroInternational('0033 6 12 34 56 78')).toBe('+33612345678');
    expect(numeroInternational('+32 470 12 34 56')).toBe('+32470123456');
    for (const x of ['', '12', '06 12', 'abc']) expect(numeroInternational(x)).toBeNull();
  });
  it('reconnaît une adresse e-mail et refuse plusieurs adresses collées', () => {
    expect(estEmail(' compta@morvan.fr ')).toBe(true);
    for (const x of ['', 'compta', 'a@b', 'a@b.fr,c@d.fr']) expect(estEmail(x)).toBe(false);
  });
  it('protège les caractères spéciaux dans les liens', () => {
    const m = { objet: 'Facture 41 & suite', corps: 'Ligne 1\nLigne 2 ? 100 %' };
    const url = new URL(lienEmail('a+b@c.fr', m));
    expect(url.searchParams.get('subject')).toBe('Facture 41 & suite');
    expect(url.searchParams.get('body')).toBe('Ligne 1\r\nLigne 2 ? 100 %');
    expect(lienEmail('x@y.fr?cc=z@z.fr', m)).toContain('%3Fcc%3Dz');
    expect(lienSms('+33612345678', 'dû & payé')).toBe('sms:+33612345678?&body=d%C3%BB%20%26%20pay%C3%A9');
    expect(lienWhatsapp('+33612345678', 'a b')).toBe('https://wa.me/33612345678?text=a%20b');
  });
});

describe('totaux', () => {
  const reglee = facture({ id: 'r', soldeeLe: '2026-12-20', paiements: [{ id: 'p', date: '2026-12-20', montant: 125000 }] });
  it('additionne les seules factures ouvertes et échues', () => {
    const aVenir = facture({ id: 'v', echeance: '2027-01-15' });
    expect(totalDu([facture(), reglee, aVenir], '2026-12-27', TAUX_OFFICIELS)).toEqual({ total: 125101, factures: 120000, frais: 5101, parJour: 41 });
  });
  it('sépare ce que les frais ont rapporté en plus', () => {
    expect(bilanEncaisse([facture(), reglee])).toEqual({ total: 125000, frais: 5000, nombre: 1 });
  });
  it('mesure le retard moyen par client, sans tenir compte de la casse', () => {
    const b = facture({ id: 'b', client: { nom: 'atelier morvan ' }, soldeeLe: '2026-12-10' });
    expect(retardsParClient([reglee, b, facture()])).toEqual([{ nom: 'Atelier Morvan', nombre: 2, joursMoyens: 15 }]);
  });
});

describe('agenda', () => {
  const ics = evenementAgenda({ id: 'f1', jour: '2026-12-31', titre: 'Relancer Morvan, Fils; et Cie', description: 'é'.repeat(80), creeLe: new Date('2026-12-27T10:00:00Z') });
  it('échappe les caractères réservés et finit le lendemain', () => {
    expect(ics).toContain('SUMMARY:Relancer Morvan\\, Fils\\; et Cie');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101');
    expect(ics).toContain('DTSTAMP:20261227T100000Z');
  });
  it('plie les lignes à 75 octets', () => {
    for (const l of ics.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });
});

describe('table de taux reçue du réseau', () => {
  const brut = () => JSON.parse(JSON.stringify({ semestres: TAUX_OFFICIELS }));
  it('accepte un semestre de plus', () => {
    const t = brut();
    t.semestres.push({ annee: 2027, s: 2, bce: 300, legal: 350 });
    expect(lireTable(t)).toHaveLength(TAUX_OFFICIELS.length + 1);
  });
  it('refuse une table qui réécrit le passé, saute un semestre ou contient n’importe quoi', () => {
    const passe = brut();
    passe.semestres[3].bce = 999;
    const trou = brut();
    trou.semestres.push({ annee: 2028, s: 1, bce: 300, legal: 350 });
    const fou = brut();
    fou.semestres.push({ annee: 2027, s: 2, bce: 99999, legal: 350 });
    for (const x of [passe, trou, fou, null, {}, { semestres: [] }, { semestres: 'x' }, { semestres: [null] }]) expect(lireTable(x)).toBeNull();
  });
  it('donne le plancher légal d’un taux de contrat', () => {
    expect(plancherContrat({ annee: 2026, s: 2 }, TAUX_OFFICIELS)).toBe(825);
    expect(plancherContrat({ annee: 2027, s: 1 }, TAUX_OFFICIELS)).toBe(999);
  });
});
