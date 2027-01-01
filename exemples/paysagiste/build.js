// Construit deux versions du même site :
//   site/    un fichier HTML par page, à déposer tel quel chez un hébergeur
//   apercu/  une seule page qui change de vue par #ancre, pour l'aperçu en ligne
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { pages, entete, pied, entreprise } = require('./src/pages');

const racine = __dirname;
const photos = path.join(racine, 'src/photos');
const module_ = (p) => path.join(racine, 'node_modules', p);
const LARGEURS = [480, 800, 1200, 1536];

const icones = {};
const icone = (nom, graisse = 'regular') => {
  const cle = `${nom}-${graisse}`;
  icones[cle] ??= fs.readFileSync(module_(`@phosphor-icons/core/assets/${graisse}/${nom}${graisse === 'regular' ? '' : '-' + graisse}.svg`), 'utf8')
    .replace('<svg ', '<svg class="icone" aria-hidden="true" focusable="false" width="20" height="20" ');
  return icones[cle];
};

// Espaces insécables avant la ponctuation double, seulement dans le texte visible.
const typo = (html) => html.replace(/>([^<]+)</g, (_, t) => '>' + t.replace(/ ([:;?!»%€])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (\d{3})\b/g, '$1\u202f$2').replace(/(\d) (m²|km|h|€)/g, '$1\u00a0$2') + '<');

const tailles = {};
async function preparerPhotos(sortie) {
  fs.mkdirSync(sortie, { recursive: true });
  for (const f of fs.readdirSync(photos)) {
    const nom = path.parse(f).name;
    const { width, height } = await sharp(path.join(photos, f)).metadata();
    const l = LARGEURS.filter((x) => x < width).concat(width > 1200 || width < 1200 ? [width] : []).filter((x, i, a) => a.indexOf(x) === i);
    tailles[nom] = { width, height, l };
    for (const w of l) await sharp(path.join(photos, f)).resize(w).webp({ quality: 78 }).toFile(path.join(sortie, `${nom}-${w}.webp`));
  }
}

const photo = (nom, { alt, sizes, prioritaire }) => {
  const t = tailles[nom];
  const moyenne = t.l.find((x) => x >= 800) || t.l.at(-1);
  return `<img src="img/${nom}-${moyenne}.webp" srcset="${t.l.map((w) => `img/${nom}-${w}.webp ${w}w`).join(', ')}" sizes="${sizes}" width="${t.width}" height="${t.height}" alt="${alt}"${prioritaire ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
};

const tete = (p, extra = '') => `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>${p.titre}</title>${extra}
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${p.description}">
<meta name="theme-color" content="#1d4631">
<meta name="format-detection" content="telephone=no">${entreprise.exemple ? '\n<meta name="robots" content="noindex">' : ''}
<meta property="og:title" content="${p.titre}">
<meta property="og:description" content="${p.description}">
<meta property="og:type" content="website">
<meta property="og:locale" content="fr_FR">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/familjen.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/hanken.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="styles.css">
</head>`;

const fiche = JSON.stringify({
  '@context': 'https://schema.org', '@type': 'LandscapingBusiness', name: entreprise.nom, telephone: entreprise.telephoneLien,
  email: entreprise.email, address: entreprise.adresse, areaServed: entreprise.communes, openingHours: 'Mo-Fr 08:00-18:00',
}).replace('LandscapingBusiness', 'HomeAndConstructionBusiness');

function communs(dossier) {
  fs.mkdirSync(path.join(dossier, 'fonts'), { recursive: true });
  fs.copyFileSync(module_('@fontsource-variable/familjen-grotesk/files/familjen-grotesk-latin-wght-normal.woff2'), path.join(dossier, 'fonts/familjen.woff2'));
  fs.copyFileSync(module_('@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2'), path.join(dossier, 'fonts/hanken.woff2'));
  for (const f of ['styles.css', 'site.js', 'favicon.svg']) fs.copyFileSync(path.join(racine, 'src', f), path.join(dossier, f));
}

(async () => {
  const site = path.join(racine, 'site');
  const apercu = path.join(racine, 'apercu');
  for (const d of [site, apercu]) fs.rmSync(d, { recursive: true, force: true });
  await preparerPhotos(path.join(site, 'img'));
  communs(site); communs(apercu);
  fs.cpSync(path.join(site, 'img'), path.join(apercu, 'img'), { recursive: true });

  // Version à héberger
  const fichier = (id) => (id === 'accueil' ? 'index.html' : `${id}.html`);
  for (const p of pages) {
    const h = { statique: true, icone, photo, lien: (id, ancre) => fichier(id) + (ancre ? `#${ancre}` : '') };
    const corps = typo(`<body data-page="${p.id}"${p.menu ? ` data-actif="${p.menu}"` : ''}>${entete(h)}\n<main id="contenu" tabindex="-1">${p.corps(h)}\n</main>${pied(h, { devis: p.id === 'devis' })}\n`);
    const marque = p.menu ? corps.replaceAll(`href="${fichier(p.menu)}"`, `href="${fichier(p.menu)}" aria-current="page"`) : corps;
    fs.writeFileSync(path.join(site, fichier(p.id)), `${tete(p)}\n${marque}<script type="application/ld+json">${fiche}</script>\n<script src="site.js" defer></script>\n</body>\n</html>\n`);
  }
  fs.writeFileSync(path.join(site, 'robots.txt'), entreprise.exemple ? 'User-agent: *\nDisallow: /\n' : 'User-agent: *\nAllow: /\n');

  // Version aperçu
  const h = { statique: false, icone, photo, lien: (id, ancre) => `#${ancre || id}` };
  const vues = pages.filter((p) => !p.statiqueSeulement);
  const corps = typo(`<body data-vues>${entete(h)}\n<main id="contenu" tabindex="-1">${vues.map((p) => `\n<div data-vue="${p.id}" id="${p.id}" data-titre="${p.titre}"${p.menu ? ` data-actif="${p.menu}"` : ''}${p.id === 'accueil' ? '' : ' hidden'}>${p.corps(h)}\n</div>`).join('')}\n</main>${pied(h, {})}\n`);
  const recherche = '\n<meta name="claude:search" content="Site d’exemple complet pour un paysagiste fictif nommé Hautebrande : accueil, prestations, réalisations, entreprise et demande de devis. On y navigue avec un menu, on compare un jardin avant et après, on filtre les chantiers et on remplit un formulaire de devis de démonstration. Style photo, vert de haie et rouge coquelicot. Autres noms : site vitrine, site artisan, maquette jardinier.">';
  const garde = fs.readFileSync(path.join(racine, 'src/garde-saisie.html'), 'utf8').trim();
  fs.writeFileSync(path.join(apercu, 'index.html'), `${tete(vues[0], recherche)}\n${corps}<script src="site.js"></script>\n${garde}\n</body>\n</html>\n`);
  console.log(`${pages.length} pages, ${fs.readdirSync(path.join(site, 'img')).length} images`);
})();
