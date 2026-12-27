import { env, ErreurHttp, prix, repondre, stripe } from '../lib/serveur';

/** Ouvre une page de paiement Stripe pour l'offre choisie. */
export default repondre(async ({ offre }) => {
  if (offre !== 'annuel' && offre !== 'mensuel') throw new ErreurHttp(400, 'Offre inconnue.');
  const site = env('URL').replace(/\/$/, '');
  const session = await stripe<{ url: string }>('/checkout/sessions', {
    mode: 'subscription',
    'line_items[0][price]': prix(offre),
    'line_items[0][quantity]': '1',
    success_url: `${site}/?achat={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}/#pro`,
    locale: 'fr',
    allow_promotion_codes: 'true',
  });
  return { url: session.url };
});

export const config = { path: '/api/paiement' };
