import { useRef, useState, type FormEvent } from 'react';
import { lireMontant, montantPourChamp } from '../../domaine/argent';
import { semestreDe } from '../../domaine/dates';
import { lireTaux, verifier, type Erreurs, type Saisie } from '../../domaine/saisie';
import { plancherContrat } from '../../domaine/taux';
import type { Action, Facture } from '../../domaine/types';
import { ajouterFacture, nouvelIdentifiant, peutAjouter, remplacerFacture, type Etat } from '../../etat/magasin';
import { annoncer } from '../annonce';
import { Champ, Choix, Entete, useBrouillon } from '../base';
import { remplacer, retour, type Route } from '../routes';
import { MurPro } from './Pro';

export const CLE_AJOUT = 'sonnant.ajout';

function depuisFacture(f: Facture): Saisie {
  return {
    nom: f.client.nom,
    type: f.client.type,
    montant: montantPourChamp(f.montant),
    echeance: f.echeance,
    numero: f.numero,
    objet: f.objet,
    emission: f.emission ?? '',
    email: f.client.email,
    telephone: f.client.telephone,
    adresse: f.client.adresse,
    taux: f.tauxContrat === null ? '' : montantPourChamp(f.tauxContrat),
    avancement: 'jamais',
    dateAvancement: '',
  };
}

export function Formulaire({ etat, route, facture }: { etat: Etat; route: Route; facture?: Facture }) {
  const defaut = etat.donnees.reglages.tauxContrat;
  const vierge: Saisie = facture
    ? depuisFacture(facture)
    : { nom: '', type: 'entreprise', montant: '', echeance: '', numero: '', objet: '', emission: '', email: '', telephone: '', adresse: '', taux: defaut === null ? '' : montantPourChamp(defaut), avancement: 'jamais', dateAvancement: '' };
  const [s, modifier, oublierBrouillon] = useBrouillon(facture ? `sonnant.modif.${facture.id}` : CLE_AJOUT, vierge);
  const [essaye, setEssaye] = useState(false);
  const formulaire = useRef<HTMLFormElement>(null);

  if (!facture && !peutAjouter(etat)) return <MurPro route={route} raison="limite" />;

  const plancher = plancherContrat(semestreDe(etat.aujourdhui), etat.taux);
  const erreurs = verifier(s, etat.aujourdhui, plancher, facture?.echeance);
  const e: Erreurs = essaye ? erreurs : {};

  const valider = (ev: FormEvent) => {
    ev.preventDefault();
    setEssaye(true);
    const premiere = Object.keys(erreurs)[0];
    if (premiere) {
      requestAnimationFrame(() => formulaire.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus());
      return;
    }
    const actions: Action[] =
      s.avancement === 'jamais' ? [] : [{ id: nouvelIdentifiant(), etape: s.avancement, date: s.dateAvancement, canal: s.avancement === 'demeure' ? 'recommande' : 'autre' }];
    const saisie = {
      numero: s.numero.trim(),
      objet: s.objet.trim(),
      client: { nom: s.nom.trim(), type: s.type, email: s.email.trim(), telephone: s.telephone.trim(), adresse: s.adresse.trim() },
      montant: lireMontant(s.montant) as number,
      emission: s.emission || null,
      echeance: s.echeance,
      tauxContrat: s.type === 'entreprise' && s.taux.trim() ? lireTaux(s.taux) : null,
    };
    oublierBrouillon();
    if (facture) {
      remplacerFacture({ ...facture, ...saisie });
      annoncer('Facture modifiée');
      retour(route);
    } else {
      const id = nouvelIdentifiant();
      ajouterFacture({ id, ...saisie, paiements: [], actions, promesse: null, soldeeLe: null, creeLe: etat.aujourdhui });
      remplacer({ nom: 'facture', id });
    }
  };

  const champ = (nom: keyof Saisie) => ({ nom, valeur: s[nom], onChange: (v: string) => modifier({ [nom]: v } as Partial<Saisie>), erreur: e[nom] });

  return (
    <>
      <Entete titre={facture ? 'Modifier la facture' : 'Nouvelle facture'} route={route} />
      <form ref={formulaire} className="formulaire" onSubmit={valider} noValidate>
        <Champ {...champ('nom')} libelle="Client" exemple="Atelier Morvan" />
        <Choix libelle="C’est" valeur={s.type} onChange={(type) => modifier({ type })} options={[{ id: 'entreprise', texte: 'Un professionnel' }, { id: 'particulier', texte: 'Un particulier' }]} />
        <div className="deux">
          <Champ {...champ('montant')} libelle="Montant TTC" mode="decimal" exemple="1500" suffixe="€" />
          <Champ {...champ('echeance')} libelle="À payer avant le" type="date" />
        </div>
        {!facture && (
          <>
            <Choix
              libelle="Avez-vous déjà relancé ?"
              valeur={s.avancement}
              onChange={(avancement) => modifier({ avancement })}
              options={[{ id: 'jamais', texte: 'Non' }, { id: 'relance', texte: 'Oui' }, { id: 'demeure', texte: 'Mis en demeure' }]}
            />
            {s.avancement !== 'jamais' && <Champ {...champ('dateAvancement')} libelle={s.avancement === 'demeure' ? 'Mise en demeure envoyée le' : 'Dernière relance le'} type="date" max={etat.aujourdhui} />}
          </>
        )}

        <h2>Pour écrire au client</h2>
        <Champ {...champ('email')} libelle="E-mail" type="email" exemple="compta@client.fr" />
        <Champ {...champ('telephone')} libelle="Téléphone" type="tel" exemple="06 12 34 56 78" />
        <Champ {...champ('adresse')} libelle="Adresse postale" lignes={3} aide="Nécessaire pour la mise en demeure." />

        <h2>Sur la facture</h2>
        <div className="deux">
          <Champ {...champ('numero')} libelle="Numéro" exemple="2026-041" />
          <Champ {...champ('emission')} libelle="Date d’émission" type="date" />
        </div>
        <Champ {...champ('objet')} libelle="Objet" exemple="Refonte du site" />
        {s.type === 'entreprise' && (
          <Champ {...champ('taux')} libelle="Taux de pénalité de votre contrat" mode="decimal" suffixe="%" aide="Laissez vide si vous n’en avez pas : le taux légal s’applique." />
        )}
        <button type="submit" className="bouton large">
          {facture ? 'Enregistrer' : 'Suivre cette facture'}
        </button>
      </form>
    </>
  );
}
