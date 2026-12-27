import type { Diapo, Format, Langue, Marque, SonId, StyleId } from '../moteur/types';

export type { Diapo, Format, Langue, Marque, SonId, StyleId };

export type OffreId = 'gratuit' | 'solo' | 'studio';

export type TypeFait = 'livraison' | 'avis' | 'chiffre' | 'question' | 'coulisse';
export type GenreSource = 'github' | 'appstore' | 'site' | 'manuel' | 'ia' | 'api';

/** La matière première : rien ne se publie sans partir d'un fait. */
export interface Fait {
  id: string;
  projetId: string;
  type: TypeFait;
  texte: string;
  detail?: string;
  source: { genre: GenreSource; ref?: string; url?: string; auteur?: string; note?: number; /** Première ligne du commit, telle quelle. */ brut?: string };
  date: string;
  /** 1 = détail, 2 = utile, 3 = fait marquant. */
  force: 1 | 2 | 3;
  archive?: boolean;
  creeLe: string;
}

export interface Cadence {
  /** Quatre rangées de la boîte à rythmes. */
  heures: [string, string, string, string];
  /** Pads allumés, « jour-rangée » : lundi première rangée = « 1-0 ». */
  pads: string[];
  actif: boolean;
  /** `toujours` : rien ne part sans ton accord. `si_verifie` : part seul si le garde-fou est vert. */
  validation: 'toujours' | 'si_verifie';
  /** Qui écrit : le rédacteur intégré, ou ton IA branchée en MCP (avec l'intégré en secours). */
  redacteur: 'integre' | 'mon_ia';
}

export interface Angle {
  /** Complète « Sans X, on finit par … ». */
  sinon: string;
  /** Complète « Avec X, on peut … ». */
  peut: string;
}

export interface Projet {
  id: string;
  compteId: string;
  slug: string;
  nom: string;
  url: string;
  /** Paires « sans le produit / avec le produit », à l'infinitif. Plusieurs angles évitent de se répéter. */
  angles: Angle[];
  pour: string;
  ton: 'tu' | 'vous';
  langue: Langue;
  marque: Marque;
  styles: StyleId[];
  son: SonId;
  motsCles: string[];
  interdits: string[];
  captures: string[];
  cadence: Cadence;
  fuseau: string;
  /** Ajoute « Texte écrit avec une IA » à la légende. */
  mentionIa: boolean;
  /** Projet d'exemple : ses résultats sont fictifs et l'app le dit. */
  exemple?: boolean;
  depot?: string;
  appStore?: { id: string; pays: string };
  creeLe: string;
}

export type FormuleId =
  | 'attendu' | 'avant_apres' | 'arret' | 'et_si' | 'recap' | 'coulisses' | 'parole_client' | 'preuve' | 'reponse'
  | 'erreur' | 'tuto' | 'mythe' | 'histoire' | 'pov';

export type Gravite = 'bloque' | 'alerte' | 'conseil';
export type GenrePoint = 'chiffre' | 'avis' | 'superlatif' | 'urgence' | 'comparaison' | 'doublon' | 'interdit' | 'longueur' | 'source' | 'langue';

export interface Point {
  id: string;
  genre: GenrePoint;
  gravite: Gravite;
  /** Rang de la diapo, ou `legende`. */
  ou: number | 'legende' | 'tout';
  extrait: string;
  message: string;
}

export interface Verification {
  etat: 'vert' | 'orange' | 'rouge';
  points: Point[];
  /** Affirmations retrouvées dans un fait. */
  prouve: { extrait: string; faitId: string }[];
}

export type StatutContenu = 'a_valider' | 'programme' | 'publie' | 'echec' | 'ecarte';

export interface Contenu {
  id: string;
  projetId: string;
  format: Format;
  style: StyleId;
  son: SonId;
  langue: Langue;
  formule: FormuleId;
  diapos: Diapo[];
  legende: string;
  faits: string[];
  origine: 'integre' | 'ia' | 'toi';
  statut: StatutContenu;
  /** Créneau visé, en UTC. */
  prevuLe?: string;
  publieLe?: string;
  /** Code du lien suivi. */
  code: string;
  verif: Verification;
  /** Points que l'auteur a relus et assumés. */
  assumes: string[];
  creeLe: string;
  majLe: string;
}

export type ReseauId =
  | 'tiktok' | 'instagram' | 'youtube' | 'facebook' | 'linkedin' | 'x' | 'threads'
  | 'bluesky' | 'mastodon' | 'telegram' | 'discord' | 'webhook' | 'telephone';

export type GenreConnexion = 'uploadpost' | 'bluesky' | 'mastodon' | 'telegram' | 'discord' | 'webhook' | 'telephone';

export interface Connexion {
  id: string;
  projetId: string;
  genre: GenreConnexion;
  libelle: string;
  reseaux: ReseauId[];
  /** Réglages non secrets (instance, identifiant, profil…). */
  reglages: Record<string, string>;
  /** Secrets chiffrés, jamais renvoyés au navigateur. */
  coffre?: string;
  creeLe: string;
}

export interface Publication {
  id: string;
  projetId: string;
  contenuId: string;
  connexionId: string;
  reseau: ReseauId;
  statut: 'attente' | 'publiee' | 'a_faire' | 'echec';
  essais: number;
  prochainEssai?: string;
  erreur?: string;
  url?: string;
  reference?: string;
  majLe: string;
}

export interface Compteur {
  id: string;
  projetId: string;
  contenuId: string;
  jour: string;
  visites: number;
  /** Visites passées par le lien en bio, attribuées au dernier contenu publié. */
  bio: number;
  inscriptions: number;
  ventes: number;
  /** En centimes. */
  montant: number;
}

export interface Inspiration {
  id: string;
  projetId: string;
  lien: string;
  reseau: ReseauId;
  auteur: string;
  accroche: string;
  formule: FormuleId;
  vues?: number;
  /** Vues habituelles du compte : le rapport des deux dit si la vidéo sort du lot. */
  habitude?: number;
  note?: string;
  origine: 'toi' | 'ia';
  creeLe: string;
}

/** Une place dans le calendrier que l'IA de l'utilisateur doit remplir. */
export interface Brief {
  id: string;
  projetId: string;
  faitId: string;
  formule: FormuleId;
  format: Format;
  style: StyleId;
  pourLe: string;
  statut: 'a_ecrire' | 'rendu' | 'repris';
  contenuId?: string;
  creeLe: string;
}

export interface Resultat {
  visites: number;
  bio: number;
  inscriptions: number;
  ventes: number;
  montant: number;
}
