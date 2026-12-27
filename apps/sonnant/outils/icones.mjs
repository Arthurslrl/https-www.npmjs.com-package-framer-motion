// Dessine l'icône de Sonnant et ses déclinaisons (web, Android, iOS). À relancer seulement si le dessin change.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const ENCRE = '#16215b';
const PAPIER = '#f3e3a6';

const police = readFileSync('src/polices/besley-600.woff2').toString('base64');
const couronne = (rayon, amplitude, n) => {
  let d = '';
  for (let i = 0; i <= n * 24; i++) {
    const a = (i / (n * 24)) * Math.PI * 2;
    const r = rayon + amplitude * Math.sin(n * a);
    d += `${i ? 'L' : 'M'}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
};
const tours = (d, n, copies) => Array.from({ length: copies }, (_, k) => `<path d="${d}" transform="rotate(${((k * 360) / n / copies).toFixed(3)})"/>`).join('');

/** La lettre est vectorisée : le SVG public ne dépend d'aucune police installée. */
function lettre() {
  const script = `
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
f=TTFont('src/polices/pdf-titre.ttf'); g=f.getGlyphSet(); n=f.getBestCmap()[ord('S')]
p=SVGPathPen(g); g[n].draw(p); b=BoundsPen(g); g[n].draw(b); print(p.getCommands()); print(*b.bounds)`;
  const [d, bornes] = execFileSync(process.env.PYTHON ?? 'python3', ['-c', script], { encoding: 'utf8' }).trim().split('\n');
  return { d, bornes: bornes.split(' ').map(Number) };
}
const s = lettre();
const [x0, y0, x1, y1] = s.bornes;
const S = (hauteur, couleur) => {
  const e = hauteur / (y1 - y0);
  return `<path fill="${couleur}" stroke="none" transform="scale(${e} ${-e}) translate(${-(x0 + x1) / 2} ${-(y0 + y1) / 2})" d="${s.d}"/>`;
};
/** Une pièce au bord guilloché, frappée d'un S. */
const piece = (encre, papier) => `<g fill="none" stroke="${papier}" stroke-width="1.5" stroke-linejoin="round">${tours(couronne(36.5, 6.5, 12), 12, 3)}<circle r="27.5" fill="${papier}" stroke="none"/>${S(33, encre)}</g>`;
const svg = (fond, dessin, echelle = 1, taille = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100"${taille}>${fond}<g transform="scale(${echelle})">${dessin}</g></svg>`;
const plein = `<rect x="-50" y="-50" width="100" height="100" fill="${ENCRE}"/>`;
const arrondi = `<rect x="-50" y="-50" width="100" height="100" rx="22" fill="${ENCRE}"/>`;

const navigateur = await chromium.launch();
const page = await navigateur.newPage({ deviceScaleFactor: 1 });
async function image(source, chemin, largeur, hauteur = largeur, fond = 'transparent') {
  await page.setViewportSize({ width: largeur, height: hauteur });
  await page.setContent(`<style>*{margin:0}body{width:${largeur}px;height:${hauteur}px;background:${fond};display:grid;place-items:center;overflow:hidden}svg{display:block}</style>${source}`);
  await page.screenshot({ path: chemin, omitBackground: fond === 'transparent' });
}
const dim = (n) => ` width="${n}" height="${n}"`;

writeFileSync('public/icones/icone.svg', svg(arrondi, piece(ENCRE, PAPIER), 1.02));
await image(svg(plein, piece(ENCRE, PAPIER), 0.94, dim(180)), 'public/icones/icone-180.png', 180);
for (const n of [192, 512]) await image(svg(arrondi, piece(ENCRE, PAPIER), 1.02, dim(n)), `public/icones/icone-${n}.png`, n);
await image(svg(plein, piece(ENCRE, PAPIER), 0.82, dim(512)), 'public/icones/icone-masquable-512.png', 512);

// Vignette de partage du site.
await image(
  `<style>@font-face{font-family:B;src:url(data:font/woff2;base64,${police})}p{font:600 76px/1.08 B;letter-spacing:-.03em;color:#fff;width:600px}div{display:flex;align-items:center;gap:64px}</style><div><p>Votre client paie en retard. Il vous doit plus.</p>${svg('', piece(ENCRE, PAPIER), 1.1, dim(360))}</div>`,
  'public/icones/partage.png',
  1200,
  630,
  ENCRE,
);

if (existsSync('android')) {
  const res = 'android/app/src/main/res';
  for (const [nom, base] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
    const d = join(res, `mipmap-${nom}`);
    mkdirSync(d, { recursive: true });
    await image(svg(arrondi, piece(ENCRE, PAPIER), 1.02, dim(base)), join(d, 'ic_launcher.png'), base);
    await image(svg(`<circle r="50" fill="${ENCRE}"/>`, piece(ENCRE, PAPIER), 0.94, dim(base)), join(d, 'ic_launcher_round.png'), base);
    const avant = Math.round(base * 2.25);
    await image(svg('', piece(ENCRE, PAPIER), 0.62, dim(avant)), join(d, 'ic_launcher_foreground.png'), avant);
    const silhouette = (n, k) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100"${dim(n)}><mask id="m"><rect x="-50" y="-50" width="100" height="100" fill="#fff"/>${S(56 * k, '#000')}</mask><circle r="${44 * k}" fill="#fff" mask="url(#m)"/></svg>`;
    await image(silhouette(avant, 0.6), join(d, 'ic_launcher_monochrome.png'), avant);
    // La silhouette monochrome sert aux notifications : Android n'en garde que la transparence.
    const dn = join(res, `drawable-${nom}`);
    mkdirSync(dn, { recursive: true });
    const petit = base / 2;
    await image(silhouette(petit, 1), join(dn, 'ic_stat_sonnant.png'), petit);
  }
  for (const [nom, l, h] of [['drawable', 480, 320], ['drawable-port-mdpi', 320, 480], ['drawable-port-hdpi', 480, 800], ['drawable-port-xhdpi', 720, 1280], ['drawable-port-xxhdpi', 960, 1600], ['drawable-port-xxxhdpi', 1280, 1920], ['drawable-land-mdpi', 480, 320], ['drawable-land-hdpi', 800, 480], ['drawable-land-xhdpi', 1280, 720], ['drawable-land-xxhdpi', 1600, 960], ['drawable-land-xxxhdpi', 1920, 1280]]) {
    mkdirSync(join(res, nom), { recursive: true });
    await image(svg('', piece(ENCRE, PAPIER), 1, dim(Math.round(Math.min(l, h) * 0.42))), join(res, nom, 'splash.png'), l, h, ENCRE);
  }
}
if (existsSync('ios')) {
  const jeu = 'ios/App/App/Assets.xcassets';
  await image(svg(plein, piece(ENCRE, PAPIER), 0.94, dim(1024)), `${jeu}/AppIcon.appiconset/AppIcon-512@2x.png`, 1024, 1024, ENCRE);
  for (const f of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) await image(svg('', piece(ENCRE, PAPIER), 1, dim(620)), `${jeu}/Splash.imageset/${f}`, 2732, 2732, ENCRE);
}
await navigateur.close();
