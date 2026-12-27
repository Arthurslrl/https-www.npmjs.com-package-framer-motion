import { contraste, lisible, melanger, vive, voile } from './couleurs';
import { borne, entreeSortie, rebond, sortie, sortieForte } from './temps';
import { composer, fonte, hauteurCapitale, type Bloc } from './texte';
import type { Diapo, Images, Scenario, Toile } from './types';

export interface Zone {
  x: number;
  y: number;
  l: number;
  h: number;
}

export interface Palette {
  fond: string;
  texte: string;
  accent: string;
  surAccent: string;
  doux: string;
}

export type Apparition = 'claque' | 'glisse' | 'masque' | 'frappe' | 'etiquette';

export interface Style {
  nom: string;
  resume: string;
  /** `etendue` : écart de taille entre une grande accroche et un petit titre (0 = même taille partout). */
  titre: { police: string; max: number; interligne: number; etendue: number; majuscules?: boolean };
  corps: { police: string; taille: number; interligne: number };
  alignement: 'gauche' | 'centre';
  apparition: Apparition;
  emphase: 'bloc' | 'couleur' | 'marqueur';
  transition: 'cercle' | 'coupe' | 'pousse' | 'volet';
  rayon: number;
  zone(c: Contexte): Zone;
  palette(s: Scenario, rang: number): Palette;
  decor(c: Contexte): void;
  /** Un style peut reprendre la main sur certains genres de diapos. */
  propre?: Partial<{ [G in Diapo['genre']]: (c: Contexte, d: Extract<Diapo, { genre: G }>) => void }>;
}

export interface Contexte {
  ctx: Toile;
  l: number;
  h: number;
  t: number;
  d: number;
  T: number;
  temps: number;
  i: number;
  n: number;
  fixe: boolean;
  scenario: Scenario;
  images: Images;
  style: Style;
  p: Palette;
  zone: Zone;
}

/** Impulsion qui retombe après chaque temps : le décor bat avec la musique. */
export function battement(c: Contexte, tous = 1): number {
  if (c.fixe) return 0;
  const periode = c.temps * tous;
  return Math.exp(-6 * ((c.T % periode) / periode));
}

/** Couleur de marque qui ressort sur la surface donnée (le fond de la scène par défaut). */
export function marquante(c: Contexte, seuil = 3, surface = c.p.fond): string {
  const { accent, fond, encre } = c.scenario.marque;
  return vive(surface, [accent, fond, encre, '#FFFFFF'], seuil);
}

/** Taille de titre pour une diapo secondaire, selon l'étendue du style. */
export const palier = (c: Contexte, facteur: number) => c.style.titre.max * (1 - (1 - facteur) * c.style.titre.etendue);

export const avance = (c: Contexte, debut: number, duree: number) => (c.fixe ? 1 : borne((c.t - debut) / duree));

export function rectangle(ctx: Toile, x: number, y: number, l: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, l), Math.max(0, h), Math.max(0, Math.min(r, l / 2, h / 2)));
}

export function zigzag(ctx: Toile, x: number, y: number, l: number, h: number, pas: number, decalage = 0) {
  ctx.beginPath();
  let haut = true;
  for (let px = x - pas * 2 + (decalage % (pas * 2)); px <= x + l + pas * 2; px += pas) {
    if (haut) ctx.lineTo(px, y + h);
    else ctx.lineTo(px, y);
    haut = !haut;
  }
}

export function etoile(ctx: Toile, x: number, y: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rayon = i % 2 ? r * 0.46 : r;
    ctx.lineTo(x + Math.cos(a) * rayon, y + Math.sin(a) * rayon);
  }
  ctx.closePath();
}

export function coche(ctx: Toile, x: number, y: number, r: number, part: number) {
  const a = [x - r * 0.42, y + r * 0.02] as const;
  const b = [x - r * 0.1, y + r * 0.34] as const;
  const f = [x + r * 0.46, y - r * 0.32] as const;
  ctx.beginPath();
  ctx.moveTo(...a);
  const p1 = borne(part / 0.35);
  ctx.lineTo(a[0] + (b[0] - a[0]) * p1, a[1] + (b[1] - a[1]) * p1);
  if (part > 0.35) {
    const p2 = borne((part - 0.35) / 0.65);
    ctx.lineTo(b[0] + (f[0] - b[0]) * p2, b[1] + (f[1] - b[1]) * p2);
  }
}

export interface OptionsBloc {
  couleur?: string;
  debut?: number;
  apparition?: Apparition;
  /** Durée sur laquelle les mots s'étalent. */
  etalement?: number;
  forte?: string;
}

/** Écrit un bloc composé, avec l'apparition propre au style. */
export function ecrire(c: Contexte, b: Bloc, x: number, y: number, o: OptionsBloc = {}) {
  const { ctx, p, style } = c;
  const debut = o.debut ?? 0;
  const mode = o.apparition ?? style.apparition;
  const couleur = o.couleur ?? p.texte;
  const forte = o.forte ?? marquante(c, 3);
  const nombre = Math.max(1, b.mots.length);
  const ecart = Math.min(mode === 'claque' ? c.temps / 2 : 0.09, (o.etalement ?? Math.min(1.1, c.d * 0.4)) / nombre);
  ctx.save();
  ctx.font = fonte(b.police, b.taille);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  if (mode === 'etiquette') {
    const marge = b.taille * 0.3;
    b.lignes.forEach((ligne, n) => {
      const part = sortieForte(avance(c, debut + n * 0.1, 0.32));
      if (part <= 0) return;
      ctx.save();
      const cx = x + ligne.x + ligne.largeur / 2;
      const cy = y + ligne.y - b.capitale / 2;
      ctx.translate(cx, cy);
      ctx.scale(0.86 + 0.14 * part, 0.86 + 0.14 * part);
      ctx.globalAlpha *= part;
      ctx.fillStyle = '#FFFFFF';
      rectangle(ctx, -ligne.largeur / 2 - marge, -b.pas / 2 - 2, ligne.largeur + marge * 2, b.pas + 4, b.taille * 0.24);
      ctx.fill();
      ctx.restore();
    });
    b.mots.forEach((m) => {
      const part = sortieForte(avance(c, debut + m.ligne * 0.1, 0.32));
      ctx.globalAlpha = part;
      ctx.fillStyle = m.fort ? marquante(c, 3.2, '#FFFFFF') : '#14131A';
      ctx.fillText(m.texte, x + m.x, y + b.lignes[m.ligne]!.y);
    });
    ctx.restore();
    return;
  }

  if (mode === 'frappe') {
    const total = b.mots.reduce((s, m) => s + m.texte.length + 1, 0);
    const vitesse = Math.max(26, total / Math.max(0.6, c.d * 0.55));
    let reste = c.fixe ? Infinity : Math.floor((c.t - debut) * vitesse);
    let curseur: [number, number] | null = null;
    for (const m of b.mots) {
      const ly = y + b.lignes[m.ligne]!.y;
      if (reste <= 0) break;
      const morceau = m.texte.slice(0, reste);
      ctx.fillStyle = m.fort ? forte : couleur;
      ctx.fillText(morceau, x + m.x, ly);
      curseur = [x + m.x + ctx.measureText(morceau).width + b.taille * 0.12, ly];
      reste -= m.texte.length + 1;
    }
    const visible = c.fixe || c.t < debut ? false : reste <= 0 || Math.floor(c.T * 2.4) % 2 === 0;
    if (visible) {
      const [cx, cy] = curseur ?? [x, y + b.capitale];
      ctx.fillStyle = forte;
      ctx.fillRect(cx, cy - b.capitale * 1.08, b.taille * 0.5, b.capitale * 1.24);
    }
    ctx.restore();
    return;
  }

  for (const m of b.mots) {
    const ligne = b.lignes[m.ligne]!;
    const px = x + m.x;
    const py = y + ligne.y;
    const depart = debut + (mode === 'masque' ? m.ligne * 0.13 : m.rang * ecart);
    const brut = avance(c, depart, mode === 'claque' ? 0.16 : mode === 'masque' ? 0.6 : 0.42);
    if (brut <= 0) continue;
    ctx.save();
    if (mode === 'masque') {
      ctx.beginPath();
      ctx.rect(px - b.taille * 0.2, py - b.capitale - b.taille * 0.32, m.largeur + b.taille * 0.4, b.capitale + b.taille * 0.62);
      ctx.clip();
      ctx.translate(0, (1 - sortieForte(brut)) * b.pas * 1.1);
    } else if (mode === 'claque') {
      const e = 1 + (1 - sortie(brut)) * 0.42;
      ctx.translate(px + m.largeur / 2, py - b.capitale / 2);
      ctx.scale(e, e);
      ctx.translate(-px - m.largeur / 2, -py + b.capitale / 2);
      ctx.globalAlpha *= borne(brut * 2.5);
    } else {
      ctx.translate(0, (1 - sortie(brut)) * b.taille * 0.55);
      ctx.globalAlpha *= sortie(brut);
    }
    const suivant = b.mots[m.rang + 1];
    const liaison = m.fort && suivant?.fort && suivant.ligne === m.ligne ? suivant.x - m.x - m.largeur : 0;
    if (m.fort && style.emphase === 'bloc') {
      const mx = b.taille * 0.1;
      const my = b.taille * 0.1;
      ctx.fillStyle = p.accent;
      ctx.fillRect(px - mx, py - b.capitale - my, m.largeur + mx * 2 + liaison, b.capitale + my * 2);
      ctx.fillStyle = p.surAccent;
    } else if (m.fort && style.emphase === 'marqueur') {
      const part = entreeSortie(avance(c, depart + 0.35, 0.45));
      const brute = c.scenario.marque.accent;
      ctx.fillStyle = contraste(brute, p.texte) > 3 ? brute : melanger(brute, p.fond, 0.55);
      ctx.fillRect(px - b.taille * 0.05, py - b.capitale * 0.44, (m.largeur + b.taille * 0.1 + liaison) * part, b.capitale * 0.58);
      ctx.fillStyle = couleur;
    } else ctx.fillStyle = m.fort ? forte : couleur;
    ctx.fillText(m.texte, px, py);
    ctx.restore();
  }
  ctx.restore();
}

export function titre(c: Contexte, texte: string, o: { l?: number; h?: number; max?: number; lignesMax?: number } = {}): Bloc {
  const { titre: t, alignement } = c.style;
  return composer(c.ctx, texte, {
    police: t.police,
    max: o.max ?? t.max,
    min: 34,
    largeur: o.l ?? c.zone.l,
    hauteur: o.h ?? c.zone.h,
    interligne: t.interligne,
    majuscules: t.majuscules,
    alignement,
    langue: c.scenario.langue,
    // Deux mots par ligne en moyenne : sans ça, une petite accroche s'étire en colonne.
    lignesMax: o.lignesMax ?? Math.max(2, Math.ceil(texte.split(/\s+/).filter((m) => /[\p{L}\p{N}]/u.test(m)).length * 0.55)),
  });
}

export function corps(c: Contexte, texte: string, o: { l?: number; h?: number; max?: number; police?: string; alignement?: 'gauche' | 'centre' } = {}): Bloc {
  const { corps: t, alignement } = c.style;
  return composer(c.ctx, texte, {
    police: o.police ?? t.police,
    max: o.max ?? t.taille,
    min: 26,
    largeur: o.l ?? c.zone.l,
    hauteur: o.h ?? c.zone.h,
    interligne: t.interligne,
    alignement: o.alignement ?? alignement,
    langue: c.scenario.langue,
  });
}

/** Centre une pile d'éléments dans la zone sûre. Renvoie l'ordonnée de départ. */
export const poser = (c: Contexte, hauteur: number, ancrage = 0.46) => c.zone.y + Math.max(0, (c.zone.h - hauteur) * ancrage);

export function logo(c: Contexte, x: number, y: number, cote: number, echelle = 1) {
  const { ctx, scenario, images, p } = c;
  const { marque } = scenario;
  const image = marque.logo ? images.get(marque.logo) : undefined;
  ctx.save();
  ctx.translate(x + cote / 2, y + cote / 2);
  ctx.scale(echelle, echelle);
  ctx.translate(-cote / 2, -cote / 2);
  rectangle(ctx, 0, 0, cote, cote, cote * 0.24);
  if (image) {
    ctx.save();
    ctx.clip();
    const k = Math.max(cote / image.width, cote / image.height);
    ctx.drawImage(image as CanvasImageSource, (cote - image.width * k) / 2, (cote - image.height * k) / 2, image.width * k, image.height * k);
    ctx.restore();
  } else {
    const fond = contraste(marque.accent, p.fond) > 1.5 ? marque.accent : lisible(p.fond, [marque.fond, marque.encre], 1.5);
    ctx.fillStyle = fond;
    ctx.fill();
    ctx.fillStyle = lisible(fond, [marque.encre, '#FFFFFF'], 4);
    ctx.font = fonte('TbBlocs', cote * 0.54);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText((marque.nom[0] ?? 'T').toUpperCase(), cote / 2, cote / 2 + hauteurCapitale(ctx, 'TbBlocs', cote * 0.54) / 2);
  }
  ctx.restore();
}

/** Nom de l'app, discret, toujours au même endroit. */
export function signature(c: Contexte, x: number, y: number, couleur = c.p.texte) {
  const { ctx, scenario } = c;
  logo(c, x, y, 52);
  ctx.save();
  ctx.fillStyle = couleur;
  ctx.font = fonte('TbDirect', 34);
  ctx.textBaseline = 'middle';
  ctx.fillText(scenario.marque.nom, x + 70, y + 28);
  ctx.restore();
}

/** Compteur : on anime le nombre en gardant son écriture d'origine. */
export function compter(valeur: string, part: number): string {
  const m = /^(\D*?)(\d[\d\s\u00A0\u202F]*(?:[.,]\d+)?)(.*)$/s.exec(valeur);
  if (!m || part >= 1) return valeur;
  const [, avant = '', brut = '', apres = ''] = m;
  const separateur = brut.includes(',') ? ',' : '.';
  const net = brut.replace(/[\s\u00A0\u202F]/g, '').replace(',', '.');
  const decimales = net.split('.')[1]?.length ?? 0;
  const courant = (Number(net) * part).toFixed(decimales);
  const [entier = '0', fin] = courant.split('.');
  const groupe = /\d[\s\u00A0\u202F]\d/.test(brut) ? entier.replace(/\B(?=(\d{3})+$)/g, '\u00A0') : entier;
  const espace = /[\s\u00A0\u202F]$/.test(brut) ? '\u00A0' : '';
  return avant + groupe + (fin ? separateur + fin : '') + espace + apres;
}

export function telephone(c: Contexte, image: { width: number; height: number }, x: number, y: number, l: number, h: number, debut: number) {
  const { ctx } = c;
  const part = sortieForte(avance(c, debut, 0.7));
  if (part <= 0) return;
  ctx.save();
  ctx.translate(0, (1 - part) * 420);
  ctx.globalAlpha *= borne(part * 1.6);
  const bord = 16;
  ctx.fillStyle = voile('#000000', 0.16);
  rectangle(ctx, x - bord, y - bord + 22, l + bord * 2, h + bord * 2, 82);
  ctx.fill();
  ctx.fillStyle = '#0D0D12';
  rectangle(ctx, x - bord, y - bord, l + bord * 2, h + bord * 2, 82);
  ctx.fill();
  rectangle(ctx, x, y, l, h, 66);
  ctx.clip();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x, y, l, h);
  const k = l / image.width;
  const surplus = Math.max(0, image.height * k - h);
  const glisse = c.fixe ? 0 : entreeSortie(borne((c.t - debut - 0.9) / Math.max(0.8, c.d - debut - 1.4)));
  ctx.drawImage(image as CanvasImageSource, x, y - surplus * glisse, l, image.height * k);
  ctx.restore();
}

export { rebond, sortie, sortieForte, entreeSortie, borne };
