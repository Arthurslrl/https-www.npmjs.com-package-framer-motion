/** Écrit la page d'accueil en HTML : lisible sans JavaScript, et par les moteurs de recherche. */
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';

(globalThis as { __APERCU__?: boolean }).__APERCU__ = false;
const { Site } = await import('../src/site/Site');
const page = 'dist/client/index.html';
const donnees = { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Tambour', applicationCategory: 'BusinessApplication', operatingSystem: 'Web', url: '__URL__/', description: 'Transforme ce que tu livres en vidéos vérifiées, les publie et compte les clients ramenés.', offers: [['Gratuit', '0'], ['Solo', '19'], ['Studio', '49']].map(([name, price]) => ({ '@type': 'Offer', name, price, priceCurrency: 'EUR' })) };
const html = readFileSync(page, 'utf8')
  .replace('<div id="racine"></div>', () => `<!--accueil--><div id="racine">${renderToString(<StrictMode><Site /></StrictMode>)}</div><!--/accueil-->`)
  .replace('</head>', () => `<script type="application/ld+json">${JSON.stringify(donnees).replace(/</g, '\\u003c')}</script>\n</head>`);
writeFileSync(page, html);
mkdirSync('dist/polices', { recursive: true });
cpSync('src/polices', 'dist/polices', { recursive: true });
console.log(`Accueil pré-rendu, ${Math.round(html.length / 1024)} ko`);
