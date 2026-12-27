import type { Langue, Toile } from './types';

/** Espaces insécables : jamais de point d'interrogation seul en début de ligne. */
export function typographier(texte: string, langue: Langue): string {
  const FINE = '\u00A0';
  let t = texte.replace(/\s+/g, ' ').trim().replace(/'/g, '\u2019');
  if (langue === 'fr') {
    t = t
      .replace(/ ?([?!;:»%€])/g, (tout, signe: string, i: number, source: string) => {
        const avant = source[i - 1] ?? '';
        const suivant = source[i + tout.length] ?? '';
        if (signe === ':' && !tout.startsWith(' ') && (suivant === '/' || /\d/.test(suivant))) return tout;
        if (!tout.startsWith(' ') && (signe === '%' || signe === '€') && !/\d/.test(avant)) return tout;
        return i === 0 ? signe : FINE + signe;
      })
      .replace(/« ?/g, `«${FINE}`)
      .replace(/([?!])\u00A0([?!])/g, '$1$2')
      .replace(/(\d) (?=\d{3}(\D|$))/g, `$1${FINE}`);
  }
  return t;
}

export interface Mot {
  texte: string;
  fort: boolean;
  largeur: number;
  x: number;
  ligne: number;
  rang: number;
}

export interface Bloc {
  mots: Mot[];
  lignes: { largeur: number; x: number; y: number }[];
  taille: number;
  /** Distance entre deux lignes de base. */
  pas: number;
  /** Hauteur des capitales, pour centrer à l'œil. */
  capitale: number;
  hauteur: number;
  largeur: number;
  police: string;
}

export interface OptionsTexte {
  police: string;
  max: number;
  min?: number;
  largeur: number;
  hauteur: number;
  interligne?: number;
  alignement?: 'gauche' | 'centre' | 'droite';
  majuscules?: boolean;
  langue?: Langue;
  lignesMax?: number;
}

/** `*mot*` marque l'emphase. Le reste du balisage est ignoré. */
export function decouper(texte: string): { texte: string; fort: boolean }[] {
  const mots: { texte: string; fort: boolean }[] = [];
  let fort = false;
  for (const brut of texte.split(' ')) {
    if (!brut) continue;
    let courant = '';
    let fortMot = fort;
    for (const c of brut) {
      if (c === '*') {
        fort = !fort;
        if (fort) fortMot = true;
      } else courant += c;
    }
    if (courant) mots.push({ texte: courant, fort: fortMot });
  }
  return mots;
}

export const sansBalises = (t: string) => t.replace(/\*/g, '');

const memoire = new Map<string, Bloc>();
const capitales = new Map<string, number>();

export function fonte(police: string, taille: number): string {
  return `${taille}px "${police}", sans-serif`;
}

export function hauteurCapitale(ctx: Toile, police: string, taille: number): number {
  let ratio = capitales.get(police);
  if (ratio === undefined) {
    ctx.save();
    ctx.font = fonte(police, 200);
    ratio = (ctx.measureText('H').actualBoundingBoxAscent || 140) / 200;
    ctx.restore();
    capitales.set(police, ratio);
  }
  return ratio * taille;
}

/** À appeler quand une police vient de finir de charger. */
export function oublierMesures(): void {
  memoire.clear();
  capitales.clear();
}

/** Trouve la plus grande taille qui tient dans la boîte, puis équilibre les lignes. */
export function composer(ctx: Toile, source: string, o: OptionsTexte): Bloc {
  const langue = o.langue ?? 'fr';
  const cle = [source, o.police, o.max, o.min, o.largeur, o.hauteur, o.interligne, o.alignement, o.majuscules, langue, o.lignesMax].join('|');
  const connu = memoire.get(cle);
  if (connu) return connu;

  let texte = typographier(source, langue);
  if (o.majuscules) texte = texte.toLocaleUpperCase(langue);
  const mots = decouper(texte);
  const ratio = o.interligne ?? 1.08;
  const min = o.min ?? 28;

  ctx.save();
  const essayer = (taille: number) => {
    ctx.font = fonte(o.police, taille);
    const espace = ctx.measureText('n n').width - ctx.measureText('nn').width;
    const largeurs = mots.map((m) => ctx.measureText(m.texte).width);
    return { espace, largeurs, pluslarge: Math.max(0, ...largeurs) };
  };
  const couper = (largeurs: number[], espace: number, limite: number) => {
    const lignes: number[][] = [];
    let ligne: number[] = [];
    let l = 0;
    largeurs.forEach((w, i) => {
      const ajout = ligne.length ? espace + w : w;
      if (ligne.length && l + ajout > limite) {
        lignes.push(ligne);
        ligne = [i];
        l = w;
      } else {
        ligne.push(i);
        l += ajout;
      }
    });
    if (ligne.length) lignes.push(ligne);
    return lignes;
  };

  let taille = o.max;
  let mesure = essayer(taille);
  let lignes = couper(mesure.largeurs, mesure.espace, o.largeur);
  const tient = () => {
    const h = hauteurCapitale(ctx, o.police, taille) + (lignes.length - 1) * taille * ratio;
    return mesure.pluslarge <= o.largeur && h <= o.hauteur && (!o.lignesMax || lignes.length <= o.lignesMax);
  };
  while (!tient() && taille > min) {
    taille = Math.max(min, Math.floor(taille * 0.955));
    mesure = essayer(taille);
    lignes = couper(mesure.largeurs, mesure.espace, o.largeur);
  }
  if (lignes.length > 1) {
    let bas = mesure.pluslarge;
    let haut = o.largeur;
    for (let i = 0; i < 12; i++) {
      const milieu = (bas + haut) / 2;
      if (couper(mesure.largeurs, mesure.espace, milieu).length <= lignes.length) haut = milieu;
      else bas = milieu;
    }
    lignes = couper(mesure.largeurs, mesure.espace, haut);
  }
  const capitale = hauteurCapitale(ctx, o.police, taille);
  ctx.restore();

  const pas = taille * ratio;
  const resultat: Bloc = {
    mots: [],
    lignes: [],
    taille,
    pas,
    capitale,
    hauteur: capitale + (lignes.length - 1) * pas,
    largeur: 0,
    police: o.police,
  };
  lignes.forEach((indices, n) => {
    const largeur = indices.reduce((s, i, j) => s + mesure.largeurs[i]! + (j ? mesure.espace : 0), 0);
    const x = o.alignement === 'centre' ? (o.largeur - largeur) / 2 : o.alignement === 'droite' ? o.largeur - largeur : 0;
    resultat.lignes.push({ largeur, x, y: capitale + n * pas });
    resultat.largeur = Math.max(resultat.largeur, largeur);
    let curseur = x;
    for (const i of indices) {
      resultat.mots.push({ ...mots[i]!, largeur: mesure.largeurs[i]!, x: curseur, ligne: n, rang: i });
      curseur += mesure.largeurs[i]! + mesure.espace;
    }
  });
  if (memoire.size > 600) memoire.delete(memoire.keys().next().value!);
  memoire.set(cle, resultat);
  return resultat;
}
