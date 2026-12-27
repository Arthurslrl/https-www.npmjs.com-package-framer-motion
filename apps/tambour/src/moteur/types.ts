export type Format = 'video' | 'diapos' | 'carrousel';
export type StyleId = 'affiche' | 'direct' | 'bulles' | 'console' | 'revue' | 'blocs';
export type SonId = 'marche' | 'soleil' | 'club' | 'nuit' | 'tension' | 'muet';
export type Langue = 'fr' | 'en';

/** Une diapo est aussi une scène de vidéo : le même contenu sert aux trois formats. */
export type Diapo =
  | { genre: 'accroche'; texte: string; sur?: string }
  | { genre: 'point'; texte: string; detail?: string }
  | { genre: 'bascule'; avant: string; apres: string }
  | { genre: 'chiffre'; valeur: string; legende: string }
  | { genre: 'avis'; texte: string; auteur: string; note?: number }
  | { genre: 'liste'; titre: string; lignes: string[] }
  | { genre: 'dialogue'; lignes: { de: 'eux' | 'nous'; texte: string }[] }
  | { genre: 'ecran'; texte: string; image?: string }
  | { genre: 'livraison'; commande: string; texte: string }
  | { genre: 'appel'; texte: string; mention?: string };

export type GenreDiapo = Diapo['genre'];

export interface Marque {
  nom: string;
  url: string;
  /** Couleur principale, encre foncée et couleur d'appoint, en hexadécimal. */
  fond: string;
  encre: string;
  accent: string;
  /** Identifiant d'un média chargé par l'hôte. Sans logo, on dessine un monogramme. */
  logo?: string;
}

export interface Scenario {
  format: Format;
  style: StyleId;
  son: SonId;
  langue: Langue;
  marque: Marque;
  diapos: Diapo[];
  /** Signature de la formule gratuite. */
  filigrane?: boolean;
}

/** Sous-ensemble commun au canvas du navigateur et à celui de Node. */
export type Toile = CanvasRenderingContext2D;
export interface ImageChargee {
  readonly width: number;
  readonly height: number;
}
export type Images = ReadonlyMap<string, ImageChargee>;

export const DIMENSIONS: Record<Format, { l: number; h: number }> = {
  video: { l: 1080, h: 1920 },
  diapos: { l: 1080, h: 1920 },
  carrousel: { l: 1080, h: 1350 },
};

export const IMAGES_PAR_SECONDE = 30;
