import { CLES, ecrire, effacer, lire } from '../appareil/coffre';
import { CLE_LICENCE } from '../config';
import { definirPro, lireEtat } from '../etat/magasin';
import { OFFRES_WEB, type Boutique } from './boutique';
import { lireLicence, licenceActive } from './licence';

class RefusServeur extends Error {
  constructor(readonly statut: number, message: string) {
    super(message);
  }
}

async function appeler<T>(chemin: string, corps: Record<string, string>): Promise<T> {
  let reponse: Response;
  try {
    reponse = await fetch(`/api/${chemin}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  } catch {
    throw new Error('Pas de connexion. Vérifiez le réseau et réessayez.');
  }
  const lu = (await reponse.json().catch(() => ({}))) as T & { erreur?: string };
  if (!reponse.ok) throw new RefusServeur(reponse.status, lu.erreur ?? 'Le serveur ne répond pas. Réessayez dans un instant.');
  return lu;
}

const secondes = (): number => Math.floor(Date.now() / 1000);

async function appliquer(jeton: string): Promise<boolean> {
  const licence = await lireLicence(jeton, CLE_LICENCE);
  const active = licence !== null && licenceActive(licence, secondes());
  if (active) await ecrire(CLES.licence, jeton);
  definirPro(active);
  return active;
}

/** Au retour de Stripe, échange la référence d'achat contre une licence. */
async function terminerAchat(session: string): Promise<boolean> {
  const { jeton } = await appeler<{ jeton: string }>('licence', { session });
  const actif = await appliquer(jeton);
  // La référence ne quitte l'adresse qu'une fois la licence enregistrée : sans réseau, recharger la page suffit.
  history.replaceState(null, '', '/');
  return actif;
}

const ACTIVATION = /#activer=([\w.-]+)\s*$/;
const LIEN_ILLISIBLE = 'Ce lien d’activation n’est pas valable. Copiez-le à nouveau depuis l’appareil où Pro est actif.';

/** Ouvre Pro sur un deuxième appareil, à partir du lien copié sur le premier. */
async function activerParLien(lien: string): Promise<void> {
  const jeton = ACTIVATION.exec(lien)?.[1];
  if (!jeton || !(await lireLicence(jeton, CLE_LICENCE))) throw new Error(LIEN_ILLISIBLE);
  await ecrire(CLES.licence, jeton);
  // Le lien a pu être copié il y a longtemps : si sa licence est finie, Stripe dit si l'abonnement court toujours.
  if (!(await appliquer(jeton))) await renouveler(jeton);
  if (!lireEtat().pro) throw new Error('L’abonnement de ce lien n’est plus actif.');
}

/** Une licence proche de sa fin, ou vieille de trois jours, est revérifiée auprès de Stripe. */
async function renouveler(jeton: string): Promise<void> {
  try {
    await appliquer((await appeler<{ jeton: string }>('licence', { jeton })).jeton);
  } catch (e) {
    // Seule une réponse claire retire Pro. Une panne ou un avion laisse la licence courir jusqu'à son terme.
    if (e instanceof RefusServeur && (e.statut === 402 || e.statut === 404)) {
      await effacer(CLES.licence);
      definirPro(false);
    }
  }
}

export const boutiqueWeb: Boutique = {
  mode: 'web',
  async demarrer() {
    const session = new URLSearchParams(location.search).get('achat');
    if (session && (await terminerAchat(session))) return 'active';
    const lien = location.hash;
    if (ACTIVATION.test(lien)) {
      history.replaceState(null, '', '/');
      await activerParLien(lien);
      return 'active';
    }
    const jeton = await lire(CLES.licence);
    if (jeton) {
      const licence = await lireLicence(jeton, CLE_LICENCE);
      if (licence && (await appliquer(jeton)) && secondes() - licence.emis < 3 * 86_400 && secondes() < licence.fin) return null;
      if (licence) void renouveler(jeton);
    }
    return null;
  },
  offres: async () => OFFRES_WEB,
  async acheter(offre) {
    const { url } = await appeler<{ url: string }>('paiement', { offre });
    location.assign(url);
    return 'redirection';
  },
  async restaurer() {
    const jeton = await lire(CLES.licence);
    if (!jeton) return false;
    await renouveler(jeton);
    return true;
  },
  async lienActivation() {
    const jeton = await lire(CLES.licence);
    return jeton && `${location.origin}/#activer=${jeton}`;
  },
  activer: activerParLien,
  async gerer() {
    const jeton = await lire(CLES.licence);
    return jeton ? (await appeler<{ url: string }>('portail', { jeton })).url : null;
  },
};
