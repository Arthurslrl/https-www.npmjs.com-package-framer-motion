import { useMemo } from 'react';
import { EST_APERCU, EST_ESSAI, NOM } from '../../config';
import { formaterEuros, lireMontant } from '../../domaine/argent';
import { ajouterJours, estJour } from '../../domaine/dates';
import { decompte } from '../../domaine/penalites';
import type { Facture, TypeClient } from '../../domaine/types';
import { remplacerDonnees, useEtat } from '../../etat/magasin';
import { exemples } from '../../exemples';
import { Champ, Choix, Lien, memoriser, Montant, useBrouillon } from '../base';
import { Medaillon } from '../Billet';
import { Installer } from '../Installer';
import { aller } from '../routes';
import { CLE_AJOUT } from './Formulaire';

/** Premier écran : la promesse, vérifiable en dix secondes, sans compte à créer. */
export function Calculateur() {
  const etat = useEtat((e) => e);
  const { aujourdhui, taux } = etat;
  const [b, modifier] = useBrouillon('sonnant.calcul', { montant: '', echeance: '', type: 'entreprise' as TypeClient });

  const montant = lireMontant(b.montant);
  const exemple = montant === null || !estJour(b.echeance);
  const compte = useMemo(() => {
    const f: Facture = {
      id: 'calcul',
      numero: '',
      objet: '',
      client: { nom: '', type: b.type, email: '', telephone: '', adresse: '' },
      montant: exemple ? 150_000 : montant,
      emission: null,
      echeance: exemple ? ajouterJours(aujourdhui, -45) : b.echeance,
      tauxContrat: null,
      paiements: [],
      actions: [],
      promesse: null,
      soldeeLe: null,
      creeLe: aujourdhui,
    };
    return decompte(f, aujourdhui, taux);
  }, [aujourdhui, taux, b.type, b.echeance, montant, exemple]);

  const suivre = () => {
    if (!exemple) memoriser(CLE_AJOUT, { montant: b.montant, echeance: b.echeance, type: b.type });
    aller({ nom: 'ajouter' });
  };
  const enPlus = compte.penalites + compte.indemnite;

  return (
    <div className="calculateur">
      <header>
        <p className="marque" translate="no">
          {NOM}
        </p>
        <h1 tabIndex={-1}>
          <span>Votre client paie en retard&nbsp;?</span> <span>Il vous doit plus que la facture.</span>
        </h1>
      </header>

      <div className="calcul-champs">
        <Champ nom="montant" libelle="Montant TTC" valeur={b.montant} onChange={(v) => modifier({ montant: v })} mode="decimal" exemple="1500" suffixe="€" erreur={b.montant && montant === null ? 'Tapez un montant, par exemple 1500 ou 1500,50.' : null} />
        <Champ nom="echeance" libelle="À payer avant le" type="date" valeur={b.echeance} onChange={(v) => modifier({ echeance: v })} />
        <Choix libelle="Votre client est" valeur={b.type} onChange={(type) => modifier({ type })} options={[{ id: 'entreprise', texte: 'Un professionnel' }, { id: 'particulier', texte: 'Un particulier' }]} />
      </div>

      <section className="billet resultat teinte-saumon" aria-live="polite">
        <div className="billet-lien">
          <span className="billet-corps">
            <span className="billet-client">{exemple ? 'Exemple : 1\u00a0500\u00a0€, 45\u00a0jours de\u00a0retard' : 'On vous doit aujourd’hui'}</span>
            <Montant centimes={compte.total} className="billet-montant" />
            <span className="billet-statut">
              {enPlus > 0
                ? `soit ${formaterEuros(enPlus)} de plus que la facture`
                : compte.joursRetard === 0
                  ? 'Pas encore de retard'
                  : 'Les intérêts courront après une mise en demeure'}
            </span>
          </span>
          {compte.joursRetard > 0 && <Medaillon graine={`${b.type}${compte.facture}`} jours={compte.joursRetard} />}
        </div>
      </section>

      <div className="calcul-suite">
        <button type="button" className="bouton large" onClick={suivre}>
          {exemple ? 'Ajouter ma facture' : 'Suivre cette facture'}
        </button>
        {(EST_APERCU || EST_ESSAI) && (
          <button type="button" className="bouton bouton-second large" onClick={() => remplacerDonnees(exemples(aujourdhui))}>
            Voir l’app avec des exemples
          </button>
        )}
        <p>
          Sans compte. Vos factures restent sur votre appareil. <Lien vers={{ nom: 'reglages' }}>Importer une sauvegarde</Lien>
        </p>
      </div>
      <Installer etat={etat} />
    </div>
  );
}
