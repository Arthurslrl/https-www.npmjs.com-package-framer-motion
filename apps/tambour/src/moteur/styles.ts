import { ajuster, contraste, lisible, luminance, melanger, vive, voile } from './couleurs';
import { GENRES, bulle } from './genres';
import {
  avance, battement, borne, ecrire, entreeSortie, logo, poser, rectangle, signature, sortie, titre, zigzag, type Contexte, type Palette, type Style, type Zone,
} from './scene';
import { hasard } from './temps';
import { composer, fonte } from './texte';
import type { Marque, StyleId } from './types';

/** Zone que ni la légende ni les boutons de TikTok, Reels ou Shorts ne recouvrent. */
function zoneSure(c: Contexte): Zone {
  return c.scenario.format === 'carrousel'
    ? { x: 84, y: 150, l: 912, h: 990 }
    : { x: 84, y: 270, l: 850, h: 1150 };
}

const palette = (m: Marque, fond: string, accent: string): Palette => {
  const texte = lisible(fond, [m.encre, '#FFFFFF', m.fond], 5);
  const net = contraste(accent, fond) >= 1.7 ? accent : ajuster(accent, fond, 2);
  return { fond, texte, accent: net, surAccent: lisible(net, [m.encre, '#FFFFFF'], 4.5), doux: melanger(fond, texte, 0.1) };
};

const estCarrousel = (c: Contexte) => c.scenario.format === 'carrousel';

export const STYLES: Record<StyleId, Style> = {
  affiche: {
    nom: 'Affiche',
    resume: 'Grandes capitales, aplats de couleur, coupes franches',
    titre: { police: 'TbAffiche', max: 268, interligne: 1.12, etendue: 1, majuscules: true },
    corps: { police: 'TbDirect', taille: 56, interligne: 1.3 },
    alignement: 'gauche',
    apparition: 'claque',
    emphase: 'bloc',
    transition: 'cercle',
    rayon: 10,
    zone: zoneSure,
    palette: (s, i) => {
      const { fond, accent, encre } = s.marque;
      const tour = [[fond, accent], [encre, accent], [accent, fond], [fond, accent]] as const;
      const [f, a] = tour[i % tour.length]!;
      return palette(s.marque, f, a);
    },
    decor(c) {
      const { ctx, l, h, p } = c;
      ctx.fillStyle = p.fond;
      ctx.fillRect(0, 0, l, h);
      const coup = battement(c);
      const r = l * 0.5;
      const cx = l * 0.93;
      const cy = h * 0.8;
      ctx.fillStyle = p.doux;
      ctx.beginPath();
      ctx.arc(cx, cy, r * (1 + 0.035 * coup), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = melanger(p.fond, p.texte, 0.2);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, r * (0.8 + 0.06 * coup), 0, Math.PI * 2);
      ctx.stroke();
      const bande = estCarrousel(c) ? 118 : 150;
      ctx.fillStyle = p.texte;
      ctx.fillRect(0, h - bande, l, bande);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, h - bande, l, bande);
      ctx.clip();
      zigzag(ctx, 0, h - bande + 30, l, bande - 60, 58, c.fixe ? 0 : c.T * 60);
      ctx.strokeStyle = contraste(p.accent, p.texte) > 1.5 ? p.accent : p.fond;
      ctx.lineWidth = 12;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
      signature(c, 84, estCarrousel(c) ? 62 : 176);
    },
  },

  direct: {
    nom: 'Direct',
    resume: 'Étiquettes blanches, comme tapé dans TikTok',
    titre: { police: 'TbDirect', max: 118, interligne: 1.42, etendue: 0.55 },
    corps: { police: 'TbDirect', taille: 52, interligne: 1.42 },
    alignement: 'centre',
    apparition: 'etiquette',
    emphase: 'couleur',
    transition: 'coupe',
    rayon: 28,
    zone: (c) => {
      const z = zoneSure(c);
      return { ...z, x: 120, l: c.l - 240 };
    },
    palette: (s) => palette(s.marque, melanger(s.marque.encre, s.marque.fond, 0.32), s.marque.accent),
    decor(c) {
      const { ctx, l, h, scenario } = c;
      const { fond, accent, encre } = scenario.marque;
      const nuit = luminance(encre) > 0.2 ? melanger(encre, '#000000', 0.6) : encre;
      ctx.fillStyle = melanger(nuit, fond, 0.18);
      ctx.fillRect(0, 0, l, h);
      const g = hasard(scenario.marque.nom);
      const temps = c.fixe ? c.i * 2.1 : c.T;
      const taches = [fond, accent, melanger(fond, accent, 0.5), fond];
      taches.forEach((couleur, k) => {
        const a = g() * 6.28 + temps * (0.16 + g() * 0.2) * (k % 2 ? -1 : 1);
        const x = l * (0.5 + 0.42 * Math.cos(a + k * 1.7));
        const y = h * (0.5 + 0.38 * Math.sin(a * 0.8 + k * 2.3));
        const r = l * (0.62 + g() * 0.3);
        const d = ctx.createRadialGradient(x, y, 0, x, y, r);
        d.addColorStop(0, voile(couleur, 0.82));
        d.addColorStop(0.55, voile(couleur, 0.3));
        d.addColorStop(1, voile(couleur, 0));
        ctx.fillStyle = d;
        ctx.fillRect(0, 0, l, h);
      });
      signature(c, 84, estCarrousel(c) ? 62 : 176, '#FFFFFF');
    },
  },

  bulles: {
    nom: 'Bulles',
    resume: 'Une conversation, message après message',
    titre: { police: 'TbDirect', max: 128, interligne: 1.14, etendue: 0.6 },
    corps: { police: 'TbDirect', taille: 50, interligne: 1.34 },
    alignement: 'gauche',
    apparition: 'glisse',
    emphase: 'couleur',
    transition: 'pousse',
    rayon: 40,
    zone: (c) => {
      const z = zoneSure(c);
      return estCarrousel(c) ? { ...z, y: 270, h: 920 } : { ...z, y: 400, h: 1010 };
    },
    palette: (s) => palette(s.marque, melanger(s.marque.fond, '#FFFFFF', 0.84), s.marque.accent),
    decor(c) {
      const { ctx, l, h, p, scenario } = c;
      ctx.fillStyle = p.fond;
      ctx.fillRect(0, 0, l, h);
      const haut = estCarrousel(c) ? 212 : 330;
      ctx.fillStyle = melanger(p.fond, '#FFFFFF', 0.72);
      ctx.fillRect(0, 0, l, haut);
      ctx.fillStyle = melanger(p.fond, p.texte, 0.12);
      ctx.fillRect(0, haut - 3, l, 3);
      const cote = 96;
      logo(c, 84, haut - cote - 38, cote);
      ctx.fillStyle = p.texte;
      ctx.textBaseline = 'alphabetic';
      ctx.font = fonte('TbDirect', 46);
      ctx.fillText(scenario.marque.nom, 84 + cote + 30, haut - 98);
      ctx.fillStyle = melanger(p.texte, p.fond, 0.36);
      ctx.font = fonte('TbTexte', 34);
      ctx.fillText(scenario.marque.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), 84 + cote + 30, haut - 50);
    },
    propre: {
      accroche: (c, d) => {
        const lignes = [...(d.sur ? [d.sur] : []), d.texte];
        let py = c.zone.y + c.zone.h * 0.1;
        lignes.forEach((t, i) => {
          py += bulle(c, t, 'eux', py, 0.02 + i * 0.7, i === lignes.length - 1 ? 112 : 64, i < lignes.length - 1) + 26;
        });
      },
      point: (c, d) => {
        const h = bulle(c, d.texte, 'nous', c.zone.y + c.zone.h * 0.08, 0.02, 92, Boolean(d.detail));
        if (d.detail) bulle(c, d.detail, 'nous', c.zone.y + c.zone.h * 0.08 + h + 26, Math.min(1.1, c.d * 0.34), 62);
      },
      bascule: (c, d) => {
        const h = bulle(c, d.avant, 'eux', c.zone.y + c.zone.h * 0.08, 0.02, 82);
        bulle(c, d.apres, 'nous', c.zone.y + c.zone.h * 0.08 + h + 34, Math.max(0.9, c.d * 0.36), 92);
      },
      avis: (c, d) => {
        const h = bulle(c, d.texte, 'eux', c.zone.y + c.zone.h * 0.08, 0.02, 86);
        const b = composer(c.ctx, d.auteur + (d.note ? `, ${d.note}/5` : ''), { police: 'TbTexte', max: 42, largeur: c.zone.l, hauteur: 100, langue: c.scenario.langue });
        ecrire(c, b, c.zone.x + 12, c.zone.y + c.zone.h * 0.08 + h + 30, { apparition: 'glisse', debut: 1 });
      },
    },
  },

  console: {
    nom: 'Console',
    resume: 'Terminal sombre, texte qui se tape',
    titre: { police: 'TbConsole', max: 106, interligne: 1.28, etendue: 0.6 },
    corps: { police: 'TbConsole', taille: 44, interligne: 1.46 },
    alignement: 'gauche',
    apparition: 'frappe',
    emphase: 'couleur',
    transition: 'coupe',
    rayon: 12,
    zone: (c) => {
      const z = zoneSure(c);
      return estCarrousel(c) ? { ...z, x: 120, l: 840, y: 230, h: 830 } : { ...z, x: 118, l: 800, y: 380, h: 980 };
    },
    palette: (s) => {
      const nuit = melanger(luminance(s.marque.encre) > 0.15 ? '#14131A' : s.marque.encre, '#000000', 0.2);
      const p = palette(s.marque, melanger(nuit, '#FFFFFF', 0.05), s.marque.accent);
      const vif = vive(p.fond, [s.marque.accent, s.marque.fond], 5);
      return { ...p, texte: '#F4F4F8', accent: vif, surAccent: lisible(vif, [nuit, '#FFFFFF'], 4.5) };
    },
    decor(c) {
      const { ctx, l, h, p, scenario } = c;
      ctx.fillStyle = melanger(p.fond, '#000000', 0.42);
      ctx.fillRect(0, 0, l, h);
      const x = 52;
      const y = estCarrousel(c) ? 72 : 210;
      const bas = estCarrousel(c) ? h - 130 : h - 440;
      ctx.fillStyle = p.fond;
      rectangle(ctx, x, y, l - x * 2, bas - y, 28);
      ctx.fill();
      ctx.strokeStyle = melanger(p.fond, '#FFFFFF', 0.14);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y + 104);
      ctx.lineTo(l - x, y + 104);
      ctx.stroke();
      logo(c, x + 34, y + 26, 52);
      ctx.fillStyle = melanger(p.texte, p.fond, 0.3);
      ctx.textBaseline = 'middle';
      ctx.font = fonte('TbConsole', 34);
      ctx.fillText(`~/${scenario.marque.nom.toLowerCase().replace(/\s+/g, '-')}`, x + 108, y + 54);
      const pas = (l - x * 2 - 68) / c.n;
      for (let k = 0; k < c.n; k++) {
        ctx.fillStyle = k <= c.i ? p.accent : melanger(p.fond, '#FFFFFF', 0.16);
        const plein = k === c.i ? borne(c.t / c.d) : 1;
        ctx.globalAlpha = k === c.i ? 0.35 : 1;
        ctx.fillRect(x + 34 + k * pas, bas - 40, pas - 12, 8);
        ctx.globalAlpha = 1;
        if (k === c.i) ctx.fillRect(x + 34 + k * pas, bas - 40, (pas - 12) * plein, 8);
      }
    },
    propre: {
      bascule: (c, d) => {
        const { ctx, zone, p } = c;
        const max = 66;
        const o = { police: 'TbConsole', max, min: 34, largeur: zone.l - 74, interligne: 1.3, langue: c.scenario.langue } as const;
        const a = composer(ctx, d.avant, { ...o, hauteur: zone.h * 0.4 });
        const b = composer(ctx, d.apres, { ...o, hauteur: zone.h * 0.4 });
        const y = poser(c, a.hauteur + b.hauteur + 190);
        const etape = Math.max(0.9, c.d * 0.4);
        const ligne = (bloc: typeof a, py: number, signe: string, couleur: string, debut: number) => {
          const part = sortie(avance(c, debut, 0.2));
          if (part <= 0) return;
          ctx.save();
          ctx.globalAlpha = part;
          ctx.fillStyle = voile(couleur, 0.17);
          ctx.fillRect(56, py - 42, c.l - 112, bloc.hauteur + 84);
          ctx.fillStyle = couleur;
          ctx.fillRect(56, py - 42, 10, bloc.hauteur + 84);
          ctx.font = fonte('TbConsole', bloc.taille);
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(signe, zone.x, py + bloc.capitale);
          ctx.restore();
          ecrire(c, bloc, zone.x + 74, py, { debut: debut + 0.1, couleur: p.texte, forte: couleur });
        };
        ligne(a, y + 42, '-', '#FF7A85', 0.05);
        ligne(b, y + a.hauteur + 148, '+', '#5EE6A0', etape);
      },
    },
  },

  revue: {
    nom: 'Revue',
    resume: 'Sérif, filets fins, rythme posé',
    titre: { police: 'TbRevue', max: 178, interligne: 1.1, etendue: 0.85 },
    corps: { police: 'TbTexte', taille: 48, interligne: 1.42 },
    alignement: 'gauche',
    apparition: 'masque',
    emphase: 'marqueur',
    transition: 'volet',
    rayon: 4,
    zone: zoneSure,
    palette: (s, i) => {
      const clair = melanger(s.marque.fond, '#FFFFFF', luminance(s.marque.fond) > 0.7 ? 0.35 : 0.8);
      return i % 4 === 2 ? palette(s.marque, s.marque.encre, s.marque.accent) : palette(s.marque, clair, s.marque.accent);
    },
    decor(c) {
      const { ctx, l, h, p } = c;
      ctx.fillStyle = p.fond;
      ctx.fillRect(0, 0, l, h);
      const derive = c.fixe ? 0 : c.t * 7;
      ctx.fillStyle = melanger(p.fond, p.accent, 0.3);
      ctx.beginPath();
      const cote = c.i % 2;
      ctx.arc(cote ? l * 0.02 - derive : l * 1.02 + derive, h * (estCarrousel(c) ? 0.92 : 0.86), l * 0.36, 0, Math.PI * 2);
      ctx.fill();
      const y = estCarrousel(c) ? 70 : 186;
      ctx.fillStyle = p.texte;
      ctx.fillRect(84, y, l - 168, 5);
      ctx.fillRect(84, y + 74, l - 168, 2);
      ctx.textBaseline = 'middle';
      ctx.font = fonte('TbRevue', 38);
      ctx.fillText(c.scenario.marque.nom, 84, y + 41);
      ctx.font = fonte('TbTexte', 30);
      ctx.textAlign = 'right';
      ctx.fillText(c.scenario.marque.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), l - 84, y + 41);
      ctx.textAlign = 'left';
    },
  },

  blocs: {
    nom: 'Blocs',
    resume: 'Géométrie qui tourne sur chaque temps',
    titre: { police: 'TbBlocs', max: 142, interligne: 1.07, etendue: 0.8 },
    corps: { police: 'TbTexte', taille: 48, interligne: 1.36 },
    alignement: 'gauche',
    apparition: 'claque',
    emphase: 'couleur',
    transition: 'coupe',
    rayon: 0,
    zone: (c) => (estCarrousel(c) ? { x: 84, y: 330, l: 912, h: 690 } : { x: 84, y: 350, l: 880, h: 950 }),
    palette: (s, i) => {
      const { fond, encre, accent } = s.marque;
      const tour = [fond, '#FFFFFF', encre] as const;
      const f = tour[i % 3]!;
      return palette(s.marque, f, contraste(accent, f) >= 1.9 ? accent : contraste(fond, f) >= 1.9 ? fond : encre);
    },
    decor(c) {
      const { ctx, l, h, p, scenario } = c;
      const { fond, encre, accent } = scenario.marque;
      ctx.fillStyle = p.fond;
      ctx.fillRect(0, 0, l, h);
      const cote = l / 4;
      const rangs = estCarrousel(c) ? [0, 4] : [0, 5, 6];
      const couleurs = [fond, accent, encre, melanger(fond, '#FFFFFF', 0.72), '#FFFFFF'];
      const temps = c.fixe ? c.i * 3 : c.T / c.temps;
      const rang = Math.floor(temps);
      const fraction = entreeSortie(Math.min(1, (temps - rang) * 2.6));
      for (const ligne of rangs) {
        for (let col = 0; col < 4; col++) {
          const g = hasard(`${scenario.marque.nom}${ligne}${col}`);
          const bas = Math.floor(g() * couleurs.length);
          const a = couleurs[bas]!;
          const b = couleurs[(bas + 1 + Math.floor(g() * 3)) % couleurs.length]!;
          const forme = Math.floor(g() * 5);
          const cadence = 2 + Math.floor(g() * 3);
          const phase = Math.floor(g() * cadence);
          const tours = Math.floor((rang + phase) / cadence);
          const tourne = (rang + phase) % cadence === 0 && !c.fixe ? tours - 1 + fraction : tours;
          const x = col * cote;
          const y = ligne < 2 ? ligne * cote : h - (rangs[rangs.length - 1]! - ligne + 1) * cote;
          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y, cote + 1, cote + 1);
          ctx.clip();
          ctx.fillStyle = a;
          ctx.fillRect(x, y, cote + 1, cote + 1);
          ctx.translate(x + cote / 2, y + cote / 2);
          ctx.rotate((tourne * Math.PI) / 2);
          ctx.fillStyle = b;
          ctx.beginPath();
          const r = cote / 2;
          if (forme === 0) {
            ctx.moveTo(-r, -r);
            ctx.arc(-r, -r, cote, 0, Math.PI / 2);
          } else if (forme === 1) ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
          else if (forme === 2) {
            ctx.arc(-r, 0, r, -Math.PI / 2, Math.PI / 2);
            ctx.closePath();
            ctx.moveTo(0, -r);
            ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
          } else if (forme === 3) {
            ctx.moveTo(-r, r);
            ctx.lineTo(r, r);
            ctx.lineTo(-r, -r);
          } else {
            for (let k = 0; k < 3; k++) ctx.rect(-r, -r + (k * cote) / 3, cote, cote / 6);
          }
          ctx.fill();
          ctx.restore();
        }
      }
    },
  },
};

export function dessinerGenre(c: Contexte, d: import('./types').Diapo) {
  const propre = c.style.propre?.[d.genre] as ((c: Contexte, d: unknown) => void) | undefined;
  if (propre) return propre(c, d);
  (GENRES[d.genre] as (c: Contexte, d: unknown) => void)(c, d);
}

export { titre };
