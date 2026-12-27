export type OffreId = 'annuel' | 'mensuel';

/** Contenu d'une licence achetée sur le web. `fin` et `emis` sont en secondes. */
export interface Licence {
  v: 1;
  abo: string;
  client: string;
  offre: OffreId;
  fin: number;
  emis: number;
}

/** Jours où Pro reste ouvert après l'échéance : le renouvellement peut tomber hors connexion. */
export const GRACE_JOURS = 7;

export const ALGORITHME = { name: 'ECDSA', hash: 'SHA-256' } as const;
export const COURBE = { name: 'ECDSA', namedCurve: 'P-256' } as const;

export function depuisBase64Url(texte: string): Uint8Array<ArrayBuffer> {
  const binaire = atob(texte.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binaire, (c) => c.charCodeAt(0));
}

export function enBase64Url(octets: Uint8Array): string {
  let binaire = '';
  for (const o of octets) binaire += String.fromCharCode(o);
  return btoa(binaire).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function estLicence(x: unknown): x is Licence {
  if (typeof x !== 'object' || x === null) return false;
  const l = x as Record<string, unknown>;
  return (
    l.v === 1 &&
    typeof l.abo === 'string' &&
    typeof l.client === 'string' &&
    (l.offre === 'annuel' || l.offre === 'mensuel') &&
    Number.isInteger(l.fin) &&
    Number.isInteger(l.emis)
  );
}

/** Rend le contenu d'une licence si elle porte bien notre signature, sinon null. */
export async function lireLicence(jeton: string, clePublique: string): Promise<Licence | null> {
  const morceaux = jeton.split('.');
  if (morceaux.length !== 2 || !clePublique) return null;
  try {
    const cle = await crypto.subtle.importKey('jwk', JSON.parse(new TextDecoder().decode(depuisBase64Url(clePublique))) as JsonWebKey, COURBE, false, ['verify']);
    const valide = await crypto.subtle.verify(ALGORITHME, cle, depuisBase64Url(morceaux[1]), new TextEncoder().encode(morceaux[0]));
    if (!valide) return null;
    const contenu: unknown = JSON.parse(new TextDecoder().decode(depuisBase64Url(morceaux[0])));
    return estLicence(contenu) ? contenu : null;
  } catch {
    return null;
  }
}

export function licenceActive(licence: Licence, maintenant: number): boolean {
  return maintenant <= licence.fin + GRACE_JOURS * 86_400;
}
