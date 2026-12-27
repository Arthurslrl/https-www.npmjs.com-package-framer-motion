// Fabrique les images de l'écran Pro à partir des vrais PDF produits par les tests (npm run test:e2e d'abord).
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const temporaire = mkdtempSync(join(tmpdir(), 'vignettes-'));
mkdirSync('src/images', { recursive: true });
const navigateur = await chromium.launch();
const page = await navigateur.newPage();
for (const [nom, pdf] of [['lettre', 'mise-en-demeure-F-2026-031'], ['dossier', 'dossier-F-2026-019']]) {
  const base = join(temporaire, nom);
  execFileSync('pdftoppm', ['-r', '200', '-f', '1', '-l', '1', '-singlefile', '-png', `tests/e2e/sortie/${pdf}.pdf`, base]);
  const webp = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = source;
    await image.decode();
    const toile = Object.assign(document.createElement('canvas'), { width: 560, height: Math.round((560 * image.height) / image.width) });
    const trait = toile.getContext('2d');
    trait.imageSmoothingQuality = 'high';
    trait.drawImage(image, 0, 0, toile.width, toile.height);
    return toile.toDataURL('image/webp', 0.82);
  }, `data:image/png;base64,${readFileSync(`${base}.png`, 'base64')}`);
  writeFileSync(`src/images/${nom}.webp`, Buffer.from(webp.split(',')[1], 'base64'));
}
await navigateur.close();
