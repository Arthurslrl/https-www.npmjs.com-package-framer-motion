import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { PLAFOND, type OffreId, type Projet } from '../domaine';
import { authentifier, exporterProjet, limiteur, lireCorps, signatureStripe, supprimerProjet, type Appli, type Variables } from './app';
import { alea, empreinte, Souci, type Compte, type Env } from './env';

const DUREE_SESSION = 30 * 86_400_000;
const SEmail = z.email('Adresse e-mail invalide.').max(200).transform((x) => x.toLowerCase());
const SMotDePasse = z.string().min(10, 'Dix caractères au moins.').max(200);
type Ctx = Context<{ Variables: Variables }>;

export const adresseDe = (c: Ctx) => c.req.header('x-forwarded-for')?.split(',').pop()?.trim() || 'local';

async function ouvrirSession(env: Env, c: Ctx, compte: Compte) {
  const jeton = alea(40);
  env.stock.ecrire('sessions', { id: await empreinte(jeton), compteId: compte.id, fin: new Date(env.maintenant().getTime() + DUREE_SESSION).toISOString() }, compte.id);
  const sur = env.url.startsWith('https:');
  c.header('set-cookie', `${sur ? '__Host-' : ''}tb_session=${jeton}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DUREE_SESSION / 1000}${sur ? '; Secure' : ''}`);
}

export function supprimerCompte(env: Env, compte: Compte) {
  for (const p of env.stock.lister<Projet>('projets', compte.id)) supprimerProjet(env, p);
  for (const t of ['sessions', 'cles', 'oauth_jetons', 'oauth_codes', 'reinitialisations'] as const) env.stock.vider(t, compte.id);
  env.stock.supprimer('comptes', compte.id);
}

export function creerComptes(env: Env): Appli {
  const app: Appli = new Hono();
  const mdp = env.motDePasse!;
  const frein = limiteur(12, 600_000);
  const freinCompte = limiteur(10, 900_000);
  /** Comparé quand l'adresse est inconnue : le temps de réponse ne révèle pas quels comptes existent. */
  const leurre = mdp.hacher(alea(20));

  app.onError((e, c) => {
    if (e instanceof Souci) return c.json({ erreur: e.message }, e.statut);
    env.journal('compte', e);
    return c.json({ erreur: 'Quelque chose a cassé de notre côté. Réessaie.' }, 500);
  });
  app.use('/api/compte/*', bodyLimit({ maxSize: 20_000 }));
  app.use('/api/compte/*', async (c, next) => {
    const origine = c.req.header('origin');
    if (origine && origine !== new URL(env.url).origin) throw new Souci(403, 'Origine refusée.');
    await next();
  });

  app.post('/api/compte/inscription', async (c) => {
    frein(`i:${adresseDe(c)}`);
    const d = await lireCorps(c, z.object({ email: SEmail, motDePasse: SMotDePasse }));
    if (env.stock.trouver('comptes', d.email)) throw new Souci(409, 'Un compte existe déjà avec cette adresse. Connecte-toi.');
    const compte: Compte = { id: `u_${alea(12)}`, email: d.email, motDePasse: await mdp.hacher(d.motDePasse), offre: 'gratuit', creeLe: env.maintenant().toISOString() };
    env.stock.ecrire('comptes', compte, '', d.email);
    await ouvrirSession(env, c, compte);
    return c.json({ ok: true }, 201);
  });

  app.post('/api/compte/connexion', async (c) => {
    frein(`c:${adresseDe(c)}`);
    const d = await lireCorps(c, z.object({ email: SEmail, motDePasse: z.string().max(200) }));
    freinCompte(d.email);
    const compte = env.stock.trouver<Compte>('comptes', d.email);
    const bon = await mdp.verifier(d.motDePasse, compte?.motDePasse ?? (await leurre));
    if (!compte || !bon) throw new Souci(401, 'Adresse ou mot de passe incorrect.');
    await ouvrirSession(env, c, compte);
    return c.json({ ok: true });
  });

  app.post('/api/compte/deconnexion', async (c) => {
    const jeton = /tb_session=([\w-]+)/.exec(c.req.header('cookie') ?? '')?.[1];
    if (jeton) env.stock.supprimer('sessions', await empreinte(jeton));
    c.header('set-cookie', `${env.url.startsWith('https:') ? '__Host-' : ''}tb_session=; Path=/; HttpOnly; Max-Age=0${env.url.startsWith('https:') ? '; Secure' : ''}`);
    return c.json({ ok: true });
  });

  app.post('/api/compte/oubli', async (c) => {
    frein(`o:${adresseDe(c)}`);
    const { email } = await lireCorps(c, z.object({ email: SEmail }));
    const compte = env.stock.trouver<Compte>('comptes', email);
    if (compte) {
      const jeton = alea(40);
      env.stock.ecrire('reinitialisations', { id: await empreinte(jeton), compteId: compte.id, fin: new Date(env.maintenant().getTime() + 3600_000).toISOString() }, compte.id);
      const lien = `${env.url}/app#nouveau-${jeton}`;
      if (env.courrier) await env.courrier(email, 'Choisis un nouveau mot de passe', `Ce lien est valable une heure :\n${lien}\n\nTu n’as rien demandé ? Ignore ce message.`).catch((e) => env.journal('courrier', e));
      else env.journal(`Réinitialisation demandée (aucun service d’e-mail réglé) : ${lien}`);
    }
    return c.json({ ok: true });
  });

  app.post('/api/compte/nouveau', async (c) => {
    frein(`n:${adresseDe(c)}`);
    const d = await lireCorps(c, z.object({ jeton: z.string().max(80), motDePasse: SMotDePasse }));
    const id = await empreinte(d.jeton);
    const r = env.stock.lire<{ compteId: string; fin: string }>('reinitialisations', id);
    const compte = r && r.fin > env.maintenant().toISOString() ? env.stock.lire<Compte>('comptes', r.compteId) : null;
    if (!compte) throw new Souci(401, 'Ce lien a expiré. Demandes-en un nouveau.');
    env.stock.vider('reinitialisations', compte.id);
    env.stock.vider('sessions', compte.id);
    const suite = { ...compte, motDePasse: await mdp.hacher(d.motDePasse) };
    env.stock.ecrire('comptes', suite, '', compte.email);
    await ouvrirSession(env, c, suite);
    return c.json({ ok: true });
  });

  const connecte = async (c: Ctx) => {
    const compte = await authentifier(env, c);
    if (!compte || c.get('parCle')) throw new Souci(401, 'Connecte-toi pour continuer.');
    return compte;
  };

  app.get('/api/compte/export', async (c) => {
    const { motDePasse: _, ...compte } = await connecte(c);
    return c.json({ compte, projets: env.stock.lister<Projet>('projets', compte.id).map((p) => exporterProjet(env, p)) }, 200, { 'content-disposition': 'attachment; filename="tambour-export.json"' });
  });
  app.post('/api/compte/supprimer', async (c) => {
    const compte = await connecte(c);
    const { motDePasse } = await lireCorps(c, z.object({ motDePasse: z.string().max(200) }));
    freinCompte(compte.email);
    if (!(await mdp.verifier(motDePasse, compte.motDePasse ?? ''))) throw new Souci(401, 'Mot de passe incorrect.');
    if (compte.clientStripe && compte.offre !== 'gratuit') throw new Souci(409, 'Résilie d’abord ton abonnement, puis supprime le compte.');
    supprimerCompte(env, compte);
    return c.json({ ok: true });
  });

  /* ---------- Abonnement ---------- */

  const stripe = async (chemin: string, corps: Record<string, string>) => {
    if (!env.paiement) throw new Souci(503, 'Le paiement n’est pas encore branché sur ce serveur.');
    const r = await env.appeler(`https://api.stripe.com/v1/${chemin}`, { method: 'POST', headers: { authorization: `Bearer ${env.paiement.cle}`, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(corps).toString() });
    const d = (await r.json()) as any;
    if (!r.ok) {
      env.journal(`stripe ${chemin}`, d.error?.message);
      throw new Souci(502, 'Stripe n’a pas accepté la demande. Réessaie dans un instant.');
    }
    return d;
  };

  app.post('/api/compte/abonnement', async (c) => {
    const compte = await connecte(c);
    const d = await lireCorps(c, z.object({ offre: z.enum(['solo', 'studio']), periode: z.enum(['mois', 'an']) }));
    if (compte.clientStripe && compte.offre !== 'gratuit') return c.json({ url: (await stripe('billing_portal/sessions', { customer: compte.clientStripe, return_url: `${env.url}/app#reglages` })).url });
    const prix = env.paiement?.prix[`${d.offre}_${d.periode}`];
    if (!prix) throw new Souci(503, 'Le paiement n’est pas encore branché sur ce serveur.');
    const s = await stripe('checkout/sessions', {
      mode: 'subscription', 'line_items[0][price]': prix, 'line_items[0][quantity]': '1', client_reference_id: compte.id, locale: 'fr', allow_promotion_codes: 'true',
      ...(compte.clientStripe ? { customer: compte.clientStripe } : { customer_email: compte.email }),
      'metadata[offre]': d.offre, 'subscription_data[metadata][offre]': d.offre, 'subscription_data[metadata][compte]': compte.id,
      success_url: `${env.url}/app#reglages`, cancel_url: `${env.url}/#prix`,
    });
    return c.json({ url: s.url });
  });

  app.post('/crochets/paiement', async (c) => {
    const corps = await c.req.text();
    if (!env.paiement || !(await signatureStripe(c.req.header('stripe-signature') ?? '', corps, env.paiement.secret, env.maintenant()))) throw new Souci(401, 'Signature refusée.');
    const e = JSON.parse(corps);
    const o = e.data?.object ?? {};
    if (e.type === 'checkout.session.completed' && o.mode === 'subscription') {
      const compte = env.stock.lire<Compte>('comptes', o.client_reference_id ?? '');
      if (compte) env.stock.ecrire('comptes', { ...compte, clientStripe: o.customer, offre: (o.metadata?.offre ?? 'solo') as OffreId }, '', compte.email);
    }
    if (e.type === 'customer.subscription.updated' || e.type === 'customer.subscription.deleted') {
      const compte = env.stock.lire<Compte>('comptes', o.metadata?.compte ?? '');
      if (compte && (!compte.clientStripe || compte.clientStripe === o.customer)) {
        const actif = e.type !== 'customer.subscription.deleted' && ['active', 'trialing', 'past_due'].includes(o.status);
        const prix = o.items?.data?.[0]?.price?.id;
        const offre = Object.entries(env.paiement.prix).find(([, v]) => v && v === prix)?.[0].split('_')[0] ?? o.metadata?.offre ?? 'solo';
        appliquerOffre(env, { ...compte, clientStripe: o.customer }, actif ? (offre as OffreId) : 'gratuit');
      }
    }
    return c.json({ recu: true });
  });

  return app;
}

/** En redescendant d'offre, les créneaux en trop s'éteignent au lieu de bloquer le compte. */
export function appliquerOffre(env: Env, compte: Compte, offre: OffreId) {
  env.stock.ecrire('comptes', { ...compte, offre }, '', compte.email);
  for (const p of env.stock.lister<Projet>('projets', compte.id)) if (p.cadence.pads.length > PLAFOND[offre]) env.stock.ecrire('projets', { ...p, cadence: { ...p.cadence, pads: p.cadence.pads.slice(0, PLAFOND[offre]) } }, compte.id, p.slug);
}
