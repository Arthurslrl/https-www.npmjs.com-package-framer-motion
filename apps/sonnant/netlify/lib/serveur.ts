import type { Licence, OffreId } from '../../src/pro/licence';

export class ErreurHttp extends Error {
  constructor(readonly statut: number, message: string) {
    super(message);
  }
}

export function env(nom: string): string {
  const valeur = process.env[nom];
  if (!valeur) {
    console.error(`Variable d'environnement manquante : ${nom}`);
    throw new ErreurHttp(503, 'Le paiement n’est pas encore ouvert.');
  }
  return valeur;
}

export const prix = (offre: OffreId): string => env(offre === 'annuel' ? 'STRIPE_PRIX_ANNUEL' : 'STRIPE_PRIX_MENSUEL');

/** Appelle Stripe. Le détail des erreurs reste dans les journaux du serveur, jamais dans la réponse. */
export async function stripe<T>(chemin: string, corps?: Record<string, string>): Promise<T> {
  const reponse = await fetch(`https://api.stripe.com/v1${chemin}`, {
    method: corps ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${env('STRIPE_SECRET_KEY')}`,
      ...(corps && { 'Content-Type': 'application/x-www-form-urlencoded' }),
    },
    body: corps && new URLSearchParams(corps).toString(),
  });
  if (reponse.status === 404) throw new ErreurHttp(404, 'Achat introuvable.');
  if (!reponse.ok) {
    console.error('Stripe', reponse.status, await reponse.text());
    throw new ErreurHttp(502, 'Le service de paiement ne répond pas. Réessayez dans un instant.');
  }
  return (await reponse.json()) as T;
}

export interface Abonnement {
  id: string;
  status: string;
  customer: string | { id: string };
  current_period_end?: number;
  items: { data: { price: { id: string }; current_period_end?: number }[] };
}

/** `past_due` : la carte a été refusée mais Stripe réessaie encore. On ne coupe pas l'accès pour ça. */
const STATUTS_OUVERTS = ['active', 'trialing', 'past_due'];

export function licencePour(abo: Abonnement | null): Licence {
  if (!abo || !STATUTS_OUVERTS.includes(abo.status)) throw new ErreurHttp(402, 'Aucun abonnement actif.');
  const ligne = abo.items.data[0];
  const fin = abo.current_period_end ?? ligne?.current_period_end;
  if (!fin) throw new ErreurHttp(502, 'Le service de paiement a répondu de façon inattendue.');
  return {
    v: 1,
    abo: abo.id,
    client: typeof abo.customer === 'string' ? abo.customer : abo.customer.id,
    offre: ligne.price.id === prix('annuel') ? 'annuel' : 'mensuel',
    fin,
    emis: Math.floor(Date.now() / 1000),
  };
}

/** Enveloppe commune : POST en JSON uniquement, erreurs lisibles, rien en cache. */
export function repondre(traiter: (corps: Record<string, unknown>) => Promise<unknown>) {
  return async (requete: Request): Promise<Response> => {
    const json = (corps: unknown, statut = 200) => Response.json(corps, { status: statut, headers: { 'Cache-Control': 'no-store' } });
    if (requete.method !== 'POST') return json({ erreur: 'Méthode non autorisée.' }, 405);
    try {
      const corps: unknown = await requete.json().catch(() => null);
      if (typeof corps !== 'object' || corps === null) throw new ErreurHttp(400, 'Demande illisible.');
      return json(await traiter(corps as Record<string, unknown>));
    } catch (erreur) {
      if (erreur instanceof ErreurHttp) return json({ erreur: erreur.message }, erreur.statut);
      console.error(erreur);
      return json({ erreur: 'Une erreur est survenue. Réessayez dans un instant.' }, 500);
    }
  };
}
