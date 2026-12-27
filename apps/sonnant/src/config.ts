const env = import.meta.env;

export const NOM = 'Sonnant';

/** Aperçu en ligne : un seul fichier, sans paiement, sans téléchargement ni partage. */
export const EST_APERCU = env.MODE === 'apercu';

export const CLE_LICENCE = env.VITE_LICENCE_CLE_PUBLIQUE ?? '';

/**
 * Version de test sur un vrai téléphone : tout marche, et Pro s'ouvre sans payer.
 * La clé de licence l'éteint : dès que la vente est branchée, Pro se paie, même si ce réglage est resté.
 */
export const EST_ESSAI = env.VITE_PRO_ESSAI === '1' && !CLE_LICENCE;

/** Adresse publique du site. Sert aux applis des stores pour actualiser les taux et ouvrir les pages légales. */
export const SITE = (env.VITE_SITE ?? '').replace(/\/$/, '');

export const CLES_REVENUECAT = { android: env.VITE_REVENUECAT_ANDROID ?? '', ios: env.VITE_REVENUECAT_IOS ?? '' };

/** Factures suivies en même temps sans abonnement. */
export const LIMITE_GRATUITE = 2;

/** Prix affichés sur le web. Dans les stores, c'est le prix du store qui s'affiche. */
export const PRIX_WEB = { annuel: 3900, mensuel: 590 } as const;

/** Identité de l'éditeur, obligatoire avant la mise en vente (npm run lancement la contrôle). */
export const EDITEUR = {
  nom: env.VITE_EDITEUR_NOM ?? '',
  statut: env.VITE_EDITEUR_STATUT ?? '',
  adresse: env.VITE_EDITEUR_ADRESSE ?? '',
  siret: env.VITE_EDITEUR_SIRET ?? '',
  email: env.VITE_EDITEUR_EMAIL ?? '',
  hebergeur: env.VITE_EDITEUR_HEBERGEUR ?? 'Netlify, Inc., 512 2nd Street, San Francisco, CA 94107, États-Unis',
};
