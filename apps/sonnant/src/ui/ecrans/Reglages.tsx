import { useEffect, useRef, useState } from 'react';
import { autoriserRappels } from '../../appareil/rappels';
import { EST_NATIF, partagerFichier } from '../../appareil/partage';
import { EST_APERCU } from '../../config';
import { formaterTaux, montantPourChamp } from '../../domaine/argent';
import { semestreDe } from '../../domaine/dates';
import { plancherContrat, tauxPenalites } from '../../domaine/taux';
import type { Rythme } from '../../domaine/types';
import { DONNEES_VIDES, lireDonnees, type Donnees } from '../../etat/donnees';
import { majReglages, remplacerDonnees, type Etat } from '../../etat/magasin';
import { boutique, type Boutique } from '../../pro/boutique';
import { annoncer, annoncerErreur } from '../annonce';
import { Champ, Choix, Feuillet, Interrupteur, Lien, LigneAction } from '../base';
import { aller } from '../routes';
import { lireTaux } from './Formulaire';

const RYTHMES: Record<Rythme, string> = {
  souple: 'Rappel 5 jours après l’échéance, mise en demeure au bout de 45 jours.',
  normal: 'Rappel le lendemain de l’échéance, mise en demeure au bout de 30 jours.',
  rapide: 'Rappel le lendemain de l’échéance, mise en demeure au bout de 15 jours.',
};

export function Reglages({ etat }: { etat: Etat }) {
  const { reglages } = etat.donnees;
  const { emetteur } = reglages;
  const semestre = semestreDe(etat.aujourdhui);
  const plancher = plancherContrat(semestre, etat.taux);
  const [taux, setTaux] = useState(reglages.tauxContrat === null ? '' : montantPourChamp(reglages.tauxContrat));
  const [erreurTaux, setErreurTaux] = useState<string | null>(null);
  const [mode, setMode] = useState<Boutique['mode'] | null>(null);
  const [import_, setImport] = useState<Donnees | null>(null);
  const [effacer, setEffacer] = useState(false);
  const fichier = useRef<HTMLInputElement>(null);
  const majEmetteur = (modif: Partial<typeof emetteur>) => majReglages({ emetteur: { ...emetteur, ...modif } });

  useEffect(() => {
    void boutique().then((b) => setMode(b.mode));
  }, []);

  const validerTaux = () => {
    if (!taux.trim()) {
      setErreurTaux(null);
      return majReglages({ tauxContrat: null });
    }
    const lu = lireTaux(taux);
    if (lu === null) return setErreurTaux('Tapez un taux annuel, par exemple 15.');
    if (lu < plancher) return setErreurTaux(`Le minimum légal est ${formaterTaux(plancher)}. Laissez vide pour le taux légal.`);
    setErreurTaux(null);
    majReglages({ tauxContrat: lu });
  };

  const exporter = async () => {
    const contenu = new Blob([JSON.stringify(etat.donnees, null, 1)], { type: 'application/json' });
    try {
      const issue = await partagerFichier({ nom: `sonnant-${etat.aujourdhui}.json`, type: 'application/json', contenu });
      if (issue === 'telecharge') annoncer('Sauvegarde téléchargée');
      if (issue === 'indisponible') annoncer('La sauvegarde se crée dans l’app installée, pas dans cet aperçu.');
    } catch (e) {
      annoncerErreur(e);
    }
  };

  const importer = async (f: File | undefined) => {
    if (!f) return;
    let lues: Donnees | null = null;
    try {
      lues = f.size < 20_000_000 ? lireDonnees(JSON.parse(await f.text())) : null;
    } catch {
      lues = null;
    }
    if (fichier.current) fichier.current.value = '';
    if (!lues) return annoncer('Ce fichier n’est pas une sauvegarde Sonnant lisible. Rien n’a été changé.');
    if (etat.donnees.factures.length === 0) appliquer(lues);
    else setImport(lues);
  };

  const appliquer = (d: Donnees) => {
    remplacerDonnees(d);
    setImport(null);
    setTaux(d.reglages.tauxContrat === null ? '' : montantPourChamp(d.reglages.tauxContrat));
    setErreurTaux(null);
    annoncer(`${d.factures.length} ${d.factures.length > 1 ? 'factures importées' : 'facture importée'}`);
  };

  const gerer = async () => {
    try {
      const url = await (await boutique()).gerer();
      if (url) location.assign(url);
      else annoncer('Aucun abonnement à gérer sur cet appareil.');
    } catch (e) {
      annoncerErreur(e);
    }
  };

  return (
    <div className="reglages">
      <h1 tabIndex={-1}>Réglages</h1>

      <section className="carte-pro">
        <div>
          <strong>Sonnant Pro</strong>
          <small>{etat.pro ? 'Actif sur cet appareil' : 'Factures illimitées, mise en demeure et dossier en PDF'}</small>
        </div>
        {etat.pro && (mode === 'web' || mode === 'store') ? (
          <button type="button" className="bouton" onClick={() => void gerer()}>
            Gérer
          </button>
        ) : (
          <Lien vers={{ nom: 'pro' }} className="bouton">
            {etat.pro ? 'Voir' : 'Découvrir'}
          </Lien>
        )}
      </section>

      <section className="bloc">
        <h2>Vous</h2>
        <p className="note">Pour signer vos messages et vos lettres. Rien ne quitte votre appareil.</p>
        <Champ nom="nom" libelle="Nom ou société" valeur={emetteur.nom} onChange={(nom) => majEmetteur({ nom })} completer="organization" />
        <Champ nom="adresse" libelle="Adresse" lignes={3} valeur={emetteur.adresse} onChange={(adresse) => majEmetteur({ adresse })} completer="street-address" />
        <Champ nom="siret" libelle="SIRET" mode="text" valeur={emetteur.siret} onChange={(siret) => majEmetteur({ siret })} />
        <Champ nom="email" libelle="E-mail" type="email" valeur={emetteur.email} onChange={(email) => majEmetteur({ email })} completer="email" />
        <Champ nom="telephone" libelle="Téléphone" type="tel" valeur={emetteur.telephone} onChange={(telephone) => majEmetteur({ telephone })} completer="tel" />
        <Champ nom="iban" libelle="IBAN" valeur={emetteur.iban} onChange={(iban) => majEmetteur({ iban })} aide="Ajouté à vos relances pour que le client puisse payer tout de suite." />
      </section>

      <section className="bloc">
        <h2>Vos relances</h2>
        <Choix libelle="Rythme" valeur={reglages.rythme} onChange={(rythme) => majReglages({ rythme })} options={[{ id: 'souple', texte: 'Souple' }, { id: 'normal', texte: 'Normal' }, { id: 'rapide', texte: 'Rapide' }]} />
        <p className="note">{RYTHMES[reglages.rythme]}</p>
        <Champ
          nom="taux"
          libelle="Taux de pénalité de vos CGV"
          mode="decimal"
          suffixe="%"
          valeur={taux}
          onChange={setTaux}
          onBlur={validerTaux}
          erreur={erreurTaux}
          aide={`Proposé pour vos prochaines factures. Laissez vide pour le taux légal, ${formaterTaux(tauxPenalites(semestre, etat.taux).bp)} ce semestre.`}
        />
        {EST_NATIF && (
          <Interrupteur
            libelle="Me prévenir quand une étape arrive"
            aide="Une notification à 9 h, le jour même"
            actif={reglages.rappels}
            onChange={async (actif) => {
              if (actif && !(await autoriserRappels())) return annoncer('Autorisez les notifications de Sonnant dans les réglages du téléphone.');
              majReglages({ rappels: actif });
            }}
          />
        )}
      </section>

      <section className="bloc">
        <h2>Vos données</h2>
        <p className="note">Elles sont enregistrées sur cet appareil seulement. Gardez une sauvegarde ailleurs.</p>
        <LigneAction icone="partage" texte="Exporter une sauvegarde" onClick={() => void exporter()} />
        <LigneAction icone="importer" texte="Importer une sauvegarde" onClick={() => fichier.current?.click()} />
        <input ref={fichier} type="file" accept="application/json,.json" hidden onChange={(e) => void importer(e.target.files?.[0])} />
        <LigneAction icone="corbeille" texte="Tout effacer" danger onClick={() => setEffacer(true)} />
      </section>

      <p className="reglages-pied">
        <Lien vers={{ nom: 'legal' }}>Conditions, confidentialité, mentions légales</Lien>
        {EST_APERCU && <span>Version d’aperçu</span>}
      </p>

      {import_ && (
        <Feuillet titre="Remplacer vos factures ?" onFermer={() => setImport(null)}>
          <p>{`La sauvegarde contient ${import_.factures.length} ${import_.factures.length > 1 ? 'factures' : 'facture'}. Elle remplace ${etat.donnees.factures.length > 1 ? `les ${etat.donnees.factures.length} factures` : 'la facture'} de cet appareil.`}</p>
          <button type="button" className="bouton large" onClick={() => appliquer(import_)}>
            Remplacer
          </button>
          <button type="button" className="bouton bouton-second large" onClick={() => setImport(null)}>
            Garder mes factures
          </button>
        </Feuillet>
      )}
      {effacer && (
        <Feuillet titre="Tout effacer ?" onFermer={() => setEffacer(false)}>
          <p>Vos factures et vos réglages seront supprimés de cet appareil. Sans sauvegarde, vous ne pourrez pas les retrouver.</p>
          <button
            type="button"
            className="bouton bouton-danger large"
            onClick={() => {
              const avant = etat.donnees;
              remplacerDonnees(DONNEES_VIDES);
              setEffacer(false);
              setTaux('');
              annoncer('Tout est effacé', () => remplacerDonnees(avant));
              aller({ nom: 'accueil' });
            }}
          >
            Effacer mes données
          </button>
          <button type="button" className="bouton bouton-second large" onClick={() => setEffacer(false)}>
            Annuler
          </button>
        </Feuillet>
      )}
    </div>
  );
}
