import { formaterEuros } from '../domaine/argent';
import { CLE_LICENCE, EST_APERCU, EST_ESSAI, PRIX_WEB } from '../config';
import { EST_NATIF } from '../appareil/partage';
import { definirPro } from '../etat/magasin';
import type { OffreId } from './licence';

export interface Offre {
  id: OffreId;
  prix: string;
  /** Prix ramené au mois, quand on sait le calculer. */
  parMois: string | null;
}

export type IssueAchat = 'actif' | 'redirection' | 'annule';

/** Un moyen de vendre Pro : Stripe sur le web, l'App Store ou Google Play dans les applis. */
export interface Boutique {
  mode: 'web' | 'store' | 'apercu' | 'fermee';
  /** Remet Pro dans l'état où il doit être au lancement. Rend « active » si l'on revient d'un achat ou d'un lien. */
  demarrer(): Promise<'active' | null>;
  offres(): Promise<Offre[]>;
  acheter(offre: OffreId): Promise<IssueAchat>;
  restaurer(): Promise<boolean>;
  /** Page où l'on résilie et récupère ses reçus. */
  gerer(): Promise<string | null>;
  /** Lien qui ouvre Pro sur un autre appareil. Sur le web seulement : les stores le font eux-mêmes. */
  lienActivation?(): Promise<string | null>;
  /** Ouvre Pro avec le lien collé. Sur iPhone, un lien touché s'ouvre dans Safari, jamais dans l'app installée. */
  activer?(lien: string): Promise<void>;
}

export const OFFRES_WEB: Offre[] = [
  { id: 'annuel', prix: formaterEuros(PRIX_WEB.annuel), parMois: formaterEuros(PRIX_WEB.annuel / 12) },
  { id: 'mensuel', prix: formaterEuros(PRIX_WEB.mensuel), parMois: null },
];

/** Aperçu en ligne et version de test : Pro s'active sans payer, pour tout essayer. L'écran le dit clairement. */
const apercu: Boutique = {
  mode: 'apercu',
  demarrer: async () => null,
  offres: async () => OFFRES_WEB,
  acheter: async () => {
    definirPro(true);
    return 'actif';
  },
  restaurer: async () => false,
  gerer: async () => null,
};

/** Site publié sans clé de licence : on affiche les prix mais on ne fait pas semblant de vendre. */
const fermee: Boutique = { ...apercu, mode: 'fermee', acheter: async () => 'annule' };

let choisie: Promise<Boutique> | null = null;

export function boutique(): Promise<Boutique> {
  choisie ??= (async () => {
    if (EST_APERCU || EST_ESSAI) return apercu;
    if (EST_NATIF) return (await import('./stores')).boutiqueStores();
    if (CLE_LICENCE) return (await import('./web')).boutiqueWeb;
    return fermee;
  })();
  return choisie;
}
