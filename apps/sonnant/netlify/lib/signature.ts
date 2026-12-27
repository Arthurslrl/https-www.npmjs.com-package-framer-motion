import { ALGORITHME, COURBE, depuisBase64Url, enBase64Url, type Licence } from '../../src/pro/licence';

export async function signerLicence(licence: Licence, clePrivee: string): Promise<string> {
  const jwk = JSON.parse(new TextDecoder().decode(depuisBase64Url(clePrivee))) as JsonWebKey;
  const cle = await crypto.subtle.importKey('jwk', jwk, COURBE, false, ['sign']);
  const contenu = enBase64Url(new TextEncoder().encode(JSON.stringify(licence)));
  const signature = await crypto.subtle.sign(ALGORITHME, cle, new TextEncoder().encode(contenu));
  return `${contenu}.${enBase64Url(new Uint8Array(signature))}`;
}
