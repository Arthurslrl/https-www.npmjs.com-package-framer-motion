import { lireLicence } from '../../src/pro/licence';
import { env, ErreurHttp, repondre, stripe } from '../lib/serveur';

/** Ouvre l'espace Stripe où l'on change de carte, récupère ses reçus et résilie. */
export default repondre(async ({ jeton }) => {
  const licence = typeof jeton === 'string' ? await lireLicence(jeton, env('LICENCE_CLE_PUBLIQUE')) : null;
  if (!licence) throw new ErreurHttp(403, 'Licence non reconnue.');
  const session = await stripe<{ url: string }>('/billing_portal/sessions', { customer: licence.client, return_url: `${env('URL').replace(/\/$/, '')}/#reglages` });
  return { url: session.url };
});

export const config = { path: '/api/portail' };
