import { formaterEuros } from '../domaine/argent';
import { decompte } from '../domaine/penalites';
import { prochaineEtape } from '../domaine/etapes';
import type { Facture } from '../domaine/types';
import type { Etat } from '../etat/magasin';
import { Lien } from './base';
import { routeEtape, statut, teinte, VERBE } from './presentation';
import { Rosace } from './Rosace';

export function Medaillon({ graine, jours }: { graine: string; jours: number }) {
  return (
    <span className="medaillon">
      <Rosace graine={graine} />
      <span className="medaillon-texte">
        <strong>{jours}</strong>
        <small>{jours > 1 ? 'jours' : 'jour'}</small>
      </span>
    </span>
  );
}

/** Une facture, présentée comme un billet : le montant, le client, et le retard au centre de la rosace. */
export function Billet({ facture: f, etat, avecAction = false, courant = false }: { facture: Facture; etat: Etat; avecAction?: boolean; courant?: boolean }) {
  const { aujourdhui, taux, donnees } = etat;
  const suite = prochaineEtape(f, aujourdhui, donnees.reglages.rythme);
  const compte = decompte(f, aujourdhui, taux);
  const recu = f.paiements.reduce((s, p) => s + p.montant, 0);
  return (
    <li className={`billet teinte-${teinte(f, suite, aujourdhui)}`}>
      <Lien vers={{ nom: 'facture', id: f.id }} className="billet-lien" aria-current={courant ? 'page' : undefined}>
        <span className="billet-corps">
          <span className="billet-client">{f.client.nom}</span>
          <span className="montant billet-montant">{formaterEuros(f.soldeeLe ? recu : compte.total)}</span>
          <span className="billet-statut">{statut(f, suite, aujourdhui)}</span>
        </span>
        {compte.joursRetard > 0 && (
          <>
            <Medaillon graine={f.client.nom} jours={compte.joursRetard} />
            <span className="lu"> de retard</span>
          </>
        )}
      </Lien>
      {avecAction && suite?.due && (
        <Lien vers={routeEtape(f.id, suite.etape)} className="bouton billet-action">
          {VERBE[suite.etape]}
        </Lien>
      )}
    </li>
  );
}
