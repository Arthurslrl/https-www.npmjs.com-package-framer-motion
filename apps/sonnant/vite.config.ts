import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const vide = new URL('./src/pdf/vide.ts', import.meta.url).pathname;

/** Publie la table des taux à part et écrit le service worker avec la liste exacte des fichiers. */
function siteComplet(): Plugin {
  return {
    name: 'sonnant-site',
    apply: 'build',
    // Les deux polices du premier écran partent avec la page : pas de saut de texte à l'ouverture.
    transformIndexHtml(_, { bundle }) {
      const polices = Object.keys(bundle ?? {})
        .filter((f) => /(besley-600|hanken-400).*woff2$/.test(f))
        .map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: '', href: `/${f}` }, injectTo: 'head' as const }));
      const site = (process.env.VITE_SITE ?? '').replace(/\/$/, '');
      if (!site) return polices;
      const og = { 'og:type': 'website', 'og:locale': 'fr_FR', 'og:url': site, 'og:title': 'Sonnant : votre client paie en retard, il vous doit plus', 'og:description': 'Calculez au centime ce que la loi vous donne, puis relancez avec le bon message.', 'og:image': `${site}/icones/partage.png` };
      return [
        ...polices,
        { tag: 'link', attrs: { rel: 'canonical', href: site }, injectTo: 'head' as const },
        ...Object.entries(og).map(([property, content]) => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' as const })),
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' }, injectTo: 'head' as const },
      ];
    },
    generateBundle(_, lot) {
      const taux = readFileSync('src/domaine/taux.json', 'utf8');
      this.emitFile({ type: 'asset', fileName: 'taux.json', source: taux });
      const publics = readdirSync('public', { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => join(f.parentPath, f.name).replace(/^public/, ''));
      const fichiers = ['/', ...Object.keys(lot).filter((f) => f !== 'index.html').map((f) => `/${f}`), ...publics.filter((f) => !/_headers|_redirects/.test(f))].sort();
      const version = createHash('sha256').update(taux + JSON.stringify(Object.values(lot).map((f) => ('code' in f ? f.code : String(f.source))))).digest('hex').slice(0, 12);
      const source = readFileSync('src/sw.js', 'utf8').replace('__VERSION__', version).replace("['__FICHIERS__']", JSON.stringify(fichiers));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

/** Page unique hébergée sur claude.ai : ni icônes ni manifeste à côté, et une description pour la recherche. */
function pageUnique(): Plugin {
  const description =
    'Sonnant, une app mobile en français pour les indépendants et les artisans dont les clients paient en retard. On saisit une facture, l’app calcule au centime les pénalités de retard et l’indemnité de 40 €, puis prépare la relance, la mise en demeure et le dossier en PDF. Chaque facture ressemble à un billet de banque, avec une rosace gravée et un papier qui change de couleur à chaque étape. Autres noms : relance d’impayés, calcul de pénalités de retard, recouvrement de factures.';
  return {
    name: 'sonnant-apercu',
    transformIndexHtml: { order: 'post', handler: (html) => html.replace(/\s*<link rel="(icon|apple-touch-icon|manifest)"[^>]*>/g, '').replace('</title>', `</title>\n    <meta name="claude:search" content="${description}" />`) },
  };
}

export default defineConfig(({ mode }) => {
  const apercu = mode === 'apercu';
  return {
    plugins: [react(), ...(apercu ? [pageUnique(), viteSingleFile({ removeViteModuleLoader: true })] : [siteComplet()])],
    // jsPDF propose le rendu de pages HTML et de SVG. On ne s'en sert pas : inutile d'embarquer ces bibliothèques.
    resolve: { alias: { html2canvas: vide, canvg: vide, dompurify: vide } },
    build: { target: 'es2023', outDir: apercu ? 'dist-apercu' : 'dist', assetsInlineLimit: apercu ? 100_000_000 : 0, copyPublicDir: !apercu, chunkSizeWarningLimit: 700 },
  };
});
