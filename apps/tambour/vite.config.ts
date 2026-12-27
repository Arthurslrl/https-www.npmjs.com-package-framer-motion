import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** L'aperçu claude.ai n'a pas de racine web : chemins relatifs, et pas d'en-têtes de partage. */
const pourApercu = (): Plugin => ({
  name: 'apercu',
  transformIndexHtml: (html) => html.replace(/<(?:link rel="(?:canonical|icon|apple-touch-icon|manifest)"|meta (?:property|name)="(?:og|twitter):[^>]*)[^>]*>\n/g, '').replace('<meta name="theme-color"', '<meta name="claude:search" content="Site et application web de Tambour, un logiciel de marketing automatique pour ceux qui créent des apps. On y colle une nouveauté, un avis ou un chiffre, et la page en fait une vidéo verticale animée avec musique, à télécharger en MP4. Un garde-fou bloque les chiffres sans preuve, un calendrier en grille programme la semaine, un écran relie visites et ventes à chaque vidéo. Fond bleu ciel, noir et vermillon, grosses lettres larges, motif en zigzag. Proche de Buffer ou Metricool.">\n<meta name="theme-color"'),
});

export default defineConfig(({ mode }) => {
  const apercu = mode === 'apercu';
  return {
    base: apercu ? './' : '/',
    plugins: [react(), ...(apercu ? [pourApercu()] : [])],
    define: { __APERCU__: JSON.stringify(apercu) },
    build: { outDir: apercu ? 'dist-apercu' : 'dist/client', target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900, ...(apercu ? { copyPublicDir: false, modulePreload: false } : {}) },
    server: { port: 5174, proxy: Object.fromEntries(['/api', '/l', '/bio', '/crochets', '/oauth', '/mcp', '/.well-known', '/t.js'].map((c) => [c, 'http://localhost:8787'])) },
  };
});
