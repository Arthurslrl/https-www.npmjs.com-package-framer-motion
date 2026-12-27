import { useSyncExternalStore } from 'react';
import type { EtapeId } from '../domaine/types';

export type Route =
  | { nom: 'accueil' | 'encaisse' | 'reglages' | 'ajouter' | 'pro' | 'legal' }
  | { nom: 'facture' | 'modifier' | 'demeure' | 'suites'; id: string }
  | { nom: 'message'; id: string; etape: Exclude<EtapeId, 'demeure' | 'suites'> };

const SIMPLES = ['encaisse', 'reglages', 'ajouter', 'pro', 'legal'] as const;
const AVEC_FACTURE = ['facture', 'modifier', 'demeure', 'suites'] as const;
const MESSAGES = ['rappel', 'relance', 'ferme'] as const;

export function lireRoute(ancre: string): Route {
  const [nom, id, etape] = ancre.replace(/^#/, '').split('-');
  const simple = SIMPLES.find((s) => s === nom);
  if (simple && !id) return { nom: simple };
  const avecFacture = AVEC_FACTURE.find((s) => s === nom);
  if (avecFacture && id) return { nom: avecFacture, id };
  const message = MESSAGES.find((s) => s === etape);
  if (nom === 'message' && id && message) return { nom, id, etape: message };
  return { nom: 'accueil' };
}

export function adresse(r: Route): string {
  if (r.nom === 'accueil') return '#';
  if (r.nom === 'message') return `#message-${r.id}-${r.etape}`;
  return 'id' in r ? `#${r.nom}-${r.id}` : `#${r.nom}`;
}

/** Écran où mène le bouton retour quand on est arrivé directement par un lien. */
export function parent(r: Route): Route {
  if (r.nom === 'facture') return { nom: 'accueil' };
  if ('id' in r) return { nom: 'facture', id: r.id };
  if (r.nom === 'pro' || r.nom === 'legal') return { nom: 'reglages' };
  return { nom: 'accueil' };
}

interface EtatHistorique {
  rang: number;
}

const rang = (): number => (history.state as EtatHistorique | null)?.rang ?? 0;
const positions = new Map<number, number>();
const abonnes = new Set<() => void>();
let ancre = location.hash;
let sens: 'avant' | 'arriere' | 'remplace' = 'remplace';

function prevenir(nouvelle: string): void {
  ancre = nouvelle;
  for (const a of abonnes) a();
}

window.addEventListener('popstate', () => {
  sens = 'arriere';
  prevenir(location.hash);
});

const vers = (r: Route): string => (r.nom === 'accueil' ? location.pathname + location.search : adresse(r));

export function aller(r: Route): void {
  if (adresse(r) === (ancre || '#')) return;
  positions.set(rang(), window.scrollY);
  history.pushState({ rang: rang() + 1 } satisfies EtatHistorique, '', vers(r));
  sens = 'avant';
  prevenir(adresse(r));
}

/** Remplace l'écran en cours : après un formulaire, retour ne doit pas y ramener. */
export function remplacer(r: Route): void {
  history.replaceState({ rang: rang() } satisfies EtatHistorique, '', vers(r));
  sens = 'remplace';
  prevenir(adresse(r));
}

export function retour(r: Route): void {
  if (rang() > 0) history.back();
  else remplacer(parent(r));
}

/** Pour le bouton retour d'Android : false quand on est à la racine et qu'il faut quitter l'app. */
export function retourMateriel(): boolean {
  const r = lireRoute(location.hash);
  if (r.nom === 'accueil' && rang() === 0) return false;
  retour(r);
  return true;
}

export const dernierSens = (): typeof sens => sens;
export const positionMemorisee = (): number => (sens === 'arriere' ? (positions.get(rang()) ?? 0) : 0);

export function useAncre(): string {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => ancre,
  );
}
