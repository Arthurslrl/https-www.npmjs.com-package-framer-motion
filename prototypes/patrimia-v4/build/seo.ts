/* Référencement, calculé au moment de la construction du site.

   Le site a trois pages :
   - /                   la page publique, celle que Google doit indexer ;
   - /app/               l'application, qui affiche des données fictives : "noindex" ;
   - /mentions-legales/  les coordonnées de l'éditeur : "noindex" aussi.

   Certaines balises exigent une adresse complète (canonical, image de partage, sitemap).
   Netlify la donne pendant le build (variable URL : l'adresse principale du site, donc le
   nom de domaine une fois branché). Sans adresse connue (build local, artefact, fichier
   unique), ces balises sont simplement omises : mieux vaut rien qu'une adresse inventée. */
import type { HtmlTagDescriptor, Plugin } from "vite";

const clean = (u: string | undefined) => {
  try {
    const p = new URL(u ?? "");
    return p.protocol === "https:" || p.protocol === "http:" ? p.origin + "/" : null;
  } catch {
    return null;
  }
};
export const siteUrl = (env: Record<string, string | undefined>) => clean(env.SITE_URL) ?? clean(env.URL);

export function seo({ url, single }: { url: string | null; single: boolean }): Plugin {
  return {
    name: "orbe-seo",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        const dir = ctx.path.replace(/^\/|[^/]*$/g, ""); // "", "app/" ou "mentions-legales/"
        const root = dir ? "../" : "./"; // chemin relatif vers la racine du site
        const tags: HtmlTagDescriptor[] = [];
        // La police est la même pour tous les textes : la demander dès le début évite un saut de lettres.
        const font = Object.keys(ctx.bundle ?? {}).find((f) => f.endsWith(".woff2"));
        if (font && !single) tags.push({ tag: "link", attrs: { rel: "preload", as: "font", type: "font/woff2", href: root + font, crossorigin: "" }, injectTo: "head" });
        // Rien à partager ni à indexer sur les mentions légales : pas de balises de partage.
        if (url && dir !== "mentions-legales/") {
          const page = url + dir;
          const image = url + "og.png";
          tags.push(
            { tag: "link", attrs: { rel: "canonical", href: page }, injectTo: "head" },
            { tag: "meta", attrs: { property: "og:url", content: page }, injectTo: "head" },
            { tag: "meta", attrs: { property: "og:image", content: image }, injectTo: "head" },
            { tag: "meta", attrs: { property: "og:image:width", content: "1200" }, injectTo: "head" },
            { tag: "meta", attrs: { property: "og:image:height", content: "630" }, injectTo: "head" },
            { tag: "meta", attrs: { property: "og:image:alt", content: "Logo ORBE et tableau de bord d'un cabinet de gestion de patrimoine" }, injectTo: "head" },
            { tag: "meta", attrs: { name: "twitter:card", content: "summary_large_image" }, injectTo: "head" },
          );
          // Données structurées, sur la page publique seulement, et seulement ce qui est vrai
          // et visible. Ni prix, ni avis, ni note.
          if (!dir) {
            const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1] ?? "";
            const ld = {
              "@context": "https://schema.org",
              "@graph": [
                { "@type": "WebSite", "@id": url + "#site", url, name: "ORBE", inLanguage: "fr-FR" },
                {
                  "@type": "SoftwareApplication",
                  "@id": url + "#logiciel",
                  name: "ORBE",
                  url,
                  description,
                  applicationCategory: "BusinessApplication",
                  operatingSystem: "Navigateur web",
                  inLanguage: "fr-FR",
                  image,
                  isPartOf: { "@id": url + "#site" },
                },
              ],
            };
            tags.push({ tag: "script", attrs: { type: "application/ld+json" }, children: JSON.stringify(ld).replace(/</g, "\\u003c"), injectTo: "head" });
          }
        }
        // Le fichier unique voyage seul : aucune référence vers un fichier voisin.
        const out = single ? html.replace(/\s*<link rel="apple-touch-icon"[^>]*>/, "") : html;
        return { html: out, tags };
      },
    },
    generateBundle() {
      if (single) return;
      this.emitFile({ type: "asset", fileName: "robots.txt", source: ["User-agent: *", "Allow: /", "Disallow: /api/", ...(url ? ["", "Sitemap: " + url + "sitemap.xml"] : []), ""].join("\n") });
      if (url)
        this.emitFile({
          type: "asset",
          fileName: "sitemap.xml",
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${url}</loc></url>\n</urlset>\n`,
        });
    },
  };
}
