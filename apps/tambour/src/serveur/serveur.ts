import { serveStatic } from '@hono/node-server/serve-static';
import { createCipheriv, createDecipheriv, createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { Hono, type Context } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { join, relative } from 'node:path';
import { creerApi, type Appli } from '../api/app';
import { creerComptes } from '../api/comptes';
import type { Env, Paiement } from '../api/env';
import { creerMcp } from '../api/mcp';
import { creerAtelier } from './rendu/atelier';
import { appelerInconnu } from './reseau';
import { stockSqlite } from './stock-sqlite';
import { TRACEUR } from './traceur';

export interface Reglages {
  url: string;
  donnees: string;
  cleSecrete: string;
  statique?: string;
  prives?: boolean;
  proxy?: boolean;
  paiement?: Paiement;
  resend?: { cle: string; de: string };
  jetonGithub?: string;
  appeler?: typeof fetch;
  maintenant?: () => Date;
  journal?: Env['journal'];
}

const PARAMS = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };
const deriver = (clair: string, sel: Buffer) => new Promise<Buffer>((ok, non) => scrypt(clair, sel, 32, PARAMS, (e, k) => (e ? non(e) : ok(k))));

export function creerCoffre(cleSecrete: string): Env['coffre'] {
  const cle = createHash('sha256').update(`tambour:coffre:${cleSecrete}`).digest();
  return {
    async fermer(clair) {
      const iv = randomBytes(12);
      const c = createCipheriv('aes-256-gcm', cle, iv);
      return ['v1', iv.toString('base64url'), Buffer.concat([c.update(clair, 'utf8'), c.final()]).toString('base64url'), c.getAuthTag().toString('base64url')].join('.');
    },
    async ouvrir(ferme) {
      const [, iv, corps, sceau] = ferme.split('.').map((x) => Buffer.from(x, 'base64url')) as [Buffer, Buffer, Buffer, Buffer];
      const d = createDecipheriv('aes-256-gcm', cle, iv);
      d.setAuthTag(sceau);
      return Buffer.concat([d.update(corps), d.final()]).toString('utf8');
    },
  };
}

export function creerServeur(r: Reglages) {
  const stock = stockSqlite(r.donnees === ':memory:' ? ':memory:' : join(r.donnees, 'tambour.sqlite'));
  const atelier = creerAtelier(r.donnees === ':memory:' ? join(process.env.TMPDIR ?? '/tmp', `tambour-rendus-${process.pid}`) : join(r.donnees, 'rendus'));
  const appeler = r.appeler ?? ((u: Parameters<typeof fetch>[0], i?: RequestInit) => fetch(u, { signal: AbortSignal.timeout(180_000), ...i }));
  const env: Env = {
    mode: 'serveur', stock, url: r.url.replace(/\/$/, ''), maintenant: r.maintenant ?? (() => new Date()), appeler: appeler as typeof fetch,
    appelerInconnu: (u, i) => appelerInconnu(u, i, { prives: !!r.prives }),
    coffre: creerCoffre(r.cleSecrete),
    motDePasse: {
      async hacher(clair) {
        const sel = randomBytes(16);
        return `${sel.toString('base64url')}.${(await deriver(clair, sel)).toString('base64url')}`;
      },
      async verifier(clair, hache) {
        const [sel, k] = hache.split('.').map((x) => Buffer.from(x, 'base64url'));
        return !!sel && k?.length === 32 && timingSafeEqual(await deriver(clair, sel), k);
      },
    },
    rendre: atelier.rendre, vignette: atelier.vignette,
    ...(r.paiement ? { paiement: r.paiement } : {}),
    ...(r.jetonGithub ? { jetonGithub: r.jetonGithub } : {}),
    ...(r.resend ? { courrier: async (a: string, objet: string, texte: string) => {
      const x = await appeler('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${r.resend!.cle}`, 'content-type': 'application/json' }, body: JSON.stringify({ from: r.resend!.de, to: [a], subject: objet, text: texte }) });
      if (!x.ok) throw new Error(`Resend ${x.status}`);
    } } : {}),
    journal: r.journal ?? ((m, e) => console.error(new Date().toISOString(), m, e instanceof Error ? e.message : (e ?? ''))),
  };

  const app: Appli = new Hono();
  /** Derrière un proxy déclaré, on lit son en-tête. Sinon, l'adresse vient de la connexion et ne se falsifie pas. */
  app.use(async (c, next) => {
    if (!r.proxy) {
      const ip = (c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined)?.incoming?.socket?.remoteAddress ?? 'local';
      const h = new Headers(c.req.raw.headers);
      h.set('x-forwarded-for', ip);
      c.req.raw = new Request(c.req.raw, { headers: h });
    }
    await next();
  });
  app.use(secureHeaders({
    crossOriginResourcePolicy: false,
    contentSecurityPolicy: { defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:', 'blob:'], mediaSrc: ["'self'", 'blob:'], fontSrc: ["'self'", 'data:'], connectSrc: ["'self'", 'blob:'], workerSrc: ["'self'", 'blob:'], frameAncestors: ["'none'"], baseUri: ["'none'"], objectSrc: ["'none'"] },
    ...(env.url.startsWith('https:') ? {} : { strictTransportSecurity: false }),
  }));
  app.get('/sante', (c) => c.json({ ok: true, projets: stock.lister('projets').length }));
  app.get('/t.js', (c) => c.body(TRACEUR.replace('__URL__', JSON.stringify(env.url)), 200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*' }));
  app.route('/', creerMcp(env));
  app.route('/', creerComptes(env));
  app.route('/', creerApi(env));
  if (r.statique && existsSync(r.statique)) {
    const page = readFileSync(join(r.statique, 'index.html'), 'utf8').replaceAll('__URL__', env.url);
    app.get('/robots.txt', (c) => c.text(`User-agent: *\nAllow: /$\nDisallow: /app\nDisallow: /envoi/\nDisallow: /api/\nSitemap: ${env.url}/sitemap.xml\n`));
    app.get('/sitemap.xml', (c) => c.body(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${env.url}/</loc></url></urlset>`, 200, { 'content-type': 'application/xml' }));
    // L'accueil est pré-rendu. L'app part d'une page vide, sinon il apparaîtrait un instant avant elle.
    const vide = page.replace(/<!--accueil-->[\s\S]*<!--\/accueil-->/, '<div id="racine"></div>');
    const vers = (chemin: string) => (c: Context) => c.html(chemin === '/' ? page : vide, 200, { 'cache-control': 'no-cache', ...(chemin === '/' ? {} : { 'x-robots-tag': 'noindex' }) });
    app.get('/', vers('/'));
    app.get('/app', vers('/app'));
    app.get('/envoi/:jeton', vers('/envoi'));
    app.use('/*', serveStatic({ root: relative(process.cwd(), r.statique) || '.', onFound: (chemin, c) => c.header('cache-control', /assets/.test(chemin) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600') }));
  }
  app.notFound((c) => (c.req.path.startsWith('/api') ? c.json({ erreur: 'Introuvable.' }, 404) : c.redirect('/', 302)));
  return { app, env, stock, atelier };
}
