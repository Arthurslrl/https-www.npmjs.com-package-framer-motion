import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { seo, siteUrl } from "./build/seo.ts";
import { legal } from "./build/legal.ts";

const page = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// Deux sorties :
// - `vite build`               → dist/ : la page publique (/), l'application (/app/) et les mentions
//                                légales (/mentions-legales/), déployables telles quelles sur Netlify
// - `vite build --mode single` → dist-single/app/index.html : l'application seule, en un fichier,
//                                police comprise, qui s'ouvre hors ligne
export default defineConfig(({ mode }) => {
  const single = mode === "single";
  return {
    base: "./",
    // robots.txt, 404 et image de partage ne servent qu'au site en ligne.
    publicDir: single ? false : "public",
    plugins: [react(), tailwindcss(), legal(process.env), seo({ url: single ? null : siteUrl(process.env), single }), ...(single ? [viteSingleFile()] : [])],
    build: {
      outDir: single ? "dist-single" : "dist",
      assetsInlineLimit: single ? 100_000_000 : 4096,
      chunkSizeWarningLimit: 800,
      modulePreload: { polyfill: false },
      rolldownOptions: { input: single ? { app: page("app/index.html") } : { accueil: page("index.html"), app: page("app/index.html"), legal: page("mentions-legales/index.html") } },
    },
  };
});
