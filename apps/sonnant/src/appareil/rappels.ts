import { NOM_ETAPE, prochaineEtape } from '../domaine/etapes';
import type { Donnees } from '../etat/donnees';
import type { Jour } from '../domaine/dates';
import { EST_NATIF } from './partage';

export interface RappelPrevu {
  id: number;
  title: string;
  body: string;
  schedule: { at: Date; allowWhileIdle: boolean };
  extra: { facture: string };
}

const HEURE = 9;
/** iOS ne garde que 64 notifications programmées par app. */
const MAXIMUM = 60;

/** Rappels à programmer : le jour de chaque prochaine étape, à 9 h. */
export function rappelsPrevus(donnees: Donnees, aujourdhui: Jour, maintenant: Date): RappelPrevu[] {
  return donnees.factures
    .flatMap((f) => {
      const suite = prochaineEtape(f, aujourdhui, donnees.reglages.rythme);
      if (!suite) return [];
      const [a, m, j] = suite.date.split('-').map(Number);
      const at = new Date(a, m - 1, j, HEURE);
      if (at <= maintenant) return [];
      const body = suite.promesse ? `${f.client.nom} devait payer hier. Vérifiez votre compte.` : suite.etape === 'suites' ? `${f.client.nom} n’a pas répondu à la mise en demeure. Choisissez la procédure.` : `${NOM_ETAPE[suite.etape]} à envoyer à ${f.client.nom}.`;
      return [{ facture: f.id, at, body }];
    })
    .sort((x, y) => x.at.getTime() - y.at.getTime())
    .slice(0, MAXIMUM)
    .map(({ facture, at, body }, i) => ({ id: i + 1, title: 'Sonnant', body, schedule: { at, allowWhileIdle: true }, extra: { facture } }));
}

/** Remplace tous les rappels programmés par ceux qui correspondent à l'état actuel. */
export async function programmerRappels(donnees: Donnees, aujourdhui: Jour): Promise<void> {
  if (!EST_NATIF) return;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const { notifications } = await LocalNotifications.getPending();
  if (notifications.length > 0) await LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) });
  if (!donnees.reglages.rappels) return;
  const prevus = rappelsPrevus(donnees, aujourdhui, new Date());
  if (prevus.length > 0) await LocalNotifications.schedule({ notifications: prevus });
}

export async function autoriserRappels(): Promise<boolean> {
  if (!EST_NATIF) return false;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  return (await LocalNotifications.requestPermissions()).display === 'granted';
}

/** Ouvre la bonne facture quand on touche la notification. */
export async function ecouterRappels(ouvrir: (facture: string) => void): Promise<void> {
  if (!EST_NATIF) return;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  await LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
    const facture = (notification.extra as { facture?: unknown } | undefined)?.facture;
    if (typeof facture === 'string') ouvrir(facture);
  });
}
