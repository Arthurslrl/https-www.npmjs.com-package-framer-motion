import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import {
  CADENCE_DEPART, lireAvisApple, lireCommit, lireFicheApple, lireReponse, lireTexte, lireVersion, PLAFOND, reconnaitre, reseauDuLien, auteurDuLien, scenarioDe, slug, titreDe,
  type Connexion, type Contenu, type Fait, type FaitBrut, type GenreConnexion, type Inspiration, type Projet, type Publication,
} from '../domaine';
import { erreurLisible, FORMATS, SBrouillon, SCadence, SDiapos, SFait, SInspiration, SONS_IDS, SProjet, STYLES_IDS } from '../domaine/schemas';
import { IDS_FORMULES } from '../domaine/formules';
import { CONNECTEURS, reseauxChoisis, tester } from './connecteurs';
import { alea, deBase64, egal, empreinte, hmac, Souci, versBase64, type Compte, type Env, type Media } from './env';
import * as S from './service';

export type Variables = { compte: Compte; parCle: boolean };
export type Appli = Hono<{ Variables: Variables }>;
type Ctx = Context<{ Variables: Variables }>;

const NB_PROJETS: Record<Compte['offre'], number> = { gratuit: 1, solo: 3, studio: 15 };
const texteLibre = z.string().trim().min(1, 'Écris quelque chose d’abord.').max(20_000);

export async function lireCorps<T extends z.ZodType>(c: Ctx, schema: T): Promise<z.output<T>> {
  const brut = await c.req.json().catch(() => {
    throw new Souci(400, 'Requête illisible.');
  });
  const lu = schema.safeParse(brut);
  if (!lu.success) throw new Souci(422, erreurLisible(lu.error));
  return lu.data;
}

/** Limite simple par clé, en mémoire. */
export function limiteur(max: number, fenetre: number) {
  const vus = new Map<string, { n: number; fin: number }>();
  return (cle: string) => {
    const t = Date.now();
    if (vus.size > 20_000) for (const [k, v] of vus) if (v.fin < t) vus.delete(k);
    const v = vus.get(cle);
    if (!v || v.fin < t) return void vus.set(cle, { n: 1, fin: t + fenetre });
    if (++v.n > max) throw new Souci(429, 'Trop d’essais. Réessaie dans quelques minutes.');
  };
}

const ROBOTS = /bot|crawl|spider|preview|facebookexternalhit|slurp|whatsapp|telegram|curl|wget|python|headless|monitor/i;

export function creerApi(env: Env): Appli {
  const app: Appli = new Hono();
  const freinSuivi = limiteur(60, 60_000);
  const freinImport = limiteur(30, 600_000);
  const visites = new Map<string, number>();

  app.onError((e, c) => {
    if (e instanceof Souci) return c.json({ erreur: e.message }, e.statut);
    env.journal('requête', e);
    return c.json({ erreur: 'Quelque chose a cassé de notre côté. Réessaie.' }, 500);
  });
  app.use('/api/*', bodyLimit({ maxSize: 6 * 1024 * 1024, onError: (c) => c.json({ erreur: 'Fichier trop lourd (6 Mo au plus).' }, 413) }));

  const projetDe = (c: Ctx): Projet => {
    const p = env.stock.lire<Projet>('projets', c.req.param('p')!);
    if (!p || p.compteId !== c.get('compte').id) throw new Souci(404, 'Projet introuvable.');
    return p;
  };
  const dans = <T extends { projetId: string }>(c: Ctx, table: 'faits' | 'contenus' | 'connexions' | 'inspirations' | 'publications', p: Projet, param = 'id'): T => {
    const x = env.stock.lire<T>(table, c.req.param(param)!);
    if (!x || x.projetId !== p.id) throw new Souci(404, 'Introuvable.');
    return x;
  };

  /* ---------- Liens suivis et page de partage : publics ---------- */

  const unique = (c: Ctx, cle: string) => {
    const agent = c.req.header('user-agent') ?? '';
    if (!agent || ROBOTS.test(agent)) return false;
    const jour = env.maintenant().toISOString().slice(0, 10);
    const id = `${jour}|${cle}|${c.req.header('x-forwarded-for')?.split(',').pop()?.trim() ?? ''}|${agent}`;
    if (visites.size > 50_000) visites.clear();
    if (visites.has(id)) return false;
    visites.set(id, 1);
    return true;
  };
  const versSite = (c: Ctx, p: Projet, contenu: Contenu | null) => {
    let u: URL;
    try {
      u = new URL(/^https?:\/\//.test(p.url) ? p.url : `https://${p.url}`);
    } catch {
      return c.redirect('/', 302);
    }
    if (contenu) {
      u.searchParams.set('tb', contenu.code);
      u.searchParams.set('utm_source', 'tambour');
      u.searchParams.set('utm_content', contenu.code);
    }
    c.header('cache-control', 'no-store');
    return c.redirect(u.href, 302);
  };

  app.get('/l/:code', (c) => {
    const contenu = env.stock.trouver<Contenu>('contenus', c.req.param('code'));
    const p = contenu && env.stock.lire<Projet>('projets', contenu.projetId);
    if (!contenu || !p) return c.redirect('/', 302);
    if (unique(c, contenu.code)) S.compter(env, contenu, { visites: 1 });
    return versSite(c, p, contenu);
  });

  /** Lien à mettre en bio : il attribue la visite au dernier contenu publié. */
  app.get('/bio/:slug', (c) => {
    const p = env.stock.trouver<Projet>('projets', c.req.param('slug'));
    if (!p) return c.redirect('/', 302);
    const dernier = S.contenusDe(env, p.id).filter((x) => x.publieLe).sort((a, b) => b.publieLe!.localeCompare(a.publieLe!))[0] ?? null;
    if (dernier && unique(c, `bio:${dernier.code}`)) S.compter(env, dernier, { bio: 1 });
    return versSite(c, p, dernier);
  });

  app.use('/api/suivi', async (c, next) => {
    c.header('access-control-allow-origin', '*');
    c.header('access-control-allow-headers', 'content-type');
    if (c.req.method === 'OPTIONS') return c.body(null, 204);
    await next();
  });
  app.post('/api/suivi', async (c) => {
    freinSuivi(c.req.header('x-forwarded-for') ?? 'local');
    const d = z.object({ c: z.string().max(12), e: z.literal('inscription'), id: z.string().max(80).optional() }).safeParse(JSON.parse(await c.req.text().catch(() => '') || '{}'));
    if (!d.success) throw new Souci(422, 'Évènement inconnu.');
    const contenu = env.stock.trouver<Contenu>('contenus', d.data.c);
    if (!contenu) return c.body(null, 204);
    if (d.data.id) {
      const cle = `s:${contenu.projetId}:${d.data.id}`;
      if (env.stock.lire('recus', cle)) return c.body(null, 204);
      env.stock.ecrire('recus', { id: cle, le: env.maintenant().toISOString() }, contenu.projetId);
    } else if (!unique(c, `inscription:${contenu.code}`)) return c.body(null, 204);
    S.compter(env, contenu, { inscriptions: 1 });
    return c.body(null, 204);
  });

  const envoiDe = (c: Ctx) => {
    const e = env.stock.lire<{ contenuId: string }>('envois', c.req.param('jeton')!);
    const contenu = e && env.stock.lire<Contenu>('contenus', e.contenuId);
    const p = contenu && env.stock.lire<Projet>('projets', contenu.projetId);
    if (!contenu || !p || contenu.statut === 'ecarte') throw new Souci(404, 'Ce lien n’est plus valable.');
    return { contenu, p };
  };
  app.get('/api/envoi/:jeton', (c) => {
    const { contenu, p } = envoiDe(c);
    const { offre } = S.compteDe(env, p);
    return c.json({ titre: titreDe(contenu.diapos), scenario: scenarioDe(contenu, p, offre), publie: contenu.statut === 'publie', legendes: S.legendes(env, p, contenu, [{ reseaux: ['tiktok', 'youtube', 'linkedin'] }]), lien: S.lienDe(env, contenu), bio: `${env.url}/bio/${p.slug}`, serveur: !!env.rendre });
  });
  app.get('/api/envoi/:jeton/fichier/:i', async (c) => {
    const { contenu, p } = envoiDe(c);
    return envoyerFichier(c, p, contenu, Number(c.req.param('i')));
  });
  app.get('/api/envoi/:jeton/media/:id', (c) => {
    const { p } = envoiDe(c);
    return servirMedia(c, p);
  });
  app.post('/api/envoi/:jeton/publie', (c) => {
    const { contenu, p } = envoiDe(c);
    return c.json({ statut: marquer(p, contenu).statut });
  });

  async function envoyerFichier(c: Ctx, p: Projet, contenu: Contenu, i: number) {
    const f = (await S.fichiersDe(env, p, contenu))[i];
    if (!f) throw new Souci(404, 'Fichier introuvable.');
    const nom = `${p.slug}-${contenu.code}${contenu.format === 'video' ? '' : `-${i + 1}`}.${f.type === 'video/mp4' ? 'mp4' : 'png'}`;
    return c.body(f.octets as Uint8Array<ArrayBuffer>, 200, { 'content-type': f.type, 'content-disposition': `attachment; filename="${nom}"`, 'cache-control': 'private, max-age=600' });
  }
  function servirMedia(c: Ctx, p: Projet) {
    const m = env.stock.lire<Media>('medias', c.req.param('id')!);
    if (!m || m.projetId !== p.id) throw new Souci(404, 'Image introuvable.');
    return c.body(deBase64(m.donnees), 200, { 'content-type': m.type, 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' });
  }
  /** L'utilisateur a publié lui-même. */
  function marquer(p: Projet, contenu: Contenu): Contenu {
    const iso = env.maintenant().toISOString();
    const pub = S.publicationsDe(env, p.id).find((x) => x.contenuId === contenu.id && x.reseau === 'telephone');
    env.stock.ecrire('publications', { ...(pub ?? { id: `p_${alea(10)}`, projetId: p.id, contenuId: contenu.id, connexionId: '', reseau: 'telephone', essais: 0 }), statut: 'publiee', majLe: iso } as Publication, p.id);
    return S.conclurePublication(env, contenu);
  }

  /* ---------- Crochets entrants ---------- */

  app.post('/crochets/github/:p', async (c) => {
    const p = env.stock.lire<Projet>('projets', c.req.param('p'));
    const secret = p && env.stock.lire<{ github: string }>('crochets', p.id)?.github;
    const corps = await c.req.text();
    if (!p || !secret || !egal(c.req.header('x-hub-signature-256') ?? '', `sha256=${await hmac(secret, corps)}`)) throw new Souci(401, 'Signature refusée.');
    return c.json({ faits: S.ajouterFaits(env, p, lireEvenementGithub(c.req.header('x-github-event') ?? '', JSON.parse(corps), env.maintenant().toISOString())).length });
  });

  app.post('/crochets/stripe/:p', async (c) => {
    const p = env.stock.lire<Projet>('projets', c.req.param('p'));
    const coffre = p && env.stock.lire<{ stripe?: string }>('crochets', p.id)?.stripe;
    const corps = await c.req.text();
    if (!p || !coffre || !(await signatureStripe(c.req.header('stripe-signature') ?? '', corps, await env.coffre.ouvrir(coffre), env.maintenant()))) throw new Souci(401, 'Signature refusée.');
    const e = JSON.parse(corps);
    const o = e.data?.object ?? {};
    const contenu = e.type === 'checkout.session.completed' && o.payment_status !== 'unpaid' ? env.stock.trouver<Contenu>('contenus', o.client_reference_id ?? o.metadata?.tb ?? '') : null;
    const cle = `stripe:${p.id}:${e.id}`;
    if (contenu?.projetId === p.id && !env.stock.lire('recus', cle)) {
      env.stock.ecrire('recus', { id: cle, le: env.maintenant().toISOString() }, p.id);
      S.compter(env, contenu, { ventes: 1, montant: Number(o.amount_total) || 0 });
    }
    return c.json({ recu: true });
  });

  /* ---------- À partir d'ici, il faut un compte ---------- */

  app.use('/api/*', async (c, next) => {
    if (env.compteFixe) {
      c.set('compte', env.compteFixe);
      c.set('parCle', false);
      return next();
    }
    const compte = await authentifier(env, c);
    if (!compte) throw new Souci(401, 'Connecte-toi pour continuer.');
    await next();
  });

  app.get('/api/moi', (c) => {
    const { motDePasse: _, ...compte } = c.get('compte');
    return c.json({ compte, projets: env.stock.lister<Projet>('projets', compte.id).map(({ id, nom, marque }) => ({ id, nom, marque })), serveur: env.mode === 'serveur', paiement: !!env.paiement, plafonds: PLAFOND, url: env.url });
  });

  app.post('/api/projets', async (c) => {
    const compte = c.get('compte');
    if (env.stock.lister('projets', compte.id).length >= NB_PROJETS[compte.offre]) throw new Souci(402, `Ton offre comprend ${NB_PROJETS[compte.offre]} projet${NB_PROJETS[compte.offre] > 1 ? 's' : ''}.`);
    const d = await lireCorps(c, SProjet.partial({ cadence: true, styles: true }));
    const id = `t_${alea(12)}`;
    let nom = slug(d.nom);
    while (env.stock.trouver('projets', nom)) nom = `${slug(d.nom).slice(0, 34)}-${alea(4)}`;
    const p = { ...d, cadence: d.cadence ?? CADENCE_DEPART, styles: d.styles ?? ['affiche', 'direct', 'blocs'], id, slug: nom, compteId: compte.id, creeLe: env.maintenant().toISOString() } as Projet;
    env.stock.ecrire('projets', p, compte.id, nom);
    env.stock.ecrire('crochets', { id, github: alea(32) }, id);
    env.stock.ecrire('connexions', { id: `x_${alea(10)}`, projetId: id, genre: 'telephone', libelle: 'Partage depuis ton téléphone', reseaux: ['telephone'], reglages: {}, creeLe: p.creeLe } satisfies Connexion, id);
    return c.json(p, 201);
  });

  app.get('/api/projets/:p/etat', (c) => c.json(S.etat(env, projetDe(c), Math.min(90, Math.max(7, Number(c.req.query('periode')) || 28)))));

  app.patch('/api/projets/:p', async (c) => {
    const p = projetDe(c);
    /** `partial` garde les valeurs par défaut : on ne retient que ce qui a été envoyé. */
    const recu = (await c.req.raw.clone().json().catch(() => ({}))) as object;
    const d = await lireCorps(c, SProjet.partial());
    const net = Object.fromEntries(Object.entries(d).filter(([k]) => k in recu));
    if (d.cadence && 'cadence' in recu) verifierPlafond(c.get('compte'), d.cadence.pads.length);
    return c.json(env.stock.ecrire('projets', { ...p, ...net } as Projet, p.compteId, p.slug));
  });

  app.delete('/api/projets/:p', (c) => {
    supprimerProjet(env, projetDe(c));
    return c.json({ ok: true });
  });

  app.put('/api/projets/:p/cadence', async (c) => {
    const p = projetDe(c);
    const cadence = await lireCorps(c, SCadence);
    verifierPlafond(c.get('compte'), cadence.pads.length);
    env.stock.ecrire('projets', { ...p, cadence } satisfies Projet, p.compteId, p.slug);
    return c.json(cadence);
  });
  const verifierPlafond = (compte: Compte, n: number) => {
    if (n > PLAFOND[compte.offre]) throw new Souci(402, `Ton offre comprend ${PLAFOND[compte.offre]} publications par semaine.`);
  };

  app.post('/api/projets/:p/remplir', async (c) => {
    const p = projetDe(c);
    const r = S.remplir(env, p, 7);
    if (!r.contenus.length && !r.briefs.length) throw new Souci(422, r.manque === 'faits' ? 'Il manque de la matière. Ajoute une nouveauté, un avis ou un chiffre.' : r.manque === 'pads' ? 'Allume au moins un créneau.' : 'Ta semaine est déjà pleine.');
    return c.json({ contenus: r.contenus.length, briefs: r.briefs.length, manque: r.manque });
  });

  /* Faits */

  app.post('/api/projets/:p/faits', async (c) => {
    const p = projetDe(c);
    const d = await lireCorps(c, z.union([z.object({ texte: texteLibre }), z.object({ faits: z.array(SFait).min(1).max(100) })]));
    const iso = env.maintenant().toISOString();
    const bruts = 'texte' in d ? lireTexte(d.texte, iso) : d.faits.map((f) => ({ ...f, date: f.date ?? iso }) as FaitBrut);
    if (!bruts.length) throw new Souci(422, 'Rien d’utile à raconter là-dedans. Écris une nouveauté par ligne.');
    const crees = S.ajouterFaits(env, p, bruts);
    return c.json({ crees, deja: bruts.length - crees.length }, 201);
  });
  app.patch('/api/projets/:p/faits/:id', async (c) => {
    const p = projetDe(c);
    const f = dans<Fait>(c, 'faits', p);
    const d = await lireCorps(c, z.object({ type: SFait.shape.type, texte: SFait.shape.texte, detail: z.string().trim().max(400), force: z.union([z.literal(1), z.literal(2), z.literal(3)]), archive: z.boolean() }).partial());
    return c.json(env.stock.ecrire('faits', { ...f, ...d }, p.id));
  });
  app.delete('/api/projets/:p/faits/:id', (c) => {
    env.stock.supprimer('faits', dans<Fait>(c, 'faits', projetDe(c)).id);
    return c.json({ ok: true });
  });

  /* Imports */

  const enLigne = () => {
    if (env.mode === 'page') throw new Souci(503, 'Cet import a besoin du serveur Tambour. Ici, colle le texte à la place.');
  };
  app.post('/api/projets/:p/import/github', async (c) => {
    enLigne();
    freinImport(c.get('compte').id);
    const p = projetDe(c);
    const { depot } = await lireCorps(c, z.object({ depot: z.string().trim().max(200) }));
    const nom = /(?:github\.com[/:])?([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(depot)?.[1];
    if (!nom) throw new Souci(422, 'Dépôt attendu au format compte/projet.');
    const entetes = { accept: 'application/vnd.github+json', 'user-agent': 'tambour', ...(env.jetonGithub ? { authorization: `Bearer ${env.jetonGithub}` } : {}) };
    const [versions, commits] = await Promise.all(['releases?per_page=8', 'commits?per_page=60'].map((x) => env.appeler(`https://api.github.com/repos/${nom}/${x}`, { headers: entetes })));
    if (commits!.status === 404) throw new Souci(404, 'Dépôt introuvable ou privé. Pour un dépôt privé, utilise le webhook.');
    if (!commits!.ok) throw new Souci(502, 'GitHub ne répond pas pour l’instant.');
    const depuisVersions = versions!.ok ? ((await versions!.json()) as any[]).flatMap((v) => lireVersion({ nom: v.name || v.tag_name, corps: v.body ?? '', url: v.html_url, date: v.published_at ?? v.created_at })) : [];
    const depuisCommits = ((await commits!.json()) as any[]).flatMap((x) => versFait(x.commit?.message ?? '', x.commit?.committer?.date, x.html_url));
    const crees = S.ajouterFaits(env, p, [...depuisVersions, ...depuisCommits].slice(0, 40));
    env.stock.ecrire('projets', { ...p, depot: nom } satisfies Projet, p.compteId, p.slug);
    return c.json({ crees: crees.length });
  });

  app.post('/api/projets/:p/import/appstore', async (c) => {
    enLigne();
    freinImport(c.get('compte').id);
    const p = projetDe(c);
    const { lien } = await lireCorps(c, z.object({ lien: z.string().trim().max(300) }));
    const id = /id(\d{5,14})/.exec(lien)?.[1] ?? /^\d{5,14}$/.exec(lien)?.[0];
    const pays = /apps\.apple\.com\/([a-z]{2})\//.exec(lien)?.[1] ?? (p.langue === 'fr' ? 'fr' : 'us');
    if (!id) throw new Souci(422, 'Colle l’adresse de ta fiche App Store.');
    const [fiche, avis] = await Promise.all([env.appeler(`https://itunes.apple.com/lookup?id=${id}&country=${pays}`), env.appeler(`https://itunes.apple.com/${pays}/rss/customerreviews/page=1/id=${id}/sortby=mostrecent/json`)]);
    const trouve = fiche.ok ? ((await fiche.json()) as any).results?.[0] : null;
    if (!trouve) throw new Souci(404, 'Application introuvable dans cette boutique.');
    const lue = lireFicheApple(trouve);
    const crees = S.ajouterFaits(env, p, [...lue.faits, ...(avis.ok ? lireAvisApple((await avis.json()) as any) : [])].slice(0, 40));
    env.stock.ecrire('projets', { ...p, appStore: { id, pays } } satisfies Projet, p.compteId, p.slug);
    return c.json({ crees: crees.length });
  });

  app.post('/api/import/site', async (c) => {
    enLigne();
    freinImport(c.get('compte').id);
    const { url } = await lireCorps(c, z.object({ url: z.string().trim().min(4).max(300) }));
    const adresse = /^https?:\/\//.test(url) ? url : `https://${url}`;
    const r = await env.appelerInconnu(adresse, { headers: { accept: 'text/html' } });
    if (!r.ok) throw new Souci(502, `Ton site répond ${r.status}.`);
    return c.json(lireSite((await r.text()).slice(0, 600_000), adresse));
  });

  /* Images */

  app.post('/api/projets/:p/medias', async (c) => {
    const p = projetDe(c);
    const d = await lireCorps(c, z.object({ donnees: z.string().max(3_000_000).regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/, 'Image PNG, JPEG ou WebP attendue.') }));
    if (env.stock.lister('medias', p.id).length >= 24) throw new Souci(409, 'Trop d’images. Supprimes-en une d’abord.');
    const [tete, donnees] = d.donnees.split(',') as [string, string];
    const m: Media = { id: `m_${alea(12)}`, projetId: p.id, type: tete.slice(5, -7), donnees };
    env.stock.ecrire('medias', m, p.id);
    return c.json({ id: m.id }, 201);
  });
  app.get('/api/projets/:p/medias/:id', (c) => servirMedia(c, projetDe(c)));

  /* Contenus */

  const SForme = z.object({ formule: z.enum(IDS_FORMULES as [string, ...string[]]), format: z.enum(FORMATS), style: z.enum(STYLES_IDS) }).partial();
  app.post('/api/projets/:p/contenus', async (c) => {
    const p = projetDe(c);
    const d = await lireCorps(c, SForme.extend({ faitId: z.string(), prevuLe: z.iso.datetime().optional() }));
    const f = env.stock.lire<Fait>('faits', d.faitId);
    if (f?.projetId !== p.id) throw new Souci(404, 'Fait introuvable.');
    return c.json(S.composer(env, p, f, { ...d, formule: d.formule as Contenu['formule'], graine: alea(4) }), 201);
  });
  app.post('/api/projets/:p/consigne', async (c) => {
    const p = projetDe(c);
    const d = await lireCorps(c, z.object({ faits: z.array(z.string()).min(1).max(10), formule: z.enum(IDS_FORMULES as [string, ...string[]]), format: z.enum(FORMATS).default('video') }));
    const faits = S.faitsDe(env, p.id).filter((f) => d.faits.includes(f.id));
    if (!faits.length) throw new Souci(404, 'Fait introuvable.');
    return c.json({ consigne: S.consignePour(env, p, faits, d.formule as Contenu['formule'], d.format) });
  });
  app.post('/api/projets/:p/contenus/importer', async (c) => {
    const p = projetDe(c);
    const d = await lireCorps(c, z.object({ texte: texteLibre.optional(), brouillon: z.unknown().optional(), brief: z.string().optional(), prevuLe: z.iso.datetime().optional() }));
    const lu = d.texte ? lireReponse(d.texte) : (() => {
      const r = SBrouillon.safeParse(d.brouillon);
      return r.success ? { brouillon: r.data } : { erreur: erreurLisible(r.error) };
    })();
    if ('erreur' in lu) throw new Souci(422, lu.erreur);
    return c.json(S.importer(env, p, lu.brouillon, d), 201);
  });
  app.patch('/api/projets/:p/contenus/:id', async (c) => {
    const p = projetDe(c);
    const d = await lireCorps(c, z.object({ diapos: SDiapos, legende: z.string().max(2200), style: z.enum(STYLES_IDS), son: z.enum(SONS_IDS), format: z.enum(FORMATS), faits: z.array(z.string()).max(12), assumes: z.array(z.string()).max(60), prevuLe: z.iso.datetime() }).partial());
    return c.json(S.modifier(env, p, dans<Contenu>(c, 'contenus', p), d as Partial<Contenu>));
  });
  app.post('/api/projets/:p/contenus/:id/valider', async (c) => {
    const p = projetDe(c);
    const d = await lireCorps(c, z.object({ prevuLe: z.iso.datetime().optional() }));
    return c.json(S.valider(env, p, dans<Contenu>(c, 'contenus', p), d.prevuLe));
  });
  app.post('/api/projets/:p/contenus/:id/retirer', (c) => {
    const p = projetDe(c);
    const x = dans<Contenu>(c, 'contenus', p);
    if (x.statut === 'publie') throw new Souci(409, 'Déjà publié.');
    return c.json(env.stock.ecrire('contenus', { ...x, statut: 'a_valider' } satisfies Contenu, p.id, x.code));
  });
  app.post('/api/projets/:p/contenus/:id/variante', (c) => {
    const p = projetDe(c);
    const x = dans<Contenu>(c, 'contenus', p);
    const f = env.stock.lire<Fait>('faits', x.faits[0] ?? '');
    if (!f) throw new Souci(422, 'Ce contenu n’est plus rattaché à un fait.');
    const i = p.styles.indexOf(x.style);
    return c.json(S.composer(env, p, f, { formule: x.formule, format: x.format, style: p.styles[(i + 1) % p.styles.length], graine: alea(6) }), 201);
  });
  app.post('/api/projets/:p/contenus/:id/publier', async (c) => {
    const p = projetDe(c);
    const x = S.valider(env, p, dans<Contenu>(c, 'contenus', p));
    for (const pub of S.publicationsDe(env, p.id)) if (pub.contenuId === x.id && pub.statut === 'echec') env.stock.ecrire('publications', { ...pub, statut: 'attente', essais: 0, prochainEssai: '' }, p.id);
    return c.json(await S.publier(env, p, x));
  });
  app.post('/api/projets/:p/contenus/:id/publie', (c) => {
    const p = projetDe(c);
    return c.json(marquer(p, dans<Contenu>(c, 'contenus', p)));
  });
  app.get('/api/projets/:p/contenus/:id/partage', (c) => {
    const p = projetDe(c);
    const x = dans<Contenu>(c, 'contenus', p);
    return c.json({ page: S.pageEnvoi(env, x), lien: S.lienDe(env, x), bio: `${env.url}/bio/${p.slug}`, legendes: S.legendes(env, p, x, env.stock.lister<Connexion>('connexions', p.id)) });
  });
  app.get('/api/projets/:p/contenus/:id/fichier/:i', async (c) => {
    const p = projetDe(c);
    return envoyerFichier(c, p, dans<Contenu>(c, 'contenus', p), Number(c.req.param('i')));
  });
  app.delete('/api/projets/:p/contenus/:id', (c) => {
    const p = projetDe(c);
    const x = dans<Contenu>(c, 'contenus', p);
    if (x.statut === 'publie') throw new Souci(409, 'Un contenu publié reste dans tes résultats.');
    const { prevuLe: _, ...reste } = x;
    env.stock.ecrire('contenus', { ...reste, statut: 'ecarte' } satisfies Contenu, p.id, x.code);
    return c.json({ ok: true });
  });

  /* Sorties */

  app.post('/api/projets/:p/connexions', async (c) => {
    const p = projetDe(c);
    if (env.mode === 'page') throw new Souci(503, 'Les réseaux se branchent sur ton serveur Tambour. Ici, télécharge et partage le fichier.');
    const d = await lireCorps(c, z.object({ genre: z.enum(Object.keys(CONNECTEURS) as [GenreConnexion, ...GenreConnexion[]]), valeurs: z.record(z.string(), z.string().trim().max(500)) }));
    const fiche = CONNECTEURS[d.genre];
    const reglages: Record<string, string> = {};
    const secrets: Record<string, string> = {};
    for (const x of fiche.champs) {
      const v = d.valeurs[x.cle];
      if (!v) throw new Souci(422, `Il manque : ${x.libelle.toLowerCase()}.`);
      (x.secret ? secrets : reglages)[x.cle] = v;
    }
    if (env.stock.lister('connexions', p.id).length >= 12) throw new Souci(409, 'Douze sorties au plus par projet.');
    const t = await tester(env, d.genre, reglages, secrets);
    const connexion: Connexion = { id: `x_${alea(10)}`, projetId: p.id, genre: d.genre, libelle: t.libelle, reseaux: d.genre === 'uploadpost' ? reseauxChoisis(reglages.reseaux) : t.reseaux, reglages, ...(Object.keys(secrets).length ? { coffre: await env.coffre.fermer(JSON.stringify(secrets)) } : {}), creeLe: env.maintenant().toISOString() };
    env.stock.ecrire('connexions', connexion, p.id);
    const { coffre: _, ...publique } = connexion;
    return c.json(publique, 201);
  });
  app.delete('/api/projets/:p/connexions/:id', (c) => {
    env.stock.supprimer('connexions', dans<Connexion>(c, 'connexions', projetDe(c)).id);
    return c.json({ ok: true });
  });

  /* Veille */

  app.post('/api/projets/:p/inspirations', async (c) => {
    const p = projetDe(c);
    const d = await lireCorps(c, SInspiration);
    const reseau = reseauDuLien(d.lien);
    if (!reseau) throw new Souci(422, 'Colle l’adresse d’une vidéo TikTok, Instagram, YouTube, X, LinkedIn, Threads ou Bluesky.');
    if (env.stock.lister<Inspiration>('inspirations', p.id).some((x) => x.lien === d.lien)) throw new Souci(409, 'Tu suis déjà cette vidéo.');
    return c.json(ajouterInspiration(env, p, { ...d, reseau, origine: 'toi' }), 201);
  });
  app.delete('/api/projets/:p/inspirations/:id', (c) => {
    env.stock.supprimer('inspirations', dans<Inspiration>(c, 'inspirations', projetDe(c)).id);
    return c.json({ ok: true });
  });

  /* Crochets et clés */

  app.get('/api/projets/:p/crochets', (c) => {
    const p = projetDe(c);
    const x = env.stock.lire<{ github: string; stripe?: string }>('crochets', p.id);
    return c.json({ github: { adresse: `${env.url}/crochets/github/${p.id}`, secret: x?.github ?? '' }, stripe: { adresse: `${env.url}/crochets/stripe/${p.id}`, branche: !!x?.stripe }, snippet: `<script defer src="${env.url}/t.js"></script>`, bio: `${env.url}/bio/${p.slug}`, mcp: `${env.url}/mcp` });
  });
  app.put('/api/projets/:p/crochets/stripe', async (c) => {
    enLigne();
    const p = projetDe(c);
    const d = await lireCorps(c, z.object({ secret: z.string().trim().regex(/^whsec_\S{10,}$/, 'Le secret commence par whsec_') }));
    env.stock.ecrire('crochets', { ...env.stock.lire<{ id: string }>('crochets', p.id)!, stripe: await env.coffre.fermer(d.secret) }, p.id);
    return c.json({ ok: true });
  });

  app.get('/api/cles', (c) => c.json(env.stock.lister<any>('cles', c.get('compte').id).map(({ id, nom, creeLe, vueLe }) => ({ id, nom, creeLe, vueLe }))));
  app.post('/api/cles', async (c) => {
    enLigne();
    if (c.get('parCle')) throw new Souci(403, 'Une clé ne peut pas en créer une autre.');
    const compte = c.get('compte');
    const { nom } = await lireCorps(c, z.object({ nom: z.string().trim().min(1).max(40) }));
    if (env.stock.lister('cles', compte.id).length >= 10) throw new Souci(409, 'Dix clés au plus.');
    const cle = `tb_${alea(36)}`;
    env.stock.ecrire('cles', { id: `k_${alea(10)}`, compteId: compte.id, nom, creeLe: env.maintenant().toISOString() }, compte.id, await empreinte(cle));
    return c.json({ cle }, 201);
  });
  app.delete('/api/cles/:id', (c) => {
    const k = env.stock.lire<{ id: string; compteId: string }>('cles', c.req.param('id'));
    if (k?.compteId !== c.get('compte').id) throw new Souci(404, 'Clé introuvable.');
    env.stock.supprimer('cles', k.id);
    return c.json({ ok: true });
  });

  return app;
}

export function ajouterInspiration(env: Env, p: Projet, d: z.output<typeof SInspiration> & { reseau: Inspiration['reseau']; origine: Inspiration['origine'] }): Inspiration {
  const i = { ...d, id: `i_${alea(10)}`, projetId: p.id, auteur: d.auteur || auteurDuLien(d.lien), formule: reconnaitre(d.accroche), creeLe: env.maintenant().toISOString() } as Inspiration;
  return env.stock.ecrire('inspirations', i, p.id);
}

const TABLES_PROJET = ['faits', 'contenus', 'connexions', 'publications', 'compteurs', 'inspirations', 'briefs', 'medias', 'crochets', 'envois', 'recus'] as const;
export function supprimerProjet(env: Env, p: Projet): void {
  env.stock.ensemble(() => {
    for (const t of TABLES_PROJET) env.stock.vider(t, p.id);
    env.stock.supprimer('projets', p.id);
  });
}
export const exporterProjet = (env: Env, p: Projet) => ({ projet: p, ...Object.fromEntries(TABLES_PROJET.filter((t) => t !== 'crochets' && t !== 'connexions' && t !== 'envois').map((t) => [t, env.stock.lister(t, p.id)])) });

/** Session du navigateur ou clé d'API. */
export async function authentifier(env: Env, c: Ctx): Promise<Compte | null> {
  const porteur = /^Bearer (\S+)$/.exec(c.req.header('authorization') ?? '')?.[1];
  let id: string | undefined;
  if (porteur) {
    const k = porteur.startsWith('tb_') ? env.stock.trouver<{ id: string; compteId: string; vueLe?: string }>('cles', await empreinte(porteur)) : null;
    if (k) {
      const jour = env.maintenant().toISOString().slice(0, 10);
      if (k.vueLe !== jour) env.stock.ecrire('cles', { ...k, vueLe: jour }, k.compteId);
      id = k.compteId;
    }
  } else {
    const jeton = /(?:^|;\s*)(?:__Host-)?tb_session=([\w-]+)/.exec(c.req.header('cookie') ?? '')?.[1];
    const s = jeton ? env.stock.lire<{ compteId: string; fin: string }>('sessions', await empreinte(jeton)) : null;
    if (s && s.fin > env.maintenant().toISOString()) {
      const origine = c.req.header('origin');
      if (!['GET', 'HEAD'].includes(c.req.method) && origine && origine !== new URL(env.url).origin) throw new Souci(403, 'Origine refusée.');
      id = s.compteId;
    }
  }
  const compte = id ? env.stock.lire<Compte>('comptes', id) : null;
  if (!compte) return null;
  c.set('compte', compte);
  c.set('parCle', !!porteur);
  return compte;
}

export async function signatureStripe(entete: string, corps: string, secret: string, maintenant: Date): Promise<boolean> {
  const t = /(?:^|,)t=(\d+)/.exec(entete)?.[1];
  if (!t || Math.abs(maintenant.getTime() / 1000 - Number(t)) > 300) return false;
  const attendu = await hmac(secret, `${t}.${corps}`);
  return [...entete.matchAll(/v1=([0-9a-f]+)/g)].some((m) => egal(m[1]!, attendu));
}

function versFait(message: string, date?: string, url?: string): FaitBrut[] {
  const lu = lireCommit(message);
  return lu ? [{ type: 'livraison', texte: lu.texte, ...(lu.detail ? { detail: lu.detail } : {}), force: lu.force, date: date ?? new Date(0).toISOString(), source: { genre: 'github', brut: lu.brut, ...(url ? { url, ref: url.split('/').pop()!.slice(0, 7) } : {}) } }] : [];
}

export function lireEvenementGithub(genre: string, e: any, maintenant: string): FaitBrut[] {
  if (genre === 'release' && e.action === 'published') return lireVersion({ nom: e.release.name || e.release.tag_name, corps: e.release.body ?? '', url: e.release.html_url, date: e.release.published_at ?? maintenant });
  if (genre === 'push' && e.ref === `refs/heads/${e.repository?.default_branch}`) return (e.commits ?? []).flatMap((x: any) => versFait(x.message ?? '', new Date(x.timestamp ?? maintenant).toISOString(), x.url));
  return [];
}

const decoder = (t: string) => t.replace(/&(?:amp|#38);/g, '&').replace(/&(?:quot|#34);/g, '"').replace(/&(?:#0?39|apos|rsquo);/g, '’').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

export function lireSite(html: string, adresse: string) {
  const meta = (nom: string) => {
    const balise = new RegExp(`<meta[^>]+(?:name|property)=["']${nom}["'][^>]*>`, 'i').exec(html)?.[0];
    return decoder(/content=["']([^"']*)["']/i.exec(balise ?? '')?.[1] ?? '');
  };
  const titre = decoder(/<title[^>]*>([^<]*)/i.exec(html)?.[1] ?? '');
  const couleurs = new Map<string, number>();
  for (const m of html.matchAll(/#([0-9a-f]{6})\b/gi)) {
    const [r, v, b] = [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16)) as [number, number, number];
    if (Math.max(r, v, b) - Math.min(r, v, b) > 60) couleurs.set(`#${m[1]!.toUpperCase()}`, (couleurs.get(`#${m[1]!.toUpperCase()}`) ?? 0) + 1);
  }
  const theme = /^#[0-9a-f]{6}$/i.test(meta('theme-color')) ? meta('theme-color').toUpperCase() : null;
  const palette = [...new Set([...(theme ? [theme] : []), ...[...couleurs].sort((a, b) => b[1] - a[1]).map(([x]) => x)])].slice(0, 6);
  return { nom: (meta('og:site_name') || titre.split(/\s[|·–—:-]\s/)[0] || new URL(adresse).hostname).slice(0, 40), description: (meta('description') || meta('og:description')).slice(0, 240), titre: titre.slice(0, 140), palette, langue: /<html[^>]+lang=["']en/i.test(html) ? ('en' as const) : ('fr' as const) };
}

export { versBase64 };
