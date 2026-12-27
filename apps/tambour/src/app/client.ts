import { useCallback, useSyncExternalStore } from 'react';
import type { Appli } from '../api/app';
import type { Etat } from '../api/service';
import type { Compte } from '../api/env';

/** Dans l'aperçu, la même API tourne dans la page. En ligne, c'est le serveur. */
let locale: Promise<Appli> | undefined;
const apiLocale = () => (locale ??= import('./page-api').then((m) => m.demarrer()));

export class Erreur extends Error {
  constructor(message: string, readonly statut: number) {
    super(message);
  }
}

export async function requete(chemin: string, init: RequestInit = {}): Promise<Response> {
  if (__APERCU__) return (await apiLocale()).fetch(new Request(`https://tambour.local${chemin}`, init));
  return fetch(chemin, { credentials: 'same-origin', ...init });
}

export async function appel<T = unknown>(chemin: string, corps?: unknown, methode?: string): Promise<T> {
  let r: Response;
  try {
    r = await requete(`/api${chemin}`, { method: methode ?? (corps === undefined ? 'GET' : 'POST'), ...(corps === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) }) });
  } catch {
    throw new Erreur('Pas de réseau. Vérifie ta connexion.', 0);
  }
  if (r.status === 204) return undefined as T;
  const d = (await r.json().catch(() => ({}))) as { erreur?: string };
  if (!r.ok) throw new Erreur(d.erreur ?? 'Quelque chose a cassé. Réessaie.', r.status);
  return d as T;
}

export interface Moi {
  compte: Omit<Compte, 'motDePasse'>;
  projets: { id: string; nom: string; marque: Etat['projet']['marque'] }[];
  serveur: boolean;
  paiement: boolean;
  plafonds: Record<Compte['offre'], number>;
  url: string;
}

interface Magasin {
  moi: Moi | null | undefined;
  etat: Etat | null;
  periode: number;
}
let magasin: Magasin = { moi: undefined, etat: null, periode: 28 };
const abonnes = new Set<() => void>();
const poser = (m: Partial<Magasin>) => {
  magasin = { ...magasin, ...m };
  for (const a of abonnes) a();
};
const abonner = (f: () => void) => (abonnes.add(f), () => void abonnes.delete(f));
export const useMagasin = () => useSyncExternalStore(abonner, () => magasin, () => magasin);

const CLE = 'tambour:projet';
const souvenir = {
  lire: () => { try { return localStorage.getItem(CLE); } catch { return null; } },
  ecrire: (id: string) => { try { localStorage.setItem(CLE, id); } catch { /* Stockage refusé : on repart du premier projet. */ } },
};

export async function charger(): Promise<void> {
  try {
    const moi = await appel<Moi>('/moi');
    const id = moi.projets.find((p) => p.id === souvenir.lire())?.id ?? moi.projets[0]?.id;
    poser({ moi, etat: id ? await appel<Etat>(`/projets/${id}/etat?periode=${magasin.periode}`) : null });
  } catch (e) {
    if (e instanceof Erreur && e.statut === 401) return poser({ moi: null, etat: null });
    throw e;
  }
}
export async function choisirProjet(id: string): Promise<void> {
  souvenir.ecrire(id);
  await charger();
}
export async function rafraichir(periode = magasin.periode): Promise<void> {
  if (magasin.etat) poser({ periode, etat: await appel<Etat>(`/projets/${magasin.etat.projet.id}/etat?periode=${periode}`) });
}

/** Appels du projet courant : chaque écriture recharge l'état affiché. */
export function useProjet() {
  const { etat, moi } = useMagasin();
  const id = etat?.projet.id;
  const agir = useCallback(async <T = unknown>(chemin: string, corps?: unknown, methode?: string): Promise<T> => {
    const r = await appel<T>(`/projets/${id}${chemin}`, corps, methode);
    if (corps !== undefined || methode) await rafraichir();
    return r;
  }, [id]);
  return { etat: etat!, moi: moi!, agir };
}

export const lireHash = () => decodeURIComponent(location.hash.slice(1));
const suivreHash = (f: () => void) => (addEventListener('hashchange', f), () => removeEventListener('hashchange', f));
export const useHash = () => useSyncExternalStore(suivreHash, lireHash, () => '');
export const aller = (h: string) => { location.hash = h; };

/** Ce que le visiteur a tapé sur l'accueil suit jusqu'à la création, même si le navigateur refuse le stockage. */
interface Neuf { nom: string; texte: string }
let neuf: Neuf | null = null;
export const garderNeuf = (x: Neuf) => { neuf = x; try { sessionStorage.setItem('tambour:neuf', JSON.stringify(x)); } catch { /* La mémoire de la page suffit sur claude.ai. */ } };
export const lireNeuf = (): Neuf | null => {
  if (!neuf) try { neuf = JSON.parse(sessionStorage.getItem('tambour:neuf') ?? 'null'); } catch { /* Rien d'apporté. */ }
  return neuf && neuf.nom !== 'Bocal' ? neuf : null;
};
