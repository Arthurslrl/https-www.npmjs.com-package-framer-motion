import { partagerFichier } from '../appareil/partage';
import type { Etat } from '../etat/magasin';
import { annoncer, annoncerErreur } from './annonce';

export async function exporterSauvegarde(etat: Etat): Promise<void> {
  const contenu = new Blob([JSON.stringify(etat.donnees, null, 1)], { type: 'application/json' });
  try {
    const issue = await partagerFichier({ nom: `sonnant-${etat.aujourdhui}.json`, type: 'application/json', contenu });
    if (issue === 'telecharge') annoncer('Sauvegarde téléchargée');
    if (issue === 'indisponible') annoncer('Cette vue ne peut pas enregistrer de fichier.');
  } catch (e) {
    annoncerErreur(e);
  }
}
