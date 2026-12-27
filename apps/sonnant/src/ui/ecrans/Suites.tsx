import { useState } from 'react';
import { partagerFichier } from '../../appareil/partage';
import { decompte } from '../../domaine/penalites';
import { voieConseillee } from '../../domaine/suites';
import type { Facture } from '../../domaine/types';
import { noterAction, type Etat } from '../../etat/magasin';
import { annoncer, annoncerErreur } from '../annonce';
import { Entete, Interrupteur } from '../base';
import { Icone } from '../icones';
import { insecable } from '../presentation';
import { aller, retour, type Route } from '../routes';

/** Trois questions, une seule voie conseillée, et le dossier prêt à remettre. */
export function Suites({ etat, route, facture: f }: { etat: Etat; route: Route; facture: Facture }) {
  const [commercants, setCommercants] = useState(false);
  const [conteste, setConteste] = useState(false);
  const [procedureCollective, setProcedureCollective] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const compte = decompte(f, etat.aujourdhui, etat.taux);
  const voie = voieConseillee({ type: f.client.type, totalCentimes: compte.total, commercants, conteste, procedureCollective });
  const pro = f.client.type === 'entreprise';

  const creer = async () => {
    if (!etat.pro) return aller({ nom: 'pro' });
    setOccupe(true);
    try {
      const { pdfDossier } = await import('../../pdf/documents');
      const issue = await partagerFichier(await pdfDossier({ facture: f, compte, emetteur: etat.donnees.reglages.emetteur, aujourdhui: etat.aujourdhui }));
      if (issue === 'telecharge') annoncer('Dossier téléchargé');
      if (issue === 'indisponible') annoncer('Cette vue ne peut pas enregistrer de fichier.');
    } catch (e) {
      annoncerErreur(e);
    } finally {
      setOccupe(false);
    }
  };

  return (
    <>
      <Entete titre="Procédure" route={route} />
      <div className="suites">
        <section className="bloc">
          <h2>Votre situation</h2>
          {pro && <Interrupteur libelle="Nous sommes tous les deux commerçants" aide="Inscrits au registre du commerce" actif={commercants} onChange={setCommercants} />}
          <Interrupteur libelle="Mon client conteste la facture" actif={conteste} onChange={setConteste} />
          <Interrupteur
            libelle={pro ? 'Mon client est en redressement ou en liquidation' : 'Mon client exerce en son nom et est en redressement ou en liquidation'}
            aide="À vérifier sur bodacc.fr"
            actif={procedureCollective}
            onChange={setProcedureCollective}
          />
        </section>

        <section className="voie" aria-live="polite">
          <h2>{voie.titre}</h2>
          <p>{voie.resume}</p>
          <ol>
            {voie.etapes.map((e) => (
              <li key={e}>{insecable(e)}</li>
            ))}
          </ol>
          <p className="voie-cout">
            <strong>Coût</strong> {voie.cout}
          </p>
          {voie.lien && (
            <a href={voie.lien.url} target="_blank" rel="noreferrer" className="lien">
              {voie.lien.texte} <Icone nom="sortie" taille={16} />
            </a>
          )}
        </section>

        <button type="button" className="bouton large" onClick={() => void creer()} disabled={occupe}>
          <Icone nom={etat.pro ? 'lettre' : 'cadenas'} />
          {occupe ? 'Création…' : etat.pro ? 'Créer le dossier en PDF' : 'Débloquer le dossier'}
        </button>
        <button
          type="button"
          className="bouton bouton-second large"
          onClick={() => {
            noterAction(f.id, 'suites', 'autre', etat.aujourdhui);
            annoncer('Procédure notée');
            retour(route);
          }}
        >
          <Icone nom="coche" /> La procédure est lancée
        </button>
        <p className="note">Informations générales, à jour en décembre 2026. Pour une somme importante ou un désaccord, demandez conseil à un avocat ou à un commissaire de justice.</p>
      </div>
    </>
  );
}
