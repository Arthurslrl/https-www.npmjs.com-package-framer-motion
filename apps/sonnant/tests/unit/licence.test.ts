import { webcrypto } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { GRACE_JOURS, lireLicence, licenceActive } from '../../src/pro/licence';
import { signerLicence } from '../../netlify/lib/signature';

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
let publique = '';
let privee = '';
let autrePrivee = '';

beforeAll(async () => {
  const paire = async () => webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const [a, b] = [await paire(), await paire()];
  publique = b64(await webcrypto.subtle.exportKey('jwk', a.publicKey));
  privee = b64(await webcrypto.subtle.exportKey('jwk', a.privateKey));
  autrePrivee = b64(await webcrypto.subtle.exportKey('jwk', b.privateKey));
});

const contenu = { v: 1 as const, abo: 'sub_1', client: 'cus_1', offre: 'annuel' as const, fin: 1_800_000_000, emis: 1_790_000_000 };

describe('licence signée', () => {
  it('accepte une licence signée par notre serveur', async () => {
    expect(await lireLicence(await signerLicence(contenu, privee), publique)).toEqual(contenu);
  });
  it('refuse une licence modifiée, signée par une autre clé, ou illisible', async () => {
    const jeton = await signerLicence(contenu, privee);
    const [, signature] = jeton.split('.');
    const trafique = `${b64({ ...contenu, fin: 9_999_999_999 })}.${signature}`;
    expect(await lireLicence(trafique, publique)).toBeNull();
    expect(await lireLicence(await signerLicence(contenu, autrePrivee), publique)).toBeNull();
    for (const x of ['', 'abc', 'a.b', 'a.b.c', `${jeton}x`]) expect(await lireLicence(x, publique)).toBeNull();
    expect(await lireLicence(jeton, '')).toBeNull();
  });
  it('reste valable quelques jours après l’échéance, le temps du renouvellement', () => {
    const jour = 86400;
    expect(licenceActive(contenu, contenu.fin - 1)).toBe(true);
    expect(licenceActive(contenu, contenu.fin + GRACE_JOURS * jour - 1)).toBe(true);
    expect(licenceActive(contenu, contenu.fin + GRACE_JOURS * jour + 1)).toBe(false);
  });
});
