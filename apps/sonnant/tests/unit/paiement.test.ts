import { webcrypto } from 'node:crypto';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import licence from '../../netlify/functions/licence.mjs';
import paiement from '../../netlify/functions/paiement.mjs';
import portail from '../../netlify/functions/portail.mjs';
import { lireLicence } from '../../src/pro/licence';

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
let publique = '';
const appels: { url: string; methode: string; corps: URLSearchParams }[] = [];
let reponses: Record<string, { statut?: number; corps: unknown }> = {};
const maintenant = Math.floor(Date.now() / 1000);

beforeAll(async () => {
  const p = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  publique = b64(await webcrypto.subtle.exportKey('jwk', p.publicKey));
  process.env.LICENCE_CLE_PRIVEE = b64(await webcrypto.subtle.exportKey('jwk', p.privateKey));
  process.env.LICENCE_CLE_PUBLIQUE = publique;
  process.env.STRIPE_SECRET_KEY = 'cle_de_test';
  process.env.STRIPE_PRIX_ANNUEL = 'price_an';
  process.env.STRIPE_PRIX_MENSUEL = 'price_mois';
  process.env.URL = 'https://sonnant.test';
});
beforeEach(() => {
  appels.length = 0;
  reponses = {};
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const chemin = url.replace('https://api.stripe.com/v1', '');
    appels.push({ url: chemin, methode: init.method ?? 'GET', corps: new URLSearchParams(String(init.body ?? '')) });
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer cle_de_test');
    const cle = Object.keys(reponses).find((k) => chemin.startsWith(k));
    if (!cle) return new Response(JSON.stringify({ error: { message: 'introuvable' } }), { status: 404 });
    return new Response(JSON.stringify(reponses[cle].corps), { status: reponses[cle].statut ?? 200 });
  });
});
afterEach(() => vi.unstubAllGlobals());

const post = (corps: unknown) => new Request('https://sonnant.test/api/x', { method: 'POST', body: JSON.stringify(corps) });
const abonnement = (modif = {}) => ({ id: 'sub_1', status: 'active', customer: 'cus_1', items: { data: [{ price: { id: 'price_an' }, current_period_end: maintenant + 86400 * 300 }] }, ...modif });

describe('paiement par Stripe', () => {
  it('ouvre une page de paiement au bon prix et revient sur notre site', async () => {
    reponses['/checkout/sessions'] = { corps: { id: 'cs_1', url: 'https://checkout.stripe.com/c/1' } };
    const r = await paiement(post({ offre: 'annuel' }));
    expect(await r.json()).toEqual({ url: 'https://checkout.stripe.com/c/1' });
    const { corps } = appels[0];
    expect(corps.get('mode')).toBe('subscription');
    expect(corps.get('line_items[0][price]')).toBe('price_an');
    expect(corps.get('success_url')).toBe('https://sonnant.test/?achat={CHECKOUT_SESSION_ID}');
    expect(corps.get('locale')).toBe('fr');
  });
  it('refuse une offre inconnue et une mauvaise méthode sans appeler Stripe', async () => {
    expect((await paiement(post({ offre: 'gratuit' }))).status).toBe(400);
    expect((await paiement(new Request('https://sonnant.test/api/x'))).status).toBe(405);
    expect((await paiement(new Request('https://sonnant.test/api/x', { method: 'POST', body: '{' }))).status).toBe(400);
    expect(appels).toHaveLength(0);
  });
  it('remet une licence valable après un paiement réussi', async () => {
    reponses['/checkout/sessions/cs_1'] = { corps: { payment_status: 'paid', subscription: abonnement() } };
    const r = await licence(post({ session: 'cs_1' }));
    expect(r.status).toBe(200);
    const { jeton } = (await r.json()) as { jeton: string };
    expect(await lireLicence(jeton, publique)).toMatchObject({ abo: 'sub_1', client: 'cus_1', offre: 'annuel', fin: maintenant + 86400 * 300 });
  });
  it('lit aussi la date de fin des anciennes versions de l’API', async () => {
    reponses['/checkout/sessions/cs_1'] = { corps: { payment_status: 'paid', subscription: { ...abonnement(), current_period_end: maintenant + 500, items: { data: [{ price: { id: 'price_mois' } }] } } } };
    const { jeton } = (await (await licence(post({ session: 'cs_1' }))).json()) as { jeton: string };
    expect(await lireLicence(jeton, publique)).toMatchObject({ fin: maintenant + 500, offre: 'mensuel' });
  });
  it('ne donne rien si le paiement n’a pas abouti', async () => {
    reponses['/checkout/sessions/cs_1'] = { corps: { payment_status: 'unpaid', subscription: null } };
    expect((await licence(post({ session: 'cs_1' }))).status).toBe(402);
    expect((await licence(post({ session: 'cs_faux' }))).status).toBe(404);
    expect((await licence(post({ session: '../customers' }))).status).toBe(400);
  });
  it('renouvelle une licence tant que l’abonnement court, et la retire ensuite', async () => {
    reponses['/checkout/sessions/cs_1'] = { corps: { payment_status: 'paid', subscription: abonnement() } };
    const { jeton } = (await (await licence(post({ session: 'cs_1' }))).json()) as { jeton: string };
    reponses['/subscriptions/sub_1'] = { corps: abonnement({ items: { data: [{ price: { id: 'price_an' }, current_period_end: maintenant + 86400 * 600 }] } }) };
    const neuf = (await (await licence(post({ jeton }))).json()) as { jeton: string };
    expect(await lireLicence(neuf.jeton, publique)).toMatchObject({ fin: maintenant + 86400 * 600 });
    reponses['/subscriptions/sub_1'] = { corps: abonnement({ status: 'canceled' }) };
    expect((await licence(post({ jeton }))).status).toBe(402);
  });
  it('n’ouvre la gestion d’abonnement qu’avec une vraie licence', async () => {
    expect((await portail(post({ jeton: 'faux.jeton' }))).status).toBe(403);
    reponses['/checkout/sessions/cs_1'] = { corps: { payment_status: 'paid', subscription: abonnement() } };
    const { jeton } = (await (await licence(post({ session: 'cs_1' }))).json()) as { jeton: string };
    reponses['/billing_portal/sessions'] = { corps: { url: 'https://billing.stripe.com/p/1' } };
    expect(await (await portail(post({ jeton }))).json()).toEqual({ url: 'https://billing.stripe.com/p/1' });
    expect(appels.at(-1)?.corps.get('customer')).toBe('cus_1');
  });
  it('ne révèle pas la configuration quand Stripe refuse', async () => {
    reponses['/checkout/sessions'] = { statut: 401, corps: { error: { message: 'Invalid API Key provided: sk_live_xxx' } } };
    const r = await paiement(post({ offre: 'annuel' }));
    expect(r.status).toBe(502);
    expect(await r.text()).not.toContain('sk_live');
  });
});
