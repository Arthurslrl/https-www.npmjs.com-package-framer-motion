/* Captures de l'application pour la page publique (src/landing/img/).
   Ce sont les vrais écrans, sans retouche. À relancer si leur dessin change :

     npm run build
     node scripts/captures.cjs http://localhost:4173/app/     (après « npm run preview »)

   Playwright n'est pas une dépendance du projet : il doit être disponible sur la machine. */
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

const base = process.argv[2] ?? "http://localhost:4173/app/";
const out = process.argv[3] ?? path.join(__dirname, "../src/landing/img");
fs.mkdirSync(out, { recursive: true });

// Ni halo d'ambiance, ni curseur, ni anneau de focus : ils n'ont pas de sens dans une image fixe.
const CLEAR = ".ambient{display:none!important}*{caret-color:transparent!important}:focus-visible{outline:none!important}";
// Fond transparent autour de la carte : elle se pose sur la page publique sans rectangle visible.
const seeThrough = (el) => {
  for (let n = el.parentElement; n; n = n.parentElement) n.style.setProperty("background", "transparent", "important");
};

const first = (sel) => (p) => p.locator(sel).first();
const docs = first("section[aria-labelledby=docs-title] .bezel");
const support = (p) => p.locator("main .bezel", { hasText: "Par support" }).last();
const panel = first("dialog[aria-labelledby=ai-title] > :last-child");
/* Trois vues par sujet, celles que l'application affiche vraiment à ces tailles : ordinateur
   (dès 1024 px), tablette (640 à 1023 px) et téléphone. Chacune est montrée à peu près à sa
   taille réelle, pour que les textes gardent la même taille d'une image à l'autre. */
const SHOTS = [
  // [nom, écran, largeur, hauteur, élément (vide : tout l'écran), largeurs d'export, hauteur gardée]
  ["conformite", "conformite", 1280, 708, null, [1172, 2344]],
  ["conformite-tablette", "conformite", 820, 939, null, [820, 1640]],
  ["conformite-mobile", "conformite", 390, 781, null, [480, 780, 1170]],
  ["pieces", "client-c16", 520, 900, docs, [480, 960]],
  ["pieces-tablette", "client-c16", 820, 900, docs, [756, 1512]],
  ["pieces-mobile", "client-c16", 390, 900, docs, [350, 700, 1050]],
  ["dossier", "client-c16", 1500, 900, first("main .bezel"), [1140, 2280]],
  ["dossier-tablette", "client-c16", 820, 900, first("main .bezel"), [756, 1512]],
  ["dossier-mobile", "client-c16", 390, 900, first("main .bezel"), [350, 700, 1050], 535],
  ["supports", "patrimoine", 1500, 900, support, [659, 1318]],
  ["supports-tablette", "patrimoine", 820, 900, support, [756, 1512]],
  ["supports-mobile", "patrimoine", 390, 900, support, [350, 700, 1050]],
  ["liquidites", "insights", 440, 900, first("main .bezel"), [400, 800]],
  ["liquidites-tablette", "insights", 820, 900, first("main .bezel"), [756, 1512]],
  ["liquidites-mobile", "insights", 390, 900, first("main .bezel"), [350, 700, 1050]],
  ["assistant", "aujourdhui", 1360, 640, panel, [460, 920]],
  ["assistant-mobile", "aujourdhui", 390, 700, panel, [390, 780, 1170]],
];

(async () => {
  const browser = await chromium.launch();
  const encoder = await (await browser.newContext()).newPage();
  const one = async ([name, hash, width, height, pick, widths, keep]) => {
    const phone = width < 700;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: width < 440 ? 3 : 2, reducedMotion: "reduce", isMobile: phone, hasTouch: phone, bypassCSP: true });
    page.setDefaultTimeout(8000);
    await page.goto(base + "#" + hash);
    await page.waitForSelector("#page-title");
    if (hash === "aujourdhui") await page.keyboard.press("Control+k");
    await page.waitForTimeout(1200);
    await page.addStyleTag({ content: CLEAR });
    await page.evaluate(() => document.activeElement?.blur()); // aucun champ actif : même image à chaque prise
    await page.waitForTimeout(400);
    let png;
    if (pick) {
      const el = pick(page);
      await el.evaluate(seeThrough);
      // Rien d'autre que l'élément : ni barre fixe, ni écran flouté derrière le panneau.
      await page.addStyleTag({ content: "body *{visibility:hidden}[data-shot],[data-shot] *{visibility:visible}" });
      await el.evaluate((n) => { n.dataset.shot = ""; n.scrollIntoView({ block: "start" }); });
      await page.waitForTimeout(200);
      const box = await el.evaluate((n) => { const r = n.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }; });
      png = await page.screenshot({ omitBackground: true, fullPage: true, clip: { ...box, height: Math.min(box.height, keep ?? Infinity) } });
    } else png = await page.screenshot();
    await page.close();
    return { name, widths, png: png.toString("base64") };
  };
  const shots = [];
  for (let i = 0; i < SHOTS.length; i += 6) shots.push(...(await Promise.all(SHOTS.slice(i, i + 6).map(one))));
  for (const s of shots) {
    for (const w of s.widths) {
      const [b64, size] = await encoder.evaluate(async ([src, w]) => {
        const img = new Image();
        img.src = "data:image/png;base64," + src;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = Math.min(w, img.width);
        c.height = Math.round((img.height * c.width) / img.width);
        const g = c.getContext("2d");
        g.imageSmoothingQuality = "high";
        g.drawImage(img, 0, 0, c.width, c.height);
        return [c.toDataURL("image/webp", 0.86).split(",")[1], `${c.width}x${c.height}`];
      }, [s.png, w]);
      const buf = Buffer.from(b64, "base64");
      fs.writeFileSync(path.join(out, `${s.name}-${w}.webp`), buf);
      console.log(`${s.name}-${w}.webp  ${size}  ${Math.round(buf.length / 1024)} Ko`);
    }
  }
  await browser.close();
})();
