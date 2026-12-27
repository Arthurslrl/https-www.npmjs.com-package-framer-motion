import { contraste, voile } from './couleurs';
import { borne, entreeSortie, rectangle, sortie, type Contexte } from './scene';
import { STYLES, dessinerGenre } from './styles';
import { chronologie, type Chronologie } from './temps';
import { fonte } from './texte';
import { DIMENSIONS, type Images, type Scenario, type Toile } from './types';

export * from './types';
export { STYLES } from './styles';
export { chronologie, textesDe, BPM } from './temps';
export { synthetiser, versWav, coup, SONS, FREQUENCE, type Bande } from './son';
export { oublierMesures, sansBalises, typographier } from './texte';
export { contraste, lisible, melanger, luminance } from './couleurs';

export const POLICES = ['TbAffiche', 'TbBlocs', 'TbDirect', 'TbTexte', 'TbConsole', 'TbRevue'] as const;

const AUCUNE: Images = new Map();

function contexte(ctx: Toile, s: Scenario, i: number, t: number, T: number, chrono: Chronologie, images: Images, fixe: boolean): Contexte {
  const { l, h } = DIMENSIONS[s.format];
  const style = STYLES[s.style];
  const c = {
    ctx, l, h, t, T, i, fixe, images, style,
    d: chrono.scenes[i]!.duree,
    temps: chrono.temps,
    n: s.diapos.length,
    scenario: s,
    p: style.palette(s, i),
  } as Contexte;
  c.zone = style.zone(c);
  return c;
}

function scene(c: Contexte) {
  c.ctx.save();
  c.style.decor(c);
  c.ctx.restore();
  c.ctx.save();
  dessinerGenre(c, c.scenario.diapos[c.i]!);
  c.ctx.restore();
}

function filigrane(c: Contexte) {
  if (!c.scenario.filigrane) return;
  const { ctx, l, h } = c;
  ctx.save();
  ctx.font = fonte('TbDirect', 28);
  ctx.textBaseline = 'middle';
  const texte = c.scenario.langue === 'fr' ? 'fait avec Tambour' : 'made with Tambour';
  const largeur = ctx.measureText(texte).width + 44;
  const carrousel = c.scenario.format === 'carrousel';
  const x = carrousel ? 84 : l - largeur - 40;
  const y = carrousel ? h - (c.scenario.style === 'affiche' ? 168 : 58) : h - 214;
  ctx.fillStyle = 'rgba(255,255,255,.94)';
  rectangle(ctx, x, y - 28, largeur, 56, 28);
  ctx.fill();
  ctx.fillStyle = '#14131A';
  ctx.fillText(texte, x + 22, y + 1);
  ctx.restore();
}

/** Dessine l'instant `T` (en secondes) de la vidéo. */
export function dessinerInstant(ctx: Toile, s: Scenario, T: number, images: Images = AUCUNE, chrono = chronologie(s)): void {
  if (!s.diapos.length) return;
  const temps = Math.min(Math.max(0, T), chrono.duree - 0.001);
  let i = chrono.scenes.findIndex((x) => temps < x.debut + x.duree);
  if (i < 0) i = chrono.scenes.length - 1;
  const local = temps - chrono.scenes[i]!.debut;
  const c = contexte(ctx, s, i, local, temps, chrono, images, false);
  const { transition } = c.style;
  const passage = transition === 'volet' ? 0.55 : transition === 'pousse' ? 0.42 : 0.3;

  if (i > 0 && transition !== 'coupe' && local < passage) {
    const avant = contexte(ctx, s, i - 1, chrono.scenes[i - 1]!.duree, temps, chrono, images, false);
    const part = borne(local / passage);
    if (transition === 'pousse') {
      const e = sortie(part);
      c.ctx.save();
      c.ctx.translate(0, -e * c.h * 0.5);
      scene(avant);
      c.ctx.restore();
      c.ctx.save();
      c.ctx.globalAlpha = e;
      scene(c);
      c.ctx.restore();
    } else {
      scene(avant);
      c.ctx.save();
      c.ctx.beginPath();
      if (transition === 'cercle') c.ctx.arc(c.l * 0.93, c.h * 0.8, entreeSortie(part) * Math.hypot(c.l, c.h), 0, Math.PI * 2);
      else c.ctx.rect(c.l * (1 - entreeSortie(part)), 0, c.l, c.h);
      c.ctx.clip();
      scene(c);
      c.ctx.restore();
    }
  } else if (i > 0 && c.scenario.style === 'direct' && local < 0.22) {
    const e = 1 + 0.05 * (1 - sortie(local / 0.22));
    c.ctx.save();
    c.ctx.translate(c.l / 2, c.h / 2);
    c.ctx.scale(e, e);
    c.ctx.translate(-c.l / 2, -c.h / 2);
    scene(c);
    c.ctx.restore();
  } else scene(c);
  filigrane(c);
}

/** Dessine une diapo terminée, pour les formats fixes et les vignettes. */
export function dessinerDiapo(ctx: Toile, s: Scenario, i: number, images: Images = AUCUNE): void {
  if (!s.diapos[i]) return;
  const chrono = chronologie(s);
  const c = contexte(ctx, s, i, chrono.scenes[i]!.duree, 0, chrono, images, true);
  scene(c);
  if (s.format !== 'video' && s.diapos.length > 1) reperes(c);
  filigrane(c);
}

/** Flèche sur la première diapo, points de progression sur toutes. */
function reperes(c: Contexte) {
  const { ctx, l, h, n, i } = c;
  const carrousel = c.scenario.format === 'carrousel';
  if (!carrousel) return;
  const surBande = c.scenario.style === 'affiche';
  const fondBas = surBande ? c.p.texte : c.scenario.style === 'console' ? '#0B0B0F' : c.p.fond;
  if (c.scenario.style === 'blocs') return;
  const encre = contraste(fondBas, '#FFFFFF') > 4 ? '#FFFFFF' : '#14131A';
  ctx.save();
  if (!surBande) {
    const y = h - 66;
    const total = n * 26 - 10;
    for (let k = 0; k < n; k++) {
      ctx.fillStyle = k === i ? encre : voile(encre, 0.28);
      rectangle(ctx, l / 2 - total / 2 + k * 26, y, 16, 16, 8);
      ctx.fill();
    }
  }
  if (i < n - 1) {
    const x = l - 116;
    const y = surBande ? h - 192 : h - 58;
    ctx.strokeStyle = surBande ? c.p.texte : encre;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 38, y);
    ctx.lineTo(x + 32, y);
    ctx.moveTo(x + 8, y - 24);
    ctx.lineTo(x + 32, y);
    ctx.lineTo(x + 8, y + 24);
    ctx.stroke();
  }
  ctx.restore();
}
