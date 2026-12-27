import { contraste, lisible, melanger, vive } from './couleurs';
import {
  avance, battement, borne, coche, compter, corps, ecrire, etoile, logo, marquante, palier, poser, rebond, rectangle, sortie, sortieForte, telephone, titre,
  type Contexte,
} from './scene';
import { composer, fonte } from './texte';
import type { Diapo, GenreDiapo } from './types';

type Dessin<G extends GenreDiapo> = (c: Contexte, d: Extract<Diapo, { genre: G }>) => void;

const centre = (c: Contexte) => c.style.alignement === 'centre';

/** Bulle de dialogue. Renvoie sa hauteur, pour empiler les suivantes. */
export function bulle(c: Contexte, texte: string, de: 'eux' | 'nous', y: number, debut: number, max = 58, suivante = false): number {
  const { ctx, zone, p } = c;
  const marge = max * 0.62;
  const b = composer(ctx, texte, {
    police: 'TbDirect',
    max,
    min: 30,
    largeur: zone.l * 0.88 - marge * 2,
    hauteur: zone.h * 0.6,
    interligne: 1.2,
    langue: c.scenario.langue,
  });
  const l = b.largeur + marge * 2;
  const h = b.hauteur + marge * 1.9;
  const nous = de === 'nous';
  const x = nous ? zone.x + zone.l - l : zone.x;
  const attente = 0.42;
  const part = rebond(avance(c, debut + attente, 0.34));
  const { accent, fond: principale, encre: sombre } = c.scenario.marque;
  const fond = nous ? vive(p.fond, [accent, principale, sombre], 1.35) : contraste(p.fond, '#FFFFFF') > 1.12 ? '#FFFFFF' : melanger(p.fond, '#14131A', 0.07);
  const encre = lisible(fond, [c.scenario.marque.encre, '#FFFFFF'], 4.5);

  if (!c.fixe && c.t >= debut && c.t < debut + attente) {
    const apparait = sortie(avance(c, debut, 0.16));
    ctx.save();
    ctx.globalAlpha = apparait;
    ctx.fillStyle = fond;
    const lp = max * 2.7;
    const px = nous ? zone.x + zone.l - lp : zone.x;
    rectangle(ctx, px, y, lp, max * 1.6, max * 0.8);
    ctx.fill();
    ctx.fillStyle = encre;
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = apparait * (0.35 + 0.5 * Math.max(0, Math.sin(c.t * 9 - i * 0.9)));
      ctx.beginPath();
      ctx.arc(px + lp / 2 + (i - 1) * max * 0.5, y + max * 0.8, max * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  if (part > 0) {
    ctx.save();
    const ax = nous ? x + l : x;
    ctx.translate(ax, y + h);
    ctx.scale(part, part);
    ctx.translate(-ax, -y - h);
    ctx.fillStyle = fond;
    const r = max * 0.74;
    const petit = suivante ? r : max * 0.16;
    ctx.beginPath();
    ctx.roundRect(x, y, l, h, nous ? [r, r, petit, r] : [r, r, r, petit]);
    ctx.fill();
    ctx.fillStyle = encre;
    ctx.font = fonte('TbDirect', b.taille);
    ctx.textBaseline = 'alphabetic';
    for (const m of b.mots) {
      ctx.fillStyle = m.fort && !nous ? marquante(c, 3.2, fond) : encre;
      ctx.fillText(m.texte, x + marge + m.x, y + marge * 0.95 + b.lignes[m.ligne]!.y);
    }
    ctx.restore();
  }
  return h;
}

function pilule(c: Contexte, texte: string, x: number, y: number, debut: number, max = 46) {
  const { ctx } = c;
  const b = composer(ctx, texte, { police: 'TbDirect', max, min: 26, largeur: c.zone.l - max * 1.7, hauteur: max * 2, lignesMax: 1, langue: c.scenario.langue });
  const l = b.largeur + b.taille * 1.7;
  const h = b.taille * 2.05;
  const part = rebond(avance(c, debut, 0.36));
  const px = centre(c) ? c.zone.x + (c.zone.l - l) / 2 : x;
  if (part > 0) {
    ctx.save();
    ctx.translate(px + l / 2, y + h / 2);
    ctx.scale(part, part);
    ctx.translate(-px - l / 2, -y - h / 2);
    const fond = marquante(c, 1.6);
    ctx.fillStyle = fond;
    rectangle(ctx, px, y, l, h, c.style.rayon > 20 ? h / 2 : c.style.rayon);
    ctx.fill();
    ctx.fillStyle = lisible(fond, [c.scenario.marque.encre, '#FFFFFF'], 4.5);
    ctx.font = fonte('TbDirect', b.taille);
    ctx.textBaseline = 'alphabetic';
    for (const m of b.mots) ctx.fillText(m.texte, px + b.taille * 0.85 + m.x, y + (h + b.capitale) / 2);
    ctx.restore();
  }
  return h;
}

export const GENRES: { [G in GenreDiapo]: Dessin<G> } = {
  accroche(c, d) {
    const sur = d.sur ? corps(c, d.sur, { max: c.style.corps.taille * 0.92, h: 180 }) : null;
    const ecart = sur ? c.style.corps.taille * 1.1 : 0;
    const b = titre(c, d.texte, { h: c.zone.h * 0.92 - (sur ? sur.hauteur + ecart : 0) });
    let y = poser(c, b.hauteur + (sur ? sur.hauteur + ecart : 0));
    if (sur) {
      ecrire(c, sur, c.zone.x, y, { apparition: 'glisse', debut: 0 });
      y += sur.hauteur + ecart;
    }
    ecrire(c, b, c.zone.x, y, { debut: sur ? 0.3 : 0.04 });
  },

  point(c, d) {
    const detail = d.detail ? corps(c, d.detail, { h: c.zone.h * 0.4 }) : null;
    const ecart = detail ? c.style.corps.taille * 1.35 : 0;
    const b = titre(c, d.texte, { max: palier(c, 0.8), h: c.zone.h * 0.9 - (detail ? detail.hauteur + ecart : 0) });
    const y = poser(c, b.hauteur + ecart + (detail?.hauteur ?? 0));
    ecrire(c, b, c.zone.x, y, { debut: 0.08 });
    if (detail) ecrire(c, detail, c.zone.x, y + b.hauteur + ecart, { apparition: c.style.apparition === 'frappe' ? 'frappe' : 'glisse', debut: Math.min(1, c.d * 0.34) });
  },

  bascule(c, d) {
    const { ctx } = c;
    const max = palier(c, 0.6);
    const a = titre(c, d.avant, { max, h: c.zone.h * 0.4 });
    const b = titre(c, d.apres, { max: max * 1.16, h: c.zone.h * 0.46 });
    const ecart = max * (c.style.apparition === 'etiquette' ? 1.5 : 0.95);
    const y = poser(c, a.hauteur + ecart + b.hauteur);
    const barre = Math.max(0.7, c.d * 0.34);
    const passe = avance(c, barre, 0.35);
    ctx.save();
    ctx.globalAlpha = 1 - 0.5 * passe;
    ecrire(c, a, c.zone.x, y, { debut: 0.05, etalement: 0.4 });
    ctx.restore();
    ctx.save();
    ctx.fillStyle = c.style.apparition === 'etiquette' ? marquante(c, 1.6, '#FFFFFF') : marquante(c, 1.9);
    a.lignes.forEach((ligne, n) => {
      const part = sortie(avance(c, barre + n * 0.09, 0.26));
      const epais = Math.max(8, a.taille * 0.1);
      ctx.fillRect(c.zone.x + ligne.x - a.taille * 0.08, y + ligne.y - a.capitale / 2 - epais / 2, (ligne.largeur + a.taille * 0.16) * part, epais);
    });
    ctx.restore();
    ecrire(c, b, c.zone.x, y + a.hauteur + ecart, { debut: barre + 0.3, etalement: 0.5 });
  },

  chiffre(c, d) {
    const { ctx, zone } = c;
    const part = sortieForte(avance(c, 0.1, Math.min(1.3, c.d * 0.5)));
    const police = c.style.titre.police;
    const plein = composer(ctx, d.valeur, { police, max: c.style.titre.police === 'TbAffiche' ? 520 : 340, min: 90, largeur: zone.l, hauteur: zone.h * 0.5, lignesMax: 1, langue: c.scenario.langue });
    const l = corps(c, d.legende, { max: c.style.corps.taille * 1.15, h: zone.h * 0.35 });
    const ecart = c.style.corps.taille * 1.7;
    const y = poser(c, plein.hauteur + ecart + l.hauteur);
    const echelle = 1 + 0.025 * battement(c);
    ctx.save();
    ctx.font = fonte(police, plein.taille);
    ctx.textBaseline = 'alphabetic';
    const texte = compter(plein.mots.map((m) => m.texte).join(' '), part);
    const largeur = ctx.measureText(texte).width;
    const x = centre(c) ? zone.x + (zone.l - largeur) / 2 : zone.x;
    ctx.translate(x, y + plein.capitale);
    ctx.scale(echelle, echelle);
    ctx.globalAlpha = borne(part * 4);
    if (c.style.apparition === 'etiquette') {
      ctx.fillStyle = '#FFFFFF';
      rectangle(ctx, -40, -plein.capitale - 40, largeur + 80, plein.capitale + 80, 48);
      ctx.fill();
      ctx.fillStyle = marquante(c, 3, '#FFFFFF');
    } else ctx.fillStyle = marquante(c, 3);
    ctx.fillText(texte, 0, 0);
    ctx.restore();
    ecrire(c, l, zone.x, y + plein.hauteur + ecart, { apparition: 'glisse', debut: 0.55 });
  },

  avis(c, d) {
    const { ctx, p, zone } = c;
    const etoiles = Math.round(d.note ?? 0);
    const r = 34;
    const b = titre(c, `« ${d.texte} »`, { max: palier(c, 0.58), h: zone.h * 0.68 });
    const a = corps(c, d.auteur, { h: 90 });
    const haut = etoiles ? r * 2 + 56 : 0;
    const y = poser(c, haut + b.hauteur + 64 + a.hauteur);
    if (etoiles) {
      const largeur = 5 * r * 2.3 - r * 0.3;
      const x = centre(c) ? zone.x + (zone.l - largeur) / 2 : zone.x;
      for (let i = 0; i < 5; i++) {
        const part = rebond(avance(c, 0.05 + i * 0.08, 0.3));
        ctx.save();
        ctx.translate(x + r + i * r * 2.3, y + r);
        ctx.scale(part, part);
        etoile(ctx, 0, 0, r);
        ctx.fillStyle = i < etoiles ? marquante(c, 1.5) : melanger(p.fond, p.texte, 0.22);
        ctx.fill();
        ctx.restore();
      }
    }
    ecrire(c, b, zone.x, y + haut, { debut: 0.3 });
    ecrire(c, a, zone.x, y + haut + b.hauteur + 64, { apparition: 'glisse', debut: Math.min(1.5, c.d * 0.5) });
  },

  liste(c, d) {
    const { ctx, p, zone } = c;
    const t = titre(c, d.titre, { max: palier(c, 0.54), h: zone.h * 0.3 });
    const marge = 104;
    const lignes = d.lignes.slice(0, 5).map((l) => composer(ctx, l, {
      police: 'TbDirect', max: 58, min: 32, largeur: zone.l - marge, hauteur: 170, interligne: 1.16, langue: c.scenario.langue,
    }));
    const ecart = 58;
    const total = lignes.reduce((s, l) => s + Math.max(l.hauteur, 64) + ecart, -ecart);
    const y0 = poser(c, t.hauteur + 92 + total);
    ecrire(c, t, zone.x, y0, { debut: 0.04, etalement: 0.4 });
    let y = y0 + t.hauteur + 92;
    const rythme = Math.min(c.temps * 1.0, (c.d - 1.2) / Math.max(1, lignes.length));
    lignes.forEach((l, i) => {
      const debut = 0.55 + i * rythme;
      const part = rebond(avance(c, debut, 0.32));
      const h = Math.max(l.hauteur, 64);
      if (c.style.apparition === 'etiquette' && part > 0) {
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = borne(part);
        rectangle(ctx, zone.x - 24, y - 24, zone.l + 24, h + 48, 28);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      const surface = c.style.apparition === 'etiquette' ? '#FFFFFF' : p.fond;
      const pastille = marquante(c, 1.7, surface);
      if (part > 0) {
        ctx.save();
        ctx.translate(zone.x + 34, y + h / 2);
        ctx.scale(part, part);
        ctx.fillStyle = pastille;
        rectangle(ctx, -34, -34, 68, 68, c.style.rayon > 20 ? 34 : c.style.rayon);
        ctx.fill();
        ctx.strokeStyle = lisible(pastille, [c.scenario.marque.encre, '#FFFFFF'], 3);
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        coche(ctx, 0, 0, 34, avance(c, debut + 0.12, 0.26));
        ctx.stroke();
        ctx.restore();
      }
      ecrire(c, l, zone.x + marge, y + (h - l.hauteur) / 2, {
        apparition: 'glisse', debut: debut + 0.05, etalement: 0.2,
        couleur: surface === '#FFFFFF' ? '#14131A' : p.texte, forte: marquante(c, 3, surface),
      });
      y += h + ecart;
    });
  },

  dialogue(c, d) {
    const lignes = d.lignes.slice(0, 5);
    const max = lignes.length > 4 ? 54 : 64;
    const hauteurs = lignes.map((l) => {
      const b = composer(c.ctx, l.texte, { police: 'TbDirect', max, min: 30, largeur: c.zone.l * 0.88 - max * 1.24, hauteur: c.zone.h * 0.6, interligne: 1.2, langue: c.scenario.langue });
      return b.hauteur + max * 1.18;
    });
    const total = hauteurs.reduce((s, h) => s + h + 24, -24);
    let y = poser(c, total);
    const rythme = Math.max(0.5, (c.d - 1.3) / lignes.length);
    lignes.forEach((l, i) => {
      bulle(c, l.texte, l.de, y, 0.05 + i * rythme, max, lignes[i + 1]?.de === l.de);
      y += hauteurs[i]! + 24;
    });
  },

  ecran(c, d) {
    const { zone } = c;
    const image = d.image ? c.images.get(d.image) : undefined;
    if (!image) return GENRES.point(c, { genre: 'point', texte: d.texte });
    const b = titre(c, d.texte, { max: palier(c, 0.5), h: zone.h * 0.24, lignesMax: 3 });
    const bas = c.h - (c.scenario.format === 'carrousel' ? 0 : 250);
    const y = zone.y + (c.style.apparition === 'etiquette' ? 30 : 0);
    const haut = y + b.hauteur + 96;
    const l = Math.min(zone.l * 0.74, ((bas - haut) * 9) / 15);
    const x = centre(c) ? c.l / 2 - l / 2 : zone.x + (zone.l - l) / 2;
    telephone(c, image, x, haut, l, Math.min(l * 2.05, c.h - haut + 80), 0.3);
    ecrire(c, b, zone.x, y, { debut: 0.04, etalement: 0.5 });
  },

  livraison(c, d) {
    const { ctx, zone, p } = c;
    const sombre = melanger(c.scenario.marque.encre, '#000000', 0.35);
    const l = zone.l;
    const h = 330;
    const t = titre(c, d.texte, { max: palier(c, 0.66), h: zone.h * 0.5 });
    const y = poser(c, h + 92 + t.hauteur);
    const entree = sortie(avance(c, 0, 0.3));
    ctx.save();
    ctx.globalAlpha = entree;
    ctx.translate(0, (1 - entree) * 60);
    ctx.fillStyle = sombre;
    rectangle(ctx, zone.x, y, l, h, Math.max(8, c.style.rayon));
    ctx.fill();
    if (contraste(sombre, p.fond) < 1.4) {
      ctx.strokeStyle = melanger(sombre, '#FFFFFF', 0.28);
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    const commande = composer(ctx, d.commande, { police: 'TbConsole', max: 46, min: 24, largeur: l - 170, hauteur: 150, interligne: 1.32, lignesMax: 3, langue: 'en' });
    ctx.font = fonte('TbConsole', commande.taille);
    ctx.textBaseline = 'alphabetic';
    const vert = marquante(c, 4, sombre);
    ctx.fillStyle = vert;
    ctx.fillText('$', zone.x + 48, y + 56 + commande.capitale);
    ecrire(c, commande, zone.x + 48 + commande.taille * 1.1, y + 56, { apparition: 'frappe', debut: 0.25, couleur: '#FFFFFF', forte: vert });
    const fait = avance(c, Math.min(1.7, c.d * 0.48), 0.24);
    if (fait > 0) {
      ctx.globalAlpha = fait;
      ctx.strokeStyle = vert;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      coche(ctx, zone.x + 70, y + h - 74, 30, fait);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = fonte('TbConsole', 40);
      ctx.fillText(c.scenario.langue === 'fr' ? 'en ligne' : 'shipped', zone.x + 118, y + h - 60);
    }
    ctx.restore();
    ecrire(c, t, zone.x, y + h + 92, { debut: Math.min(1.95, c.d * 0.54), etalement: 0.5 });
  },

  appel(c, d) {
    const { ctx, zone, p, scenario } = c;
    const serre = zone.h < 800;
    const cote = serre ? 150 : 210;
    const ecart = serre ? 46 : 74;
    const pil = scenario.marque.url ? 46 * 2.05 : 0;
    const mention = d.mention ? corps(c, d.mention, { h: 160, max: c.style.corps.taille * 0.94 }) : null;
    const reste = zone.h - cote - ecart - (pil ? ecart + pil : 0) - (mention ? 60 + mention.hauteur : 0);
    const b = titre(c, d.texte, { max: palier(c, 0.68), h: Math.min(zone.h * 0.44, reste) });
    const total = cote + ecart + b.hauteur + (pil ? ecart + pil : 0) + (mention ? 60 + mention.hauteur : 0);
    let y = poser(c, total);
    const part = rebond(avance(c, 0.02, 0.42));
    if (part > 0) {
      const x = centre(c) ? zone.x + (zone.l - cote) / 2 : zone.x;
      logo(c, x, y, cote, part * (1 + 0.03 * battement(c)));
    }
    y += cote + ecart;
    ecrire(c, b, zone.x, y, { debut: 0.3 });
    y += b.hauteur;
    if (pil) {
      y += ecart;
      pilule(c, scenario.marque.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), zone.x, y, 0.85);
      y += pil;
    }
    if (mention) ecrire(c, mention, zone.x, y + 60, { apparition: 'glisse', debut: 1.05, couleur: p.texte });
  },
};
