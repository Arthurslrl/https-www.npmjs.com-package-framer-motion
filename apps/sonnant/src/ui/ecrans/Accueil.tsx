import { EST_NATIF } from '../../appareil/partage';
import { formaterEuros } from '../../domaine/argent';
import { totalDu } from '../../domaine/bilan';
import { prochaineEtape } from '../../domaine/etapes';
import { decompte } from '../../domaine/penalites';
import type { Facture } from '../../domaine/types';
import { facturesOuvertes, type Etat } from '../../etat/magasin';
import { Lien, Montant } from '../base';
import { Billet } from '../Billet';
import { Installer } from '../Installer';
import { Rosace } from '../Rosace';

export interface Tri {
  aFaire: Facture[];
  enAttente: Facture[];
  aVenir: Facture[];
}

/** Ce qui demande un geste d'abord, puis ce qui attend, puis ce qui n'est pas encore échu. */
export function trier({ donnees, aujourdhui, taux }: Etat): Tri {
  const rythme = donnees.reglages.rythme;
  const tri: Tri = { aFaire: [], enAttente: [], aVenir: [] };
  for (const f of facturesOuvertes(donnees)) {
    if (f.echeance >= aujourdhui) tri.aVenir.push(f);
    else if (prochaineEtape(f, aujourdhui, rythme)?.due) tri.aFaire.push(f);
    else tri.enAttente.push(f);
  }
  const du = (f: Facture) => decompte(f, aujourdhui, taux).total;
  const quand = (f: Facture) => prochaineEtape(f, aujourdhui, rythme)?.date ?? '9999';
  tri.aFaire.sort((a, b) => du(b) - du(a));
  tri.enAttente.sort((a, b) => quand(a).localeCompare(quand(b)));
  tri.aVenir.sort((a, b) => a.echeance.localeCompare(b.echeance));
  return tri;
}

export function Accueil({ etat, courante }: { etat: Etat; courante?: string }) {
  const du = totalDu(etat.donnees.factures, etat.aujourdhui, etat.taux);
  const tri = trier(etat);
  const vide = tri.aFaire.length + tri.enAttente.length + tri.aVenir.length === 0;
  const groupe = (titre: string, factures: Facture[], avecAction = false) =>
    factures.length > 0 && (
      <section className="groupe">
        <h2>
          {titre} <span className="compte">{factures.length}</span>
        </h2>
        <ul className="billets">
          {factures.map((f) => (
            <Billet key={f.id} facture={f} etat={etat} avecAction={avecAction} courant={f.id === courante} />
          ))}
        </ul>
      </section>
    );

  return (
    <div className="accueil">
      <section className="caisse">
        <Rosace graine="sonnant" className="caisse-rosace" />
        <h1 tabIndex={-1}>{du.total > 0 ? 'On vous doit' : 'Personne n’est en retard'}</h1>
        <Montant centimes={du.total} className="caisse-montant" />
        {du.total > 0 && (
          <p>
            {du.frais > 0 ? `dont ${formaterEuros(du.frais)} en plus de vos factures` : 'au titre de vos factures'}
            {du.parJour > 0 && <span className="par-jour">{`+ ${formaterEuros(du.parJour)} par jour`}</span>}
          </p>
        )}
      </section>
      <Installer etat={etat} />
      {groupe('À faire aujourd’hui', tri.aFaire, true)}
      {groupe('En attente', tri.enAttente)}
      {groupe('Pas encore échues', tri.aVenir)}
      {vide && (
        <section className="vide">
          <p>Toutes vos factures sont réglées. Ajoutez la prochaine dès que vous l’envoyez : {EST_NATIF ? 'Sonnant vous préviendra le lendemain de l’échéance.' : 'elle s’affichera ici dès qu’il faudra relancer.'}</p>
          <Lien vers={{ nom: 'ajouter' }} className="bouton large">
            Ajouter une facture
          </Lien>
        </section>
      )}
    </div>
  );
}
