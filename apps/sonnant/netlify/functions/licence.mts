import { lireLicence } from '../../src/pro/licence';
import { env, ErreurHttp, licencePour, repondre, stripe, type Abonnement } from '../lib/serveur';
import { signerLicence } from '../lib/signature';

/** Remet une licence après un achat (`session`), ou renouvelle une licence existante (`jeton`). */
export default repondre(async ({ session, jeton }) => {
  let abonnement: Abonnement | null;
  if (typeof session === 'string') {
    if (!/^cs_\w+$/.test(session)) throw new ErreurHttp(400, 'Référence d’achat illisible.');
    const achat = await stripe<{ payment_status: string; subscription: Abonnement | null }>(`/checkout/sessions/${session}?expand[]=subscription`);
    if (achat.payment_status !== 'paid' && achat.payment_status !== 'no_payment_required') throw new ErreurHttp(402, 'Le paiement n’a pas abouti.');
    abonnement = achat.subscription;
  } else if (typeof jeton === 'string') {
    const licence = await lireLicence(jeton, env('LICENCE_CLE_PUBLIQUE'));
    if (!licence) throw new ErreurHttp(403, 'Licence non reconnue.');
    abonnement = await stripe<Abonnement>(`/subscriptions/${encodeURIComponent(licence.abo)}`);
  } else {
    throw new ErreurHttp(400, 'Demande incomplète.');
  }
  return { jeton: await signerLicence(licencePour(abonnement), env('LICENCE_CLE_PRIVEE')) };
});

export const config = { path: '/api/licence' };
