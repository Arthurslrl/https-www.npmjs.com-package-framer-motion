import type { Decompte } from '../domaine/penalites';
import type { Canal, Facture } from '../domaine/types';

export const NOM_CANAL: Record<Canal, string> = {
  email: 'e-mail',
  sms: 'SMS',
  whatsapp: 'WhatsApp',
  copie: 'message',
  courrier: 'courrier',
  recommande: 'lettre recommandée',
  autre: 'autre moyen',
};

/** Explication du calcul, affichée à l'écran et imprimée sous le décompte. */
export function methode(f: Facture, k: Decompte): string {
  if (k.lignes.length === 0) return 'Aucune pénalité ne court à ce jour.';
  const formule = 'Calcul : somme due TTC × taux annuel × jours de retard / 365.';
  const base =
    f.client.type === 'particulier'
      ? 'Taux d’intérêt légal des créances professionnelles, à compter de la mise en demeure (article 1231-6 du code civil).'
      : f.tauxContrat !== null
        ? 'Taux prévu au contrat (article L441-10 du code de commerce).'
        : 'Taux de refinancement de la Banque centrale européenne au premier jour de chaque semestre, majoré de 10 points (article L441-10 du code de commerce).';
  const indemnite = k.indemnite > 0 ? ' Indemnité de 40 € : article D441-5 du code de commerce.' : '';
  const provisoire = k.provisoire ? ' Le taux du dernier semestre n’est pas encore publié : le dernier taux connu est repris.' : '';
  return `${formule} ${base}${indemnite}${provisoire}`;
}
