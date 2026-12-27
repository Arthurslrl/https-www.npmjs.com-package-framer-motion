import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { Hono } from 'hono';
import { z } from 'zod';
import { FORMULES, lireTexte, REGLES, GENRES_DIAPO, creneaux, reseauDuLien, scenarioDe, titreDe, type Contenu, type Projet } from '../domaine';
import { fiche, decrireFait } from '../domaine/consigne';
import { SBrouillon, SDiapos, STYLES_IDS } from '../domaine/schemas';
import { ajouterInspiration, authentifier, limiteur, type Appli } from './app';
import { alea, egal, empreinte, imagesDe, Souci, versBase64, type Compte, type Env } from './env';
import * as S from './service';

const texte = (t: string) => ({ content: [{ type: 'text' as const, text: t }] });
const rapport = (c: Contenu) => [
  `Contenu ${c.id}, statut ${c.statut}${c.prevuLe ? `, prévu le ${c.prevuLe}` : ''}.`,
  `Garde-fou : ${c.verif.etat}.`,
  ...c.verif.points.map((p) => `- ${p.gravite} (${typeof p.ou === 'number' ? `diapo ${p.ou + 1}` : p.ou}) : ${p.message}`),
  c.verif.etat === 'rouge' ? 'Corrige les points bloquants avec modifier_contenu.' : '',
].filter(Boolean).join('\n');

/** Un serveur par requête : aucun état à garder entre deux appels. */
export function serveurMcp(env: Env, compte: Compte): McpServer {
  const s = new McpServer({ name: 'tambour', version: '1.0.0', websiteUrl: env.url }, {
    instructions: 'Tambour transforme ce que l’utilisateur livre en vidéos et carrousels, puis les publie. Commence par lire_projet. N’écris que ce que les faits prouvent : le garde-fou bloque les chiffres et les avis sans source. Réponds dans la langue du projet.',
  });
  const projets = () => env.stock.lister<Projet>('projets', compte.id);
  const projet = (id?: string): Projet => {
    const l = projets();
    const p = id ? l.find((x) => x.id === id || x.slug === id) : l[0];
    if (!p) throw new Error(l.length ? `Projet introuvable. Projets : ${l.map((x) => x.slug).join(', ')}` : 'Aucun projet. Crée-le d’abord dans Tambour.');
    return p;
  };
  const contenu = (p: Projet, id: string) => {
    const c = env.stock.lire<Contenu>('contenus', id);
    if (c?.projetId !== p.id) throw new Error('Contenu introuvable.');
    return c;
  };
  const P = { projet: z.string().optional().describe('Identifiant du projet. Inutile s’il n’y en a qu’un.') };
  const lecture = { readOnlyHint: true, openWorldHint: false };
  const ecriture = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

  s.registerTool('lire_projet', { title: 'Lire le projet', description: 'Fiche du produit, faits disponibles, créneaux à écrire, formules et règles. À appeler en premier.', inputSchema: P, annotations: lecture }, async ({ projet: id }) => {
    const p = projet(id);
    const e = S.etat(env, p);
    return texte([
      fiche(p),
      `Faits :\n${e.faits.filter((f) => !f.archive).slice(0, 40).map(decrireFait).join('\n') || 'aucun'}`,
      `À écrire :\n${e.briefs.map((b) => `- brief ${b.id} pour le ${b.pourLe} : formule ${b.formule}, format ${b.format}, fait ${b.faitId}`).join('\n') || 'rien en attente'}`,
      `Résultats : ${e.conclusion}`,
      `Formules :\n${Object.entries(FORMULES).map(([k, f]) => `- ${k} : ${f.resume} (ex. « ${f.exemple} »)`).join('\n')}`,
      e.inspirations.length ? `Accroches repérées (reprends la mécanique, jamais les mots) :\n${e.inspirations.slice(0, 8).map((i) => `- ${i.accroche} (${i.formule})`).join('\n')}` : '',
      `Déjà publié ou prévu :\n${e.contenus.slice(0, 12).map((c) => `- ${titreDe(c.diapos)}`).join('\n') || 'rien'}`,
      `Règles :\n${REGLES.map((r) => `- ${r}`).join('\n')}`,
      `Diapos : ${GENRES_DIAPO}`,
    ].filter(Boolean).join('\n\n'));
  });

  s.registerTool('ajouter_faits', { title: 'Ajouter des faits', description: 'Enregistre ce que l’utilisateur vient de livrer, un avis reçu ou un chiffre mesuré. Une ligne par fait. N’invente rien : uniquement ce que l’utilisateur ou son dépôt atteste.', inputSchema: { ...P, texte: z.string().min(4).max(8000) }, annotations: ecriture }, async ({ projet: id, texte: t }) => {
    const crees = S.ajouterFaits(env, projet(id), lireTexte(t, env.maintenant().toISOString()).map((f) => ({ ...f, source: { ...f.source, genre: 'ia' as const } })));
    return texte(crees.length ? `Ajouté :\n${crees.map(decrireFait).join('\n')}` : 'Rien de nouveau : ces faits existent déjà ou sont purement techniques.');
  });

  s.registerTool('ecrire_contenu', { title: 'Écrire un contenu', description: 'Dépose une vidéo, un diaporama ou un carrousel. Rend le rapport du garde-fou. Passe « brief » pour remplir un créneau en attente.', inputSchema: { ...P, brief: z.string().optional(), prevu_le: z.iso.datetime().optional(), formule: SBrouillon.shape.formule, format: z.enum(['video', 'diapos', 'carrousel']), style: z.enum(STYLES_IDS).optional(), diapos: SDiapos.min(3), legende: SBrouillon.shape.legende, faits: z.array(z.string()).min(1).max(10).describe('Identifiants des faits utilisés') }, annotations: ecriture }, async ({ projet: id, brief, prevu_le, ...b }) => {
    const p = projet(id);
    return texte(rapport(S.importer(env, p, b, { brief, prevuLe: prevu_le })));
  });

  s.registerTool('modifier_contenu', { title: 'Modifier un contenu', description: 'Remplace les diapos ou la légende, puis repasse le garde-fou.', inputSchema: { ...P, contenu: z.string(), diapos: SDiapos.min(3).optional(), legende: z.string().max(2200).optional(), style: z.enum(STYLES_IDS).optional() }, annotations: ecriture }, async ({ projet: id, contenu: c, ...m }) => {
    const p = projet(id);
    return texte(rapport(S.modifier(env, p, contenu(p, c), Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined)))));
  });

  s.registerTool('programmer_contenu', { title: 'Programmer un contenu', description: 'Programme la publication sur les réseaux de l’utilisateur. À n’utiliser que s’il le demande.', inputSchema: { ...P, contenu: z.string(), le: z.iso.datetime().optional().describe('Date UTC. Par défaut, le prochain créneau libre.') }, annotations: { ...ecriture, openWorldHint: true } }, async ({ projet: id, contenu: c, le }) => {
    const p = projet(id);
    return texte(rapport(S.valider(env, p, contenu(p, c), le)));
  });

  s.registerTool('voir_calendrier', { title: 'Voir le calendrier', description: 'Contenus prévus et créneaux libres des 14 prochains jours.', inputSchema: P, annotations: lecture }, async ({ projet: id }) => {
    const p = projet(id);
    const pris = S.contenusDe(env, p.id).filter((c) => c.prevuLe && c.statut !== 'ecarte');
    const l = creneaux(p.cadence, p.fuseau, env.maintenant(), 14).map((x) => {
      const c = pris.find((y) => y.prevuLe === x.date.toISOString());
      return `- ${x.date.toISOString()} : ${c ? `${titreDe(c.diapos)} (${c.id}, ${c.statut})` : 'libre'}`;
    });
    return texte(l.join('\n') || 'Aucun créneau allumé.');
  });

  s.registerTool('voir_resultats', { title: 'Voir les résultats', description: 'Visites, inscriptions et ventes ramenées par chaque contenu, et ce que Tambour en conclut.', inputSchema: { ...P, jours: z.number().int().min(7).max(90).default(28) }, annotations: lecture }, async ({ projet: id, jours }) => {
    const e = S.etat(env, projet(id), jours);
    const t = e.bilan.total;
    return texte([`${jours} jours : ${t.visites + t.bio} visites, ${t.inscriptions} inscriptions, ${t.ventes} ventes, ${(t.montant / 100).toFixed(2)} encaissés.`, e.conclusion, ...e.bilan.contenus.slice(0, 15).map((x) => {
      const c = e.contenus.find((y) => y.id === x.id)!;
      return `- ${titreDe(c.diapos)} (${c.formule}, ${c.style}) : ${x.resultat.visites + x.resultat.bio} visites, ${x.resultat.inscriptions} inscriptions, ${x.resultat.ventes} ventes`;
    })].join('\n'));
  });

  s.registerTool('ajouter_inspiration', { title: 'Garder une inspiration', description: 'Garde une vidéo qui marche dans la niche. Relève l’accroche et les vues que tu as réellement lues, jamais une estimation.', inputSchema: { ...P, lien: z.url().max(400), accroche: z.string().min(3).max(240), vues: z.number().int().optional(), habitude: z.number().int().optional().describe('Vues habituelles du compte'), note: z.string().max(400).optional() }, annotations: ecriture }, async ({ projet: id, ...d }) => {
    const reseau = reseauDuLien(d.lien);
    if (!reseau) throw new Error('Lien de réseau social attendu.');
    const i = ajouterInspiration(env, projet(id), { ...d, reseau, origine: 'ia' });
    return texte(`Gardée, formule reconnue : ${FORMULES[i.formule].nom}.`);
  });

  if (env.vignette) s.registerTool('apercu', { title: 'Voir une diapo', description: 'Image d’une diapo telle qu’elle sera publiée.', inputSchema: { ...P, contenu: z.string(), diapo: z.number().int().min(1).max(10).default(1) }, annotations: lecture }, async ({ projet: id, contenu: c, diapo }) => {
    const p = projet(id);
    const x = contenu(p, c);
    const f = await env.vignette!(scenarioDe(x, p, compte.offre), imagesDe(env, p), Math.min(diapo, x.diapos.length) - 1);
    return { content: [{ type: 'image' as const, data: versBase64(f.octets), mimeType: f.type }] };
  });

  s.registerPrompt('semaine', { title: 'Remplir ma semaine', description: 'Écrit tous les contenus en attente' }, () => ({ messages: [{ role: 'user', content: { type: 'text', text: 'Lis mon projet Tambour avec lire_projet. Pour chaque brief en attente, écris un contenu avec ecrire_contenu en respectant sa formule et son fait. Corrige tout point bloquant. Termine par un résumé d’une ligne par contenu, sans rien programmer.' } }] }));
  s.registerPrompt('livraison', { title: 'Annoncer ce que je viens de livrer', description: 'Du dépôt au contenu', argsSchema: { quoi: z.string().describe('Ce que tu viens de livrer') } }, ({ quoi }) => ({ messages: [{ role: 'user', content: { type: 'text', text: `Je viens de livrer : ${quoi}\n\nEnregistre-le avec ajouter_faits, puis écris une vidéo avec ecrire_contenu. Montre-moi la première diapo avec apercu et donne-moi le rapport du garde-fou.` } }] }));
  return s;
}

/* ---------- OAuth 2.1 : inscription dynamique et PKCE ---------- */

interface Client { id: string; nom: string; retours: string[] }
interface Code { id: string; compteId: string; clientId: string; retour: string; defi: string; ressource?: string; fin: string }
interface Jeton { id: string; compteId: string; clientId: string; genre: 'acces' | 'rafraichir'; famille: string; fin: string }

const retourAdmis = (u: string) => {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' || (x.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(x.hostname)) || /^(cursor|vscode):$/.test(x.protocol);
  } catch {
    return false;
  }
};
/** Les clients locaux changent de port à chaque lancement. */
const memeRetour = (inscrit: string, recu: string) => {
  if (inscrit === recu) return true;
  const [a, b] = [new URL(inscrit), new URL(recu)];
  return a.protocol === 'http:' && a.hostname === b.hostname && a.pathname === b.pathname && b.protocol === 'http:';
};
const html = (t: string) => t.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function creerMcp(env: Env): Appli {
  const app: Appli = new Hono();
  const frein = limiteur(60, 600_000);
  const ressource = `${env.url}/mcp`;
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id', 'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS', 'access-control-expose-headers': 'www-authenticate, mcp-session-id' };
  app.onError((e, c) => {
    if (e instanceof Souci) return c.json({ error: 'invalid_request', error_description: e.message }, e.statut);
    env.journal('mcp', e);
    return c.json({ error: 'server_error' }, 500);
  });

  for (const chemin of ['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp'])
    app.get(chemin, (c) => c.json({ resource: ressource, authorization_servers: [env.url], scopes_supported: ['tambour', 'offline_access'], bearer_methods_supported: ['header'], resource_name: 'Tambour' }, 200, cors));
  app.get('/.well-known/oauth-authorization-server', (c) => c.json({
    issuer: env.url, authorization_endpoint: `${env.url}/oauth/autoriser`, token_endpoint: `${env.url}/oauth/jeton`, registration_endpoint: `${env.url}/oauth/inscrire`, revocation_endpoint: `${env.url}/oauth/revoquer`,
    response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'], scopes_supported: ['tambour', 'offline_access'],
  }, 200, cors));
  for (const chemin of ['/mcp', '/oauth/*', '/.well-known/*']) app.options(chemin, (c) => c.body(null, 204, cors));

  app.post('/oauth/inscrire', async (c) => {
    frein(c.req.header('x-forwarded-for') ?? 'local');
    const d = z.object({ client_name: z.string().max(120).optional(), redirect_uris: z.array(z.string().max(400)).min(1).max(8) }).safeParse(await c.req.json().catch(() => null));
    if (!d.success || !d.data.redirect_uris.every(retourAdmis)) return c.json({ error: 'invalid_redirect_uri' }, 400, cors);
    const client: Client = { id: `cl_${alea(20)}`, nom: d.data.client_name ?? 'Application', retours: d.data.redirect_uris };
    env.stock.ecrire('oauth_clients', client);
    return c.json({ client_id: client.id, client_name: client.nom, redirect_uris: client.retours, token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], client_id_issued_at: Math.floor(env.maintenant().getTime() / 1000) }, 201, cors);
  });

  const demande = (q: Record<string, string | undefined>) => {
    const client = env.stock.lire<Client>('oauth_clients', q.client_id ?? '');
    if (!client || !q.redirect_uri || !retourAdmis(q.redirect_uri) || !client.retours.some((r) => memeRetour(r, q.redirect_uri!))) throw new Souci(400, 'Application inconnue ou adresse de retour non déclarée.');
    if (q.response_type !== 'code' || q.code_challenge_method !== 'S256' || !/^[\w-]{43}$/.test(q.code_challenge ?? '')) throw new Souci(400, 'Demande incomplète : PKCE S256 est obligatoire.');
    if (q.resource && q.resource.replace(/\/$/, '') !== ressource) throw new Souci(400, 'Ressource inconnue.');
    return client;
  };

  app.get('/oauth/autoriser', async (c) => {
    const q: Record<string, string> = c.req.query() as Record<string, string>;
    const client = demande(q);
    const compte = await authentifier(env, c);
    c.header('cache-control', 'no-store');
    if (!compte) return c.redirect(`/app#connexion-${encodeURIComponent(c.req.url.slice(new URL(c.req.url).origin.length))}`, 302);
    const champs = Object.entries(q).map(([k, v]) => `<input type="hidden" name="${html(k)}" value="${html(v)}">`).join('');
    return c.html(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Autoriser ${html(client.nom)} · Tambour</title><style>
body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#cfe1ff;color:#14131a;font:500 17px/1.5 system-ui,sans-serif;padding:20px;box-sizing:border-box}main{background:#fff;border-radius:14px;padding:32px;max-width:440px}h1{font-size:26px;line-height:1.15;margin:0 0 14px;font-weight:800}p{margin:0 0 12px;color:#4b4955}form{display:flex;gap:10px;margin-top:24px}button{flex:1;min-height:48px;border-radius:10px;border:0;font:inherit;font-weight:700;cursor:pointer;background:#e4e3ea;color:#14131a}button[value=oui]{background:#ff4b24}button:focus-visible{outline:3px solid #14131a;outline-offset:3px}b{color:#14131a;overflow-wrap:anywhere}</style>
<main><h1>${html(client.nom)} veut écrire pour toi</h1><p>Cette application pourra lire tes projets, ajouter des faits, écrire et programmer des contenus. Elle ne verra ni ton mot de passe, ni les accès à tes réseaux.</p><p>Compte : <b>${html(compte.email)}</b><br>Retour vers : <b>${html(new URL(q.redirect_uri!).host || q.redirect_uri!)}</b></p><form method="post" action="/oauth/autoriser">${champs}<button name="accord" value="non">Refuser</button><button name="accord" value="oui">Autoriser</button></form></main></html>`, 200, { 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'", 'x-frame-options': 'DENY' });
  });

  app.post('/oauth/autoriser', async (c) => {
    if (c.req.header('origin') !== new URL(env.url).origin) throw new Souci(403, 'Origine refusée.');
    const q = Object.fromEntries([...(await c.req.formData())].map(([k, v]) => [k, String(v)]));
    const client = demande(q);
    const compte = await authentifier(env, c);
    if (!compte) throw new Souci(401, 'Connecte-toi pour continuer.');
    const retour = new URL(q.redirect_uri!);
    if (q.state) retour.searchParams.set('state', q.state);
    if (q.accord !== 'oui') retour.searchParams.set('error', 'access_denied');
    else {
      const code = alea(40);
      env.stock.ecrire('oauth_codes', { id: await empreinte(code), compteId: compte.id, clientId: client.id, retour: q.redirect_uri!, defi: q.code_challenge!, fin: new Date(env.maintenant().getTime() + 300_000).toISOString() } satisfies Code, compte.id);
      retour.searchParams.set('code', code);
    }
    retour.searchParams.set('iss', env.url);
    return c.redirect(retour.href, 302);
  });

  const delivrer = async (compteId: string, clientId: string, famille: string) => {
    const [acces, rafraichir] = [`ta_${alea(40)}`, `tr_${alea(44)}`];
    const t = env.maintenant().getTime();
    env.stock.ecrire('oauth_jetons', { id: await empreinte(acces), compteId, clientId, genre: 'acces', famille, fin: new Date(t + 3600_000).toISOString() } satisfies Jeton, compteId);
    env.stock.ecrire('oauth_jetons', { id: await empreinte(rafraichir), compteId, clientId, genre: 'rafraichir', famille, fin: new Date(t + 60 * 86_400_000).toISOString() } satisfies Jeton, compteId);
    return { access_token: acces, token_type: 'Bearer', expires_in: 3600, refresh_token: rafraichir, scope: 'tambour offline_access' };
  };

  app.post('/oauth/jeton', async (c) => {
    frein(`j:${c.req.header('x-forwarded-for') ?? 'local'}`);
    const d = Object.fromEntries(new URLSearchParams(await c.req.text()));
    const iso = env.maintenant().toISOString();
    const non = (error: string) => c.json({ error }, 400, { ...cors, 'cache-control': 'no-store' });
    if (d.grant_type === 'authorization_code') {
      const id = await empreinte(d.code ?? '');
      const code = env.stock.lire<Code>('oauth_codes', id);
      env.stock.supprimer('oauth_codes', id);
      const defi = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(d.code_verifier ?? ''))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      if (!code || code.fin < iso || code.clientId !== d.client_id || code.retour !== d.redirect_uri || !egal(defi, code.defi)) return non('invalid_grant');
      return c.json(await delivrer(code.compteId, code.clientId, alea(16)), 200, { ...cors, 'cache-control': 'no-store' });
    }
    if (d.grant_type === 'refresh_token') {
      const id = await empreinte(d.refresh_token ?? '');
      const j = env.stock.lire<Jeton & { use?: boolean }>('oauth_jetons', id);
      if (!j || j.genre !== 'rafraichir' || j.fin < iso || (d.client_id && d.client_id !== j.clientId)) return non('invalid_grant');
      if (j.use) {
        /** Jeton déjà utilisé : il a fuité. On coupe toute la famille. */
        for (const x of env.stock.lister<Jeton>('oauth_jetons', j.compteId)) if (x.famille === j.famille) env.stock.supprimer('oauth_jetons', x.id);
        return non('invalid_grant');
      }
      env.stock.ecrire('oauth_jetons', { ...j, use: true }, j.compteId);
      return c.json(await delivrer(j.compteId, j.clientId, j.famille), 200, { ...cors, 'cache-control': 'no-store' });
    }
    return non('unsupported_grant_type');
  });

  app.post('/oauth/revoquer', async (c) => {
    const d = Object.fromEntries(new URLSearchParams(await c.req.text()));
    const j = env.stock.lire<Jeton>('oauth_jetons', await empreinte(d.token ?? ''));
    if (j) for (const x of env.stock.lister<Jeton>('oauth_jetons', j.compteId)) if (x.famille === j.famille) env.stock.supprimer('oauth_jetons', x.id);
    return c.body(null, 200, cors);
  });

  app.all('/mcp', async (c) => {
    const porteur = /^Bearer (\S+)$/.exec(c.req.header('authorization') ?? '')?.[1] ?? '';
    let compte: Compte | null = null;
    if (porteur.startsWith('ta_')) {
      const j = env.stock.lire<Jeton>('oauth_jetons', await empreinte(porteur));
      if (j?.genre === 'acces' && j.fin > env.maintenant().toISOString()) compte = env.stock.lire<Compte>('comptes', j.compteId);
    } else if (porteur.startsWith('tb_')) compte = await authentifier(env, c);
    if (!compte) return c.json({ jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Autorisation requise' } }, 401, { ...cors, 'www-authenticate': `Bearer resource_metadata="${env.url}/.well-known/oauth-protected-resource/mcp"${porteur ? ', error="invalid_token"' : ''}, scope="tambour"` });
    if (c.req.method !== 'POST') return c.json({ jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Méthode non prise en charge' } }, 405, { ...cors, allow: 'POST' });
    const s = serveurMcp(env, compte);
    const t = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
    await s.connect(t);
    const r = await t.handleRequest(c.req.raw);
    for (const [k, v] of Object.entries(cors)) r.headers.set(k, v);
    return r;
  });
  return app;
}

/** Ménage quotidien : sessions, codes et jetons périmés. */
export function menage(env: Env) {
  const iso = env.maintenant().toISOString();
  for (const t of ['sessions', 'oauth_codes', 'oauth_jetons', 'reinitialisations'] as const) for (const x of env.stock.lister<{ id: string; fin: string }>(t)) if (x.fin < iso) env.stock.supprimer(t, x.id);
}
