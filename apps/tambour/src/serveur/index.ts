import { serve } from '@hono/node-server';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { menage } from '../api/mcp';
import { tic } from '../api/service';
import { creerServeur } from './serveur';

const e = process.env;
const port = Number(e.PORT ?? 8787);
const url = e.URL_PUBLIQUE ?? `http://localhost:${port}`;
const donnees = e.DONNEES ?? './donnees';
const production = url.startsWith('https:');

function cleSecrete(): string {
  if (e.CLE_SECRETE) {
    if (e.CLE_SECRETE.length < 32) throw new Error('CLE_SECRETE doit faire au moins 32 caractères.');
    return e.CLE_SECRETE;
  }
  if (production) throw new Error('CLE_SECRETE manque. Génère-la avec : openssl rand -hex 32');
  const fichier = join(donnees, 'cle-locale');
  mkdirSync(donnees, { recursive: true });
  if (!existsSync(fichier)) writeFileSync(fichier, randomBytes(32).toString('hex'), { mode: 0o600 });
  return readFileSync(fichier, 'utf8');
}

const statique = [new URL('../client', import.meta.url), new URL('../../dist/client', import.meta.url)].map((u) => u.pathname).find((d) => existsSync(join(d, 'index.html')));
const { app, env, stock, atelier } = creerServeur({
  url, donnees, cleSecrete: cleSecrete(), proxy: e.DERRIERE_PROXY === '1', prives: e.HOTES_PRIVES === '1',
  ...(statique ? { statique } : {}),
  ...(e.STRIPE_CLE && e.STRIPE_SECRET ? { paiement: { cle: e.STRIPE_CLE, secret: e.STRIPE_SECRET, prix: { solo_mois: e.STRIPE_PRIX_SOLO_MOIS, solo_an: e.STRIPE_PRIX_SOLO_AN, studio_mois: e.STRIPE_PRIX_STUDIO_MOIS, studio_an: e.STRIPE_PRIX_STUDIO_AN } } } : {}),
  ...(e.RESEND_CLE && e.RESEND_DE ? { resend: { cle: e.RESEND_CLE, de: e.RESEND_DE } } : {}),
  ...(e.GITHUB_JETON ? { jetonGithub: e.GITHUB_JETON } : {}),
});

let occupe = false;
let jour = '';
const horloge = setInterval(async () => {
  if (occupe) return;
  occupe = true;
  try {
    await tic(env);
    const j = new Date().toISOString().slice(0, 10);
    if (j !== jour) {
      jour = j;
      menage(env);
      await atelier.nettoyer(14);
    }
  } catch (x) {
    env.journal('planificateur', x);
  } finally {
    occupe = false;
  }
}, 60_000);

const serveur = serve({ fetch: app.fetch, port, hostname: e.HOTE ?? '0.0.0.0' }, () => console.log(`Tambour écoute sur ${url}`));
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => {
  clearInterval(horloge);
  serveur.close(async () => {
    await atelier.arreter();
    stock.fermer();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 8000).unref();
});
