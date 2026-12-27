import { useMemo, useState } from 'react';
import { copier, partagerFichier } from '../../appareil/partage';
import { EST_APERCU } from '../../config';
import { dateLongue, estJour } from '../../domaine/dates';
import { delaiDemeure } from '../../domaine/etapes';
import { lettreDemeure } from '../../domaine/messages';
import { decompte } from '../../domaine/penalites';
import type { Facture } from '../../domaine/types';
import { majReglages, noterAction, remplacerFacture, type Etat } from '../../etat/magasin';
import { annoncer, annoncerErreur } from '../annonce';
import { Champ, Entete, Feuillet } from '../base';
import { Icone } from '../icones';
import { insecable } from '../presentation';
import { aller, retour, type Route } from '../routes';

export function Demeure({ etat, route, facture: f }: { etat: Etat; route: Route; facture: Facture }) {
  const { reglages } = etat.donnees;
  const { emetteur } = reglages;
  const [occupe, setOccupe] = useState(false);
  const [confirmer, setConfirmer] = useState(false);
  const [date, setDate] = useState(etat.aujourdhui);
  // Les champs restent à l'écran tant qu'on n'a pas quitté la page, même une fois remplis.
  const [manquait] = useState({ nom: !emetteur.nom.trim(), adresse: !emetteur.adresse.trim(), client: !f.client.adresse.trim() });

  const compte = useMemo(() => decompte(f, etat.aujourdhui, etat.taux), [f, etat.aujourdhui, etat.taux]);
  const lettre = lettreDemeure({ facture: f, compte, emetteur, aujourdhui: etat.aujourdhui, delai: delaiDemeure(reglages.rythme) });
  const complet = emetteur.nom.trim() && emetteur.adresse.trim() && f.client.adresse.trim();
  const majEmetteur = (modif: Partial<typeof emetteur>) => majReglages({ emetteur: { ...emetteur, ...modif } });
  const dateValable = estJour(date) && date <= etat.aujourdhui;

  const creer = async () => {
    if (!etat.pro) return aller({ nom: 'pro' });
    if (!complet) return annoncer('Complétez les adresses en haut de l’écran.');
    if (EST_APERCU) {
      const ok = await copier([lettre.objet, ...lettre.paragraphes].join('\n\n'));
      return annoncer(ok ? 'Texte copié. Le PDF se crée dans l’app installée.' : 'Le PDF se crée dans l’app installée, pas dans cet aperçu.');
    }
    setOccupe(true);
    try {
      const { pdfDemeure } = await import('../../pdf/documents');
      const issue = await partagerFichier(await pdfDemeure({ facture: f, compte, emetteur, aujourdhui: etat.aujourdhui, lettre }));
      if (issue === 'telecharge') annoncer('Lettre téléchargée');
    } catch (e) {
      annoncerErreur(e);
    } finally {
      setOccupe(false);
    }
  };

  return (
    <>
      <Entete titre="Mise en demeure" route={route} />
      <div className="demeure">
        {(manquait.nom || manquait.adresse || manquait.client) && (
          <section className="bloc">
            <h2>À compléter</h2>
            {manquait.nom && <Champ nom="moi" libelle="Votre nom ou votre société" valeur={emetteur.nom} onChange={(nom) => majEmetteur({ nom })} completer="organization" />}
            {manquait.adresse && <Champ nom="mon-adresse" libelle="Votre adresse" lignes={3} valeur={emetteur.adresse} onChange={(adresse) => majEmetteur({ adresse })} completer="street-address" />}
            {manquait.client && <Champ nom="son-adresse" libelle={`Adresse de ${f.client.nom}`} lignes={3} valeur={f.client.adresse} onChange={(adresse) => remplacerFacture({ ...f, client: { ...f.client, adresse } })} />}
          </section>
        )}

        <section className="papier" aria-label="Aperçu de la lettre">
          <div className="papier-haut">
            <address>{[emetteur.nom || 'Votre nom', emetteur.adresse || 'Votre adresse', emetteur.siret && `SIRET ${emetteur.siret}`].filter(Boolean).join('\n')}</address>
            <address>{[f.client.nom, f.client.adresse || 'Adresse du client'].join('\n')}</address>
          </div>
          <p>{`Le ${dateLongue(etat.aujourdhui)}`}</p>
          <p>
            <strong>{insecable(lettre.objet)}</strong>
          </p>
          {lettre.paragraphes.map((p) => (
            <p key={p}>{insecable(p)}</p>
          ))}
          <p>{emetteur.nom}</p>
        </section>

        <button type="button" className="bouton large" onClick={() => void creer()} disabled={occupe}>
          <Icone nom={etat.pro ? 'lettre' : 'cadenas'} />
          {occupe ? 'Création…' : etat.pro ? 'Créer la lettre en PDF' : 'Débloquer la lettre'}
        </button>
        <a className="bouton bouton-second large" href="https://www.laposte.fr/lettre-recommandee" target="_blank" rel="noreferrer">
          <Icone nom="sortie" /> Envoyer en recommandé sur laposte.fr
        </a>
        <p className="note">Importez-y le PDF : La Poste l’imprime, le remet contre signature et garde la preuve. Signez la lettre si vous l’envoyez vous-même.</p>
        <button type="button" className="bouton bouton-second large" onClick={() => setConfirmer(true)}>
          <Icone nom="coche" /> J’ai envoyé la lettre
        </button>
      </div>
      {confirmer && (
        <Feuillet titre="Quand l’avez-vous envoyée ?" onFermer={() => setConfirmer(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!dateValable) return;
              noterAction(f.id, 'demeure', 'recommande', date);
              annoncer('Mise en demeure notée');
              retour(route);
            }}
          >
            <Champ nom="envoyee" libelle="Date d’envoi" type="date" max={etat.aujourdhui} valeur={date} onChange={setDate} erreur={dateValable ? null : 'Choisissez une date passée ou aujourd’hui.'} aide={f.client.type === 'particulier' ? 'Les intérêts courent à partir de cette date.' : undefined} />
            <button type="submit" className="bouton large">
              Noter l’envoi
            </button>
          </form>
        </Feuillet>
      )}
    </>
  );
}
