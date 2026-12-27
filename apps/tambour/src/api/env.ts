import type { OffreId, Projet } from '../domaine/types';
import type { Scenario } from '../moteur/types';

export type Table =
  | 'comptes' | 'sessions' | 'projets' | 'faits' | 'contenus' | 'connexions' | 'publications' | 'compteurs' | 'inspirations' | 'briefs'
  | 'cles' | 'medias' | 'crochets' | 'envois' | 'recus' | 'oauth_clients' | 'oauth_codes' | 'oauth_jetons' | 'reinitialisations';

/** Rangement minimal : un document par ligne, un parent pour lister, une clé unique pour retrouver. */
export interface Stock {
  lire<T>(table: Table, id: string): T | null;
  trouver<T>(table: Table, cle: string): T | null;
  lister<T>(table: Table, parent?: string): T[];
  ecrire<T extends { id: string }>(table: Table, doc: T, parent?: string, cle?: string): T;
  supprimer(table: Table, id: string): void;
  vider(table: Table, parent: string): void;
  ensemble<T>(f: () => T): T;
}

export interface Fichier {
  nom: string;
  type: string;
  octets: Uint8Array;
}

export interface Compte {
  id: string;
  email: string;
  motDePasse?: string;
  offre: OffreId;
  clientStripe?: string;
  finOffre?: string;
  creeLe: string;
}

export interface Media {
  id: string;
  projetId: string;
  type: string;
  /** Octets en base64. */
  donnees: string;
}

export interface Paiement {
  cle: string;
  secret: string;
  prix: Record<string, string | undefined>;
}

export interface Env {
  mode: 'serveur' | 'page';
  stock: Stock;
  url: string;
  maintenant(): Date;
  /** Requête vers un hôte connu, écrit en dur dans le code. */
  appeler: typeof fetch;
  /** Requête vers une adresse donnée par l'utilisateur : réseau privé interdit. */
  appelerInconnu(url: string, init?: RequestInit): Promise<Response>;
  coffre: { fermer(clair: string): Promise<string>; ouvrir(ferme: string): Promise<string> };
  motDePasse?: { hacher(clair: string): Promise<string>; verifier(clair: string, hache: string): Promise<boolean> };
  /** Absent dans la page : le navigateur fait le rendu lui-même. */
  rendre?(scenario: Scenario, images: [string, Uint8Array][], ecritParIa: boolean): Promise<Fichier[]>;
  vignette?(scenario: Scenario, images: [string, Uint8Array][], i: number): Promise<Fichier>;
  paiement?: Paiement;
  courrier?(a: string, objet: string, texte: string): Promise<void>;
  jetonGithub?: string;
  /** Compte unique de l'aperçu, sans inscription. */
  compteFixe?: Compte;
  journal(message: string, erreur?: unknown): void;
}

/** Erreur montrée telle quelle à l'utilisateur. */
export class Souci extends Error {
  constructor(readonly statut: 400 | 401 | 402 | 403 | 404 | 409 | 413 | 422 | 429 | 502 | 503, message: string) {
    super(message);
  }
}

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export function alea(n: number): string {
  return [...crypto.getRandomValues(new Uint8Array(n))].map((o) => ALPHABET[o % 31]).join('');
}

export const hexa = (octets: ArrayBuffer | Uint8Array) => [...new Uint8Array(octets as ArrayBuffer)].map((o) => o.toString(16).padStart(2, '0')).join('');
const enc = new TextEncoder();
export const empreinte = async (t: string) => hexa(await crypto.subtle.digest('SHA-256', enc.encode(t)));

export async function hmac(secret: string, corps: string): Promise<string> {
  const cle = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hexa(await crypto.subtle.sign('HMAC', cle, enc.encode(corps)));
}

/** Comparaison à temps constant. */
export function egal(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export const versBase64 = (o: Uint8Array) => {
  let s = '';
  for (let i = 0; i < o.length; i += 0x8000) s += String.fromCharCode(...o.subarray(i, i + 0x8000));
  return btoa(s);
};
export const deBase64 = (t: string) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));

export function imagesDe(env: Env, p: Projet): [string, Uint8Array][] {
  return [p.marque.logo, ...p.captures].filter((x): x is string => !!x).flatMap((id) => {
    const m = env.stock.lire<Media>('medias', id);
    return m ? [[id, deBase64(m.donnees)] as [string, Uint8Array]] : [];
  });
}
