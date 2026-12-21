import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { seo, siteUrl } from "./build/seo.ts";

// Deux sorties :
// - `vite build`               → dist/ (site statique, déployable tel quel sur Netlify)
// - `vite build --mode single` → dist-single/index.html (un seul fichier, police comprise, s'ouvre hors ligne)
export default defineConfig(({ mode }) => {
  const single = mode === "single";
  return {
    base: "./",
    // robots.txt, 404 et image de partage ne servent qu'au site en ligne.
    publicDir: single ? false : "public",
    plugins: [react(), tailwindcss(), seo({ url: single ? null : siteUrl(process.env), single }), ...(single ? [viteSingleFile()] : [])],
    build: {
      outDir: single ? "dist-single" : "dist",
      assetsInlineLimit: single ? 100_000_000 : 4096,
      chunkSizeWarningLimit: 800,
    },
  };
});
