// Petit serveur de test : le site compilé avec ses vrais en-têtes, les vraies fonctions Netlify, et un faux Stripe.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createServer as creerVite } from 'vite';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json' };

function lireEntetes(texte) {
  const regles = [];
  for (const l of texte.split('\n')) {
    if (/^\//.test(l)) regles.push({ motif: new RegExp(`^${l.trim().replace(/[.]/g, '\\.').replace(/\*/g, '.*')}$`), entetes: [] });
    else if (l.trim()) regles.at(-1).entetes.push([l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]);
  }
  return regles;
}

/** Faux Stripe : garde les abonnements en mémoire et note chaque appel reçu. */
export function fauxStripe(url) {
  const etat = { appels: [], statut: 'active', fin: 0 };
  const vrai = globalThis.fetch;
  const abo = () => ({ id: 'sub_test', status: etat.statut, customer: 'cus_test', items: { data: [{ price: { id: 'price_annuel' }, current_period_end: etat.fin }] } });
  globalThis.fetch = async (cible, options) => {
    const adresse = String(cible);
    if (!adresse.startsWith('https://api.stripe.com/v1')) return vrai(cible, options);
    const chemin = adresse.slice('https://api.stripe.com/v1'.length);
    const corps = Object.fromEntries(new URLSearchParams(options.body ?? ''));
    etat.appels.push({ chemin, corps, autorisation: options.headers.Authorization });
    if (chemin === '/checkout/sessions') return Response.json({ url: corps.success_url.replace('{CHECKOUT_SESSION_ID}', 'cs_test_ok') });
    if (chemin.startsWith('/checkout/sessions/cs_test_ok')) return Response.json({ payment_status: 'paid', subscription: abo() });
    if (chemin === '/subscriptions/sub_test') return Response.json(abo());
    if (chemin === '/billing_portal/sessions') return Response.json({ url: `${url}/?portail=ouvert` });
    return Response.json({ error: { message: 'inconnu' } }, { status: 404 });
  };
  return etat;
}

export async function servir(dossier, port) {
  const vite = await creerVite({ configFile: false, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  const fonctions = {};
  for (const nom of ['paiement', 'licence', 'portail']) {
    const module = await vite.ssrLoadModule(`/netlify/functions/${nom}.mts`);
    fonctions[module.config.path] = module.default;
  }
  const regles = lireEntetes(await readFile(join(dossier, '_headers'), 'utf8'));
  const serveur = createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`);
    if (fonctions[url.pathname]) {
      const morceaux = [];
      for await (const m of req) morceaux.push(m);
      const reponse = await fonctions[url.pathname](new Request(url, { method: req.method, headers: { 'content-type': 'application/json' }, body: req.method === 'POST' ? Buffer.concat(morceaux) : undefined }));
      res.writeHead(reponse.status, Object.fromEntries(reponse.headers)).end(Buffer.from(await reponse.arrayBuffer()));
      return;
    }
    const chemin = normalize(url.pathname === '/' ? '/index.html' : url.pathname);
    try {
      const contenu = await readFile(join(dossier, chemin));
      for (const r of regles) if (r.motif.test(url.pathname)) for (const [n, v] of r.entetes) if (n !== 'Strict-Transport-Security') res.setHeader(n, v);
      // Certains hébergeurs l'envoient : le cache hors connexion doit fonctionner quand même.
      res.setHeader('Vary', 'Origin, Accept-Encoding');
      res.writeHead(200, { 'Content-Type': TYPES[extname(chemin)] ?? 'application/octet-stream' }).end(contenu);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((ok) => serveur.listen(port, ok));
  return async () => {
    serveur.close();
    serveur.closeAllConnections();
    await vite.close();
  };
}
