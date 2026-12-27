import { serve } from '@hono/node-server';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Etat } from '../src/api/service';
import { tic } from '../src/api/service';
import { adressePrivee, appelerInconnu } from '../src/serveur/reseau';
import { creerServeur } from '../src/serveur/serveur';

let maintenant = new Date('2026-12-28T06:00:00.000Z');
const appels: { url: string; methode: string; corps?: FormData | string }[] = [];
let telegramEnPanne = false;

/** Faux services externes : on vérifie ce que Tambour leur envoie vraiment. */
const appeler = (async (entree: string, init: RequestInit = {}) => {
  const url = String(entree);
  appels.push({ url, methode: init.method ?? 'GET', ...(init.body ? { corps: init.body as FormData } : {}) });
  const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json' } });
  if (url.includes('api.telegram.org')) {
    if (url.includes('/getChat')) return json({ ok: true, result: { title: 'Canal Bocal' } });
    if (telegramEnPanne) return json({ ok: false, description: 'Too Many Requests' }, 429);
    return json({ ok: true, result: { message_id: 7, chat: { username: 'bocal' } } });
  }
  if (url.includes('/releases')) return json([{ name: 'v2', body: '- feat: mode hors ligne', html_url: 'https://github.com/a/b/releases/1', published_at: '2026-12-27T10:00:00Z' }]);
  if (url.includes('/commits')) return json([{ commit: { message: 'feat: recherche vocale', committer: { date: '2026-12-26T10:00:00Z' } }, html_url: 'https://github.com/a/b/commit/abcdef1234' }, { commit: { message: 'chore: deps', committer: { date: '2026-12-26T10:00:00Z' } } }]);
  if (url.includes('checkout/sessions')) return json({ url: 'https://checkout.stripe.com/x' });
  return json({ erreur: 'inattendu' }, 500);
}) as typeof fetch;

let base = '';
let cookie = '';
let s: ReturnType<typeof creerServeur>;
let http: ReturnType<typeof serve>;
beforeAll(async () => {
  const pret = await new Promise<number>((ok) => {
    const h = serve({ fetch: (r, e) => s.app.fetch(r, e as never), port: 0, hostname: '127.0.0.1' }, (i: AddressInfo) => ok(i.port));
    http = h;
  });
  base = `http://127.0.0.1:${pret}`;
  s = creerServeur({ url: base, donnees: mkdtempSync(join(tmpdir(), 'tb-')), cleSecrete: 'x'.repeat(40), prives: true, appeler, maintenant: () => maintenant, journal: () => {}, paiement: { cle: 'sk', secret: 'whsec_app', prix: { solo_mois: 'price_1' } } });
});
afterAll(async () => {
  await s.atelier.arreter();
  http.close();
});

async function api<T = any>(chemin: string, corps?: unknown, methode = corps === undefined ? 'GET' : 'POST', entetes: Record<string, string> = {}): Promise<{ statut: number; d: T; r: Response }> {
  const r = await fetch(base + chemin, { method: methode, redirect: 'manual', headers: { ...(cookie ? { cookie } : {}), ...(corps !== undefined ? { 'content-type': 'application/json' } : {}), ...entetes }, ...(corps !== undefined ? { body: typeof corps === 'string' ? corps : JSON.stringify(corps) } : {}) });
  const t = r.headers.get('content-type')?.includes('json') ? await r.json() : null;
  return { statut: r.status, d: t as T, r };
}
const navigateur = { 'user-agent': 'Mozilla/5.0 (iPhone)' };
const signer = (secret: string, corps: string) => {
  const t = Math.floor(maintenant.getTime() / 1000);
  return `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${corps}`).digest('hex')}`;
};

let p = '';
let contenu: any;
const etat = async () => (await api<Etat>(`/api/projets/${p}/etat`)).d;

describe('du fait à la vente, sur un vrai serveur', () => {
  it('crée un compte et protège tout le reste', async () => {
    expect((await api('/api/moi')).statut).toBe(401);
    expect((await api('/api/compte/inscription', { email: 'a@b.fr', motDePasse: 'court' })).statut).toBe(422);
    const { statut, r } = await api('/api/compte/inscription', { email: 'Zoe@Exemple.fr', motDePasse: 'un-long-secret' });
    expect(statut).toBe(201);
    cookie = r.headers.get('set-cookie')!.split(';')[0]!;
    expect(r.headers.get('set-cookie')).toMatch(/HttpOnly; SameSite=Lax/);
    expect((await api('/api/moi')).d.compte).toMatchObject({ email: 'zoe@exemple.fr', offre: 'gratuit' });
    expect(JSON.stringify((await api('/api/moi')).d)).not.toContain('motDePasse');
    expect((await api('/api/compte/inscription', { email: 'zoe@exemple.fr', motDePasse: 'un-long-secret' })).statut).toBe(409);
    expect((await api('/api/compte/connexion', { email: 'zoe@exemple.fr', motDePasse: 'mauvais' })).statut).toBe(401);
    expect((await api('/api/projets', {}, 'POST', { origin: 'https://pirate.example' })).statut).toBe(403);
  });

  it('crée un projet, importe des faits, jette la plomberie', async () => {
    const d = await api('/api/projets', { nom: 'Bocal', url: 'bocal.app', angles: [{ sinon: 'jeter des yaourts', peut: 'voir ce qui périme' }], marque: { nom: 'Bocal', url: 'bocal.app', fond: '#1F7A4D', encre: '#10231A', accent: '#FFC531' } });
    expect(d.statut).toBe(201);
    p = d.d.id;
    expect((await api('/api/projets', { nom: 'Deux', marque: d.d.marque })).statut).toBe(402);
    expect((await api(`/api/projets/${p}/import/github`, { depot: 'https://github.com/a/b' })).d.crees).toBe(2);
    expect((await api(`/api/projets/${p}/faits`, { texte: 'feat: scan du ticket\nchore: rien' })).d.crees).toHaveLength(1);
    expect((await api(`/api/projets/${p}/faits`, { texte: 'feat: scan du ticket' })).d).toMatchObject({ crees: [], deja: 1 });
    const patch = await api(`/api/projets/${p}`, { ton: 'vous' }, 'PATCH');
    expect(patch.d).toMatchObject({ ton: 'vous', nom: 'Bocal', angles: [{ sinon: 'jeter des yaourts' }] });
  });

  it('écrit, bloque un chiffre inventé, accepte après correction', async () => {
    const f = (await etat()).faits[0]!;
    contenu = (await api(`/api/projets/${p}/contenus`, { faitId: f.id })).d;
    expect(contenu.verif.etat).toBe('vert');
    const faux = await api(`/api/projets/${p}/contenus/${contenu.id}`, { diapos: [{ genre: 'accroche', texte: '90 % de déchets en moins' }, ...contenu.diapos.slice(1)] }, 'PATCH');
    expect(faux.d.verif.etat).toBe('rouge');
    expect((await api(`/api/projets/${p}/contenus/${contenu.id}/valider`, {})).statut).toBe(422);
    await api(`/api/projets/${p}/contenus/${contenu.id}`, { diapos: contenu.diapos }, 'PATCH');
    const v = await api(`/api/projets/${p}/contenus/${contenu.id}/valider`, { prevuLe: '2026-12-28T07:10:00.000Z' });
    expect(v.d).toMatchObject({ statut: 'programme', prevuLe: '2026-12-28T07:10:00.000Z' });
  });

  it('branche Telegram sans jamais rendre le jeton', async () => {
    const x = await api(`/api/projets/${p}/connexions`, { genre: 'telegram', valeurs: { jeton: '123:SECRET', canal: '@bocal' } });
    expect(x.d).toMatchObject({ libelle: 'Canal Bocal', reseaux: ['telegram'] });
    expect(JSON.stringify([x.d, await etat()])).not.toMatch(/SECRET|coffre/);
    expect(JSON.stringify(s.stock.lister('connexions'))).not.toContain('SECRET');
  });

  it('publie à l’heure, reprend après une panne, ne publie pas deux fois', async () => {
    await tic(s.env);
    expect(appels.some((a) => a.url.includes('sendVideo'))).toBe(false);
    maintenant = new Date('2026-12-28T07:11:00.000Z');
    telegramEnPanne = true;
    await tic(s.env);
    let pub = (await etat()).publications.find((x) => x.reseau === 'telegram')!;
    expect(pub).toMatchObject({ statut: 'attente', essais: 1, erreur: 'Telegram : Too Many Requests' });
    telegramEnPanne = false;
    maintenant = new Date('2026-12-28T07:14:00.000Z');
    await tic(s.env);
    await tic(s.env);
    pub = (await etat()).publications.find((x) => x.reseau === 'telegram')!;
    expect(pub).toMatchObject({ statut: 'publiee', url: 'https://t.me/bocal/7' });
    const envois = appels.filter((a) => a.url.includes('sendVideo'));
    expect(envois).toHaveLength(2);
    const video = (envois[1]!.corps as FormData).get('video') as File;
    const chemin = join(tmpdir(), `tb-${process.pid}.mp4`);
    writeFileSync(chemin, Buffer.from(await video.arrayBuffer()));
    const sonde = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height', '-of', 'csv=p=0', chemin]).toString();
    expect(sonde).toMatch(/h264,1080,1920/);
    expect(sonde).toMatch(/aac/);
    expect((envois[1]!.corps as FormData).get('caption')).toContain(`${base}/l/`);
    expect((await etat()).contenus.find((c) => c.id === contenu.id)!.statut).toBe('publie');
  }, 60_000);

  it('compte clics, inscriptions et ventes, sans robots ni doublons', async () => {
    const code = contenu.code;
    const clic = await api(`/l/${code}`, undefined, 'GET', navigateur);
    expect(clic.r.headers.get('location')).toBe(`https://bocal.app/?tb=${code}&utm_source=tambour&utm_content=${code}`);
    await api(`/l/${code}`, undefined, 'GET', navigateur);
    await api(`/l/${code}`, undefined, 'GET', { 'user-agent': 'TelegramBot' });
    await api('/bio/bocal', undefined, 'GET', navigateur);
    for (let i = 0; i < 2; i++) await fetch(`${base}/api/suivi`, { method: 'POST', body: JSON.stringify({ c: code, e: 'inscription', id: 'client-1' }) });
    expect((await api(`/api/projets/${p}/crochets/stripe`, { secret: 'whsec_utilisateur1' }, 'PUT')).statut).toBe(200);
    const corps = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed', data: { object: { client_reference_id: code, amount_total: 1900, payment_status: 'paid' } } });
    expect((await api(`/crochets/stripe/${p}`, corps, 'POST', { 'stripe-signature': signer('mauvais', corps) })).statut).toBe(401);
    for (let i = 0; i < 2; i++) expect((await api(`/crochets/stripe/${p}`, corps, 'POST', { 'stripe-signature': signer('whsec_utilisateur1', corps) })).statut).toBe(200);
    expect((await etat()).bilan.total).toEqual({ visites: 1, bio: 1, inscriptions: 1, ventes: 1, montant: 1900 });
  });

  it('reçoit les commits signés de GitHub', async () => {
    const { github } = (await api(`/api/projets/${p}/crochets`)).d;
    const corps = JSON.stringify({ ref: 'refs/heads/main', repository: { default_branch: 'main' }, commits: [{ message: 'feat: widget écran d’accueil', timestamp: '2026-12-28T06:30:00Z', url: 'https://github.com/a/b/commit/1' }] });
    const entetes = (secret: string) => ({ 'x-github-event': 'push', 'x-hub-signature-256': `sha256=${createHmac('sha256', secret).update(corps).digest('hex')}` });
    expect((await api(`/crochets/github/${p}`, corps, 'POST', entetes('faux'))).statut).toBe(401);
    expect((await api(`/crochets/github/${p}`, corps, 'POST', entetes(github.secret))).d.faits).toBe(1);
  });

  it('remplit la semaine dans la limite de l’offre, puis débloque avec Stripe', async () => {
    const cadence = { heures: ['08:10', '12:20', '18:15', '21:05'], pads: ['2-0', '3-0', '4-0', '5-0'], actif: true, validation: 'si_verifie', redacteur: 'integre' };
    expect((await api(`/api/projets/${p}/cadence`, cadence, 'PUT')).statut).toBe(402);
    expect((await api('/api/compte/abonnement', { offre: 'solo', periode: 'mois' })).d.url).toContain('checkout.stripe.com');
    const id = (await api('/api/moi')).d.compte.id;
    const corps = JSON.stringify({ id: 'evt_2', type: 'checkout.session.completed', data: { object: { mode: 'subscription', client_reference_id: id, customer: 'cus_1', metadata: { offre: 'solo' } } } });
    await api('/crochets/paiement', corps, 'POST', { 'stripe-signature': signer('whsec_app', corps) });
    expect((await api('/api/moi')).d.compte.offre).toBe('solo');
    expect((await api(`/api/projets/${p}/cadence`, cadence, 'PUT')).statut).toBe(200);
    await tic(s.env);
    const prevus = (await etat()).contenus.filter((c) => c.statut === 'programme');
    expect(prevus).toHaveLength(4);
    expect(new Set(prevus.map((c) => c.prevuLe)).size).toBe(4);
    expect(prevus.every((c) => c.verif.etat === 'vert')).toBe(true);
    await tic(s.env);
    expect((await etat()).contenus.filter((c) => c.statut === 'programme')).toHaveLength(4);
  });

  it('partage depuis le téléphone, sans compte', async () => {
    const x = (await etat()).contenus.find((c) => c.statut === 'programme')!;
    const { page } = (await api(`/api/projets/${p}/contenus/${x.id}/partage`)).d;
    const garde = cookie;
    cookie = '';
    const jeton = page.split('/envoi/')[1];
    expect((await api(`/api/envoi/${jeton}`)).d.scenario.diapos).toEqual(x.diapos);
    const f = await fetch(`${base}/api/envoi/${jeton}/fichier/0`);
    expect(f.headers.get('content-type')).toBe(x.format === 'video' ? 'video/mp4' : 'image/png');
    expect((await f.arrayBuffer()).byteLength).toBeGreaterThan(20_000);
    expect((await api(`/api/envoi/${jeton}/publie`, {})).d.statut).toBe('publie');
    expect((await api('/api/envoi/faux')).statut).toBe(404);
    cookie = garde;
  }, 60_000);

  it('isole les comptes', async () => {
    const garde = cookie;
    cookie = '';
    const { r } = await api('/api/compte/inscription', { email: 'autre@exemple.fr', motDePasse: 'un-autre-secret' });
    cookie = r.headers.get('set-cookie')!.split(';')[0]!;
    for (const [c, corps, m] of [[`/api/projets/${p}/etat`], [`/api/projets/${p}`, { nom: 'x' }, 'PATCH'], [`/api/projets/${p}`, undefined, 'DELETE'], [`/api/projets/${p}/contenus/${contenu.id}/fichier/0`]] as const) expect((await api(c, corps, m)).statut, c).toBe(404);
    cookie = garde;
  });
});

describe('connexion d’une IA par MCP', () => {
  const outils = async (jeton: string) => {
    const client = new Client({ name: 'test', version: '1' });
    await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${jeton}` } } }));
    return client;
  };
  const dire = async (c: Client, name: string, args: Record<string, unknown> = {}) => ((await c.callTool({ name, arguments: args })).content as any[])[0];

  it('refuse sans jeton et dit où s’autoriser', async () => {
    const r = await fetch(`${base}/mcp`, { method: 'POST', body: '{}' });
    expect(r.status).toBe(401);
    expect(r.headers.get('www-authenticate')).toContain(`resource_metadata="${base}/.well-known/oauth-protected-resource/mcp"`);
    expect((await api('/.well-known/oauth-protected-resource/mcp')).d.resource).toBe(`${base}/mcp`);
  });

  it('suit tout le parcours OAuth, puis écrit un contenu', async () => {
    const retour = 'http://localhost:4123/callback';
    const { client_id } = (await api('/oauth/inscrire', { client_name: 'Claude <b>', redirect_uris: ['http://localhost/callback'] })).d;
    expect((await api('/oauth/inscrire', { redirect_uris: ['http://pirate.example/x'] })).statut).toBe(400);
    const verif = randomBytes(32).toString('base64url');
    const q = new URLSearchParams({ response_type: 'code', client_id, redirect_uri: retour, state: 'abc', code_challenge: createHash('sha256').update(verif).digest('base64url'), code_challenge_method: 'S256', resource: `${base}/mcp` });
    const page = await (await fetch(`${base}/oauth/autoriser?${q}`, { headers: { cookie } })).text();
    expect(page).toContain('Claude &#60;b&#62;');
    expect((await api(`/oauth/autoriser?${q.toString().replace('4123%2Fcallback', '4123%2Fautre')}`)).statut).toBe(400);
    const accord = await fetch(`${base}/oauth/autoriser`, { method: 'POST', redirect: 'manual', headers: { cookie, origin: base }, body: (() => { const f = new FormData(); q.forEach((v, k) => f.set(k, v)); f.set('accord', 'oui'); return f; })() });
    const vers = new URL(accord.headers.get('location')!);
    expect(vers.searchParams.get('state')).toBe('abc');
    const demander = (d: Record<string, string>) => fetch(`${base}/oauth/jeton`, { method: 'POST', body: new URLSearchParams(d) });
    const base1 = { grant_type: 'authorization_code', client_id, redirect_uri: retour, code: vers.searchParams.get('code')!, code_verifier: verif };
    const jetons = await (await demander(base1)).json() as any;
    expect((await demander(base1)).status).toBe(400);
    const neufs = await (await demander({ grant_type: 'refresh_token', client_id, refresh_token: jetons.refresh_token })).json() as any;

    const c = await outils(neufs.access_token);
    expect((await c.listTools()).tools.map((t) => t.name)).toEqual(['lire_projet', 'ajouter_faits', 'ecrire_contenu', 'modifier_contenu', 'programmer_contenu', 'voir_calendrier', 'voir_resultats', 'ajouter_inspiration', 'apercu']);
    const lu = (await dire(c, 'lire_projet')).text as string;
    const fait = /\[(f_\w+)\]/.exec(lu)![1]!;
    const ecrit = (await dire(c, 'ecrire_contenu', { formule: 'pov', format: 'video', diapos: [{ genre: 'accroche', texte: 'Il est 19 h, ton frigo est plein' }, { genre: 'point', texte: 'Déjà 80 000 familles l’utilisent' }, { genre: 'appel', texte: 'Essaie Bocal' }], legende: 'Un frigo clair.', faits: [fait] })).text as string;
    expect(ecrit).toMatch(/Garde-fou : rouge/);
    const id = /Contenu (c_\w+)/.exec(ecrit)![1]!;
    expect((await dire(c, 'programmer_contenu', { contenu: id })).text).toMatch(/garde-fou bloque/);
    expect((await dire(c, 'modifier_contenu', { contenu: id, diapos: [{ genre: 'accroche', texte: 'Il est 19 h, ton frigo est plein' }, { genre: 'point', texte: 'Scanne, puis cuisine' }, { genre: 'appel', texte: 'Essaie Bocal' }] })).text).toMatch(/Garde-fou : vert/);
    expect(await dire(c, 'apercu', { contenu: id })).toMatchObject({ type: 'image', mimeType: 'image/jpeg' });
    await c.close();

    expect((await demander({ grant_type: 'refresh_token', client_id, refresh_token: jetons.refresh_token })).status).toBe(400);
    await expect(outils(neufs.access_token)).rejects.toThrow();
  }, 30_000);

  it('accepte une clé d’API, à montrer une seule fois', async () => {
    const { cle } = (await api('/api/cles', { nom: 'Script' })).d;
    expect(JSON.stringify((await api('/api/cles')).d)).not.toContain(cle);
    const c = await outils(cle);
    expect((await dire(c, 'voir_resultats')).text).toContain('1 ventes');
    await c.close();
    const garde = cookie;
    cookie = '';
    expect((await api(`/api/projets/${p}/faits`, { texte: 'feat: depuis un script' }, 'POST', { authorization: `Bearer ${cle}` })).statut).toBe(201);
    expect((await api('/api/compte/export', undefined, 'GET', { authorization: `Bearer ${cle}` })).statut).toBe(401);
    cookie = garde;
  });
});

describe('sécurité et droits', () => {
  it('refuse le réseau privé', async () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '::1', '::ffff:127.0.0.1', 'fd00::1']) expect(adressePrivee(ip), ip).toBe(true);
    expect(adressePrivee('140.82.121.4')).toBe(false);
    for (const u of [base, 'http://localhost/', 'http://169.254.169.254/latest', 'file:///etc/passwd', 'http://[::1]/']) await expect(appelerInconnu(u), u).rejects.toThrow(/pas autorisée|ne répond pas/);
  });

  it('exporte puis supprime tout le compte', async () => {
    const x = await api('/api/compte/export');
    expect(x.d.projets[0].faits.length).toBeGreaterThan(2);
    expect(JSON.stringify(x.d)).not.toMatch(/motDePasse|coffre/);
    const corps = JSON.stringify({ id: 'evt_3', type: 'customer.subscription.deleted', data: { object: { customer: 'cus_1', status: 'canceled', metadata: { compte: x.d.compte.id } } } });
    await api('/crochets/paiement', corps, 'POST', { 'stripe-signature': signer('whsec_app', corps) });
    expect((await etat()).projet.cadence.pads).toHaveLength(3);
    expect((await api('/api/compte/supprimer', { motDePasse: 'mauvais' })).statut).toBe(401);
    expect((await api('/api/compte/supprimer', { motDePasse: 'un-long-secret' })).statut).toBe(200);
    expect((await api('/api/moi')).statut).toBe(401);
    for (const t of ['projets', 'faits', 'contenus', 'cles', 'compteurs', 'envois'] as const) expect(s.stock.lister(t), t).toEqual([]);
  });
});
