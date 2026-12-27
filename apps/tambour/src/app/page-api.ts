import { creerApi } from '../api/app';
import type { Compte, Env } from '../api/env';
import { stockMemoire, type Instantane } from '../api/stock-memoire';
import { semerExemple } from './exemple';

const CLE = 'tambour:donnees:2';

/** L'API complète, dans la page. Les données restent dans ce navigateur. */
export function demarrer() {
  let depart: Instantane | null = null;
  try {
    depart = JSON.parse(localStorage.getItem(CLE) ?? 'null');
  } catch { /* Stockage refusé : tout reste en mémoire. */ }
  let minuterie: ReturnType<typeof setTimeout> | undefined;
  let prendre: (() => Instantane) | undefined;
  const sauver = () => {
    clearTimeout(minuterie);
    minuterie = undefined;
    try {
      if (prendre) localStorage.setItem(CLE, JSON.stringify(prendre()));
    } catch { /* Plus de place : la session continue sans être gardée. */ }
  };
  const stock = stockMemoire(depart ?? {}, (f) => { prendre = f; minuterie ??= setTimeout(sauver, 400); });
  addEventListener('pagehide', sauver);

  let fige: Date | null = null;
  const compte: Compte = { id: 'u_ici', email: '', offre: 'studio', creeLe: new Date().toISOString() };
  const refus = async () => { throw new Error('Pas de réseau dans cette page'); };
  const env: Env = {
    mode: 'page', stock, url: 'https://tambour.example', maintenant: () => new Date((fige ?? new Date()).getTime()),
    appeler: refus as unknown as typeof fetch, appelerInconnu: refus, coffre: { fermer: async (x) => x, ouvrir: async (x) => x },
    compteFixe: compte, journal: (m, e) => console.warn(m, e),
  };
  if (!stock.lister('projets').length) semerExemple(env, (d) => { fige = d; }, compte.id);
  return creerApi(env);
}

export function toutEffacer() {
  try { localStorage.removeItem(CLE); } catch { /* Rien à effacer. */ }
  location.hash = '';
  location.reload();
}
