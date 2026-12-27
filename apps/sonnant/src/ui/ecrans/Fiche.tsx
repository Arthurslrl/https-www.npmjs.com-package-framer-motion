import * as m from 'motion/react-m';
import { useState } from 'react';
import { EST_NATIF, partagerFichier } from '../../appareil/partage';
import { EST_APERCU } from '../../config';
import { evenementAgenda } from '../../domaine/agenda';
import { formaterEuros, formaterTaux, lireMontant, montantPourChamp } from '../../domaine/argent';
import { recu } from '../../domaine/bilan';
import { ajouterJours, dateCourte, dateLongue, ecartJours, estJour } from '../../domaine/dates';
import { NOM_ETAPE, ORDRE, prochaineEtape, type ProchaineEtape } from '../../domaine/etapes';
import { decompte, prescription, type Decompte } from '../../domaine/penalites';
import type { EtapeId, Facture } from '../../domaine/types';
import { clore, noterPaiement, noterPromesse, remplacerFacture, retirerAction, retirerPaiement, rouvrir, supprimerFacture, type Etat } from '../../etat/magasin';
import { methode, NOM_CANAL } from '../../pdf/libelles';
import { annoncer, annoncerErreur } from '../annonce';
import { Champ, Entete, Feuillet, Lien, LigneAction, Montant } from '../base';
import { Medaillon } from '../Billet';
import { Icone } from '../icones';
import { routeEtape, statut, teinte, VERBE } from '../presentation';
import { aller, remplacer, type Route } from '../routes';

type Panneau = 'paiement' | 'promesse' | 'menu' | null;

export function Fiche({ etat, route, facture: f }: { etat: Etat; route: Route; facture: Facture }) {
  const [panneau, setPanneau] = useState<Panneau>(null);
  const { aujourdhui, taux, donnees } = etat;
  const suite = prochaineEtape(f, aujourdhui, donnees.reglages.rythme);
  const compte = decompte(f, aujourdhui, taux);
  const enRetard = f.echeance < aujourdhui;
  const fermer = () => setPanneau(null);

  return (
    <article className="fiche">
      <div className={`fiche-haut teinte-${teinte(f, suite, aujourdhui)}`}>
        <Entete titre={f.client.nom} route={route} menu={() => setPanneau('menu')} />
        <div className="fiche-somme">
          <div>
            <p>{f.soldeeLe ? 'Vous avez reçu' : enRetard ? 'Doit aujourd’hui' : 'Doit'}</p>
            <Montant centimes={f.soldeeLe ? recu(f) : compte.total} className="fiche-montant" />
            <p>{statut(f, suite, aujourdhui)}</p>
          </div>
          {f.soldeeLe ? <Tampon /> : compte.joursRetard > 0 && <Medaillon graine={f.client.nom} jours={compte.joursRetard} />}
        </div>
      </div>

      {!f.soldeeLe && (
        <div className="fiche-gestes">
          {suite && enRetard && (
            <Lien vers={routeEtape(f.id, suite.etape)} className={`bouton large${suite.due ? '' : ' bouton-second'}`}>
              {VERBE[suite.etape]}
            </Lien>
          )}
          <div className="deux">
            <button type="button" className={`bouton ${suite && enRetard ? 'bouton-second' : ''}`} onClick={() => setPanneau('paiement')}>
              Il a payé
            </button>
            <button type="button" className="bouton bouton-second" onClick={() => setPanneau('promesse')}>
              Il promet de payer
            </button>
          </div>
        </div>
      )}
      {!f.soldeeLe && compte.resteFacture === 0 && compte.total > 0 && <FraisRestants facture={f} compte={compte} aujourdhui={aujourdhui} />}

      <Detail facture={f} compte={compte} />
      {!f.soldeeLe && <Frise facture={f} suite={suite} enRetard={enRetard} />}
      {f.soldeeLe && f.actions.length > 0 && <Historique facture={f} />}
      {!f.soldeeLe && <Prescription facture={f} aujourdhui={aujourdhui} />}
      {f.soldeeLe && (
        <button type="button" className="bouton bouton-second large" onClick={() => rouvrir(f.id)}>
          Rouvrir la facture
        </button>
      )}

      {panneau === 'paiement' && <PanneauPaiement facture={f} etat={etat} onFermer={fermer} />}
      {panneau === 'promesse' && <PanneauPromesse facture={f} etat={etat} onFermer={fermer} />}
      {panneau === 'menu' && <PanneauMenu facture={f} etat={etat} compte={compte} suite={suite} onFermer={fermer} />}
    </article>
  );
}

function Tampon() {
  return (
    <m.span className="tampon" initial={{ scale: 1.7, opacity: 0, rotate: -16 }} animate={{ scale: 1, opacity: 1, rotate: -9 }} transition={{ type: 'spring', stiffness: 420, damping: 24, delay: 0.15 }}>
      Réglée
    </m.span>
  );
}

function FraisRestants({ facture: f, compte, aujourdhui }: { facture: Facture; compte: Decompte; aujourdhui: string }) {
  return (
    <section className="encart">
      <p>
        La facture est payée. Il reste <strong>{formaterEuros(compte.total)}</strong> de frais de retard : continuez à les réclamer, ou classez le dossier.
      </p>
      <button
        type="button"
        className="bouton bouton-second"
        onClick={() => {
          clore(f.id, aujourdhui);
          annoncer('Dossier classé', () => rouvrir(f.id));
        }}
      >
        Classer sans réclamer
      </button>
    </section>
  );
}

function Detail({ facture: f, compte: k }: { facture: Facture; compte: Decompte }) {
  const pro = f.client.type === 'entreprise';
  const titre = [f.numero && `Facture ${f.numero}`, f.objet].filter(Boolean).join(', ') || 'Facture';
  return (
    <section className="bloc">
      <h2>Le détail</h2>
      <dl className="somme">
        <div>
          <dt>
            {titre}
            <small>{`échue le ${dateLongue(f.echeance)}`}</small>
          </dt>
          <dd>{formaterEuros(k.facture)}</dd>
        </div>
        {k.penalites > 0 && (
          <div>
            <dt>
              {pro ? 'Pénalités de retard' : 'Intérêts au taux légal'}
              {k.parJour > 0 && <small>{`${formaterEuros(k.parJour)} de plus chaque jour`}</small>}
            </dt>
            <dd>{formaterEuros(k.penalites)}</dd>
          </div>
        )}
        {k.indemnite > 0 && (
          <div>
            <dt>Indemnité de recouvrement</dt>
            <dd>{formaterEuros(k.indemnite)}</dd>
          </div>
        )}
        {f.paiements.map((p) => (
          <div key={p.id}>
            <dt>
              Versement
              <small>{`reçu le ${dateLongue(p.date)}`}</small>
              <button
                type="button"
                className="lien"
                onClick={() => {
                  retirerPaiement(f.id, p.id);
                  annoncer('Versement retiré', () => remplacerFacture(f));
                }}
              >
                Retirer
              </button>
            </dt>
            <dd>{formaterEuros(-p.montant)}</dd>
          </div>
        ))}
        {!f.soldeeLe && (
          <div className="somme-total">
            <dt>Total dû</dt>
            <dd>{formaterEuros(k.total)}</dd>
          </div>
        )}
      </dl>
      {k.lignes.length > 0 && (
        <details>
          <summary>Voir le calcul</summary>
          <table>
            <thead>
              <tr>
                <th scope="col">Période</th>
                <th scope="col">Taux</th>
                <th scope="col">Pénalités</th>
              </tr>
            </thead>
            <tbody>
              {k.lignes.map((l) => (
                <tr key={l.du}>
                  <td>
                    {`${dateCourte(l.du)} au ${dateCourte(l.au)} ${l.au.slice(0, 4)}`}
                    <small>{`${l.jours} ${l.jours > 1 ? 'jours' : 'jour'} sur ${formaterEuros(l.base)}`}</small>
                  </td>
                  <td>{formaterTaux(l.taux)}</td>
                  <td>{formaterEuros(l.montant)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note">{methode(f, k)}</p>
        </details>
      )}
      {!pro && k.lignes.length === 0 && k.joursRetard > 0 && !f.soldeeLe && <p className="note">Un particulier ne doit pas d’indemnité de 40&nbsp;€. Les intérêts courent à partir de la mise en demeure.</p>}
    </section>
  );
}

function Frise({ facture: f, suite, enRetard }: { facture: Facture; suite: ProchaineEtape | null; enRetard: boolean }) {
  const faites = (e: EtapeId) => f.actions.filter((a) => a.etape === e);
  const derniere = f.actions.at(-1);
  return (
    <section className="bloc">
      <h2>Les étapes</h2>
      <ol className="frise">
        {ORDRE.map((etape) => {
          const actions = faites(etape);
          const prochaine = suite?.etape === etape;
          const etatEtape = actions.length > 0 ? 'faite' : prochaine ? 'prochaine' : 'apres';
          return (
            <li key={etape} className={`frise-${etatEtape}`}>
              <span className="frise-point" aria-hidden="true">
                {actions.length > 0 && <Icone nom="coche" taille={15} />}
              </span>
              <div>
                <strong>{NOM_ETAPE[etape]}</strong>
                {actions.map((a) => (
                  <small key={a.id}>
                    {`${etape === 'suites' ? 'Lancée' : etape === 'rappel' ? 'Envoyé' : 'Envoyée'} le ${dateLongue(a.date)}${a.canal === 'autre' ? '' : `, ${NOM_CANAL[a.canal]}`}`}
                    {a === derniere && (
                      <button
                        type="button"
                        className="lien"
                        onClick={() => {
                          retirerAction(f.id, a.id);
                          annoncer('Étape retirée', () => remplacerFacture(f));
                        }}
                      >
                        Retirer
                      </button>
                    )}
                  </small>
                ))}
                {prochaine && <small>{suite.due ? 'À faire maintenant' : `Le ${dateLongue(suite.date)}`}</small>}
              </div>
              {enRetard && actions.length === 0 && !prochaine && (
                <Lien vers={routeEtape(f.id, etape)} className="lien" aria-label={`Ouvrir : ${NOM_ETAPE[etape]}`}>
                  Ouvrir
                </Lien>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Historique({ facture: f }: { facture: Facture }) {
  return (
    <section className="bloc">
      <h2>Les démarches</h2>
      <ul className="historique">
        {f.actions.map((a) => (
          <li key={a.id}>
            <span>{NOM_ETAPE[a.etape]}</span>
            <small>{dateLongue(a.date)}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Prescription({ facture: f, aujourdhui }: { facture: Facture; aujourdhui: string }) {
  const limite = prescription(f);
  const reste = ecartJours(aujourdhui, limite);
  if (reste < 0) return <p className="note-erreur">{`Le délai pour agir en justice est passé depuis le ${dateLongue(limite)}. Votre client peut encore payer, mais plus y être forcé.`}</p>;
  const texte = `Vous pouvez agir en justice jusqu’au ${dateLongue(limite)}. Une relance ou une mise en demeure ne repousse pas cette date.`;
  return <p className={reste <= 90 ? 'note-erreur' : 'note'}>{texte}</p>;
}

function PanneauPaiement({ facture: f, etat, onFermer }: { facture: Facture; etat: Etat; onFermer: () => void }) {
  const [date, setDate] = useState(etat.aujourdhui);
  const [saisie, setSaisie] = useState<string | null>(null);
  const [essaye, setEssaye] = useState(false);
  const dateValable = estJour(date) && date <= etat.aujourdhui;
  const compte = decompte(f, dateValable ? date : etat.aujourdhui, etat.taux);
  const texte = saisie ?? montantPourChamp(compte.total);
  const montant = lireMontant(texte);
  const propositions = [
    { texte: 'Tout', valeur: compte.total },
    ...(compte.resteFacture > 0 && compte.resteFacture !== compte.total ? [{ texte: 'La facture seule', valeur: compte.resteFacture }] : []),
  ];

  const valider = () => {
    setEssaye(true);
    if (montant === null || !dateValable) return;
    const reglee = noterPaiement(f.id, montant, date);
    onFermer();
    annoncer(reglee ? 'Facture réglée' : `${formaterEuros(montant)} notés`);
  };

  return (
    <Feuillet titre="Combien avez-vous reçu ?" onFermer={onFermer}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          valider();
        }}
      >
        <div className="propositions">
          {propositions.map((p) => (
            <button key={p.texte} type="button" aria-pressed={montant === p.valeur} onClick={() => setSaisie(montantPourChamp(p.valeur))}>
              {p.texte}
              <strong>{formaterEuros(p.valeur)}</strong>
            </button>
          ))}
        </div>
        <Champ nom="recu" libelle="Somme reçue" mode="decimal" suffixe="€" valeur={texte} onChange={setSaisie} erreur={essaye && montant === null ? 'Tapez la somme reçue.' : null} />
        <Champ nom="recuLe" libelle="Reçue le" type="date" max={etat.aujourdhui} valeur={date} onChange={setDate} erreur={essaye && !dateValable ? 'Choisissez une date passée ou aujourd’hui.' : null} />
        <button type="submit" className="bouton large">
          Noter le paiement
        </button>
      </form>
    </Feuillet>
  );
}

function PanneauPromesse({ facture: f, etat, onFermer }: { facture: Facture; etat: Etat; onFermer: () => void }) {
  const [date, setDate] = useState(f.promesse && f.promesse >= etat.aujourdhui ? f.promesse : ajouterJours(etat.aujourdhui, 7));
  const valable = estJour(date) && date >= etat.aujourdhui;
  return (
    <Feuillet titre="Quand promet-il de payer ?" onFermer={onFermer}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!valable) return;
          noterPromesse(f.id, date);
          annoncer(`Relances en pause jusqu’au ${dateLongue(date)}`);
          onFermer();
        }}
      >
        <Champ nom="promesse" libelle="Date promise" type="date" min={etat.aujourdhui} valeur={date} onChange={setDate} erreur={valable ? null : 'Choisissez aujourd’hui ou une date à venir.'} aide="Les relances s’arrêtent jusque-là et reprennent le lendemain si rien n’arrive." />
        <button type="submit" className="bouton large">
          Mettre en pause
        </button>
        {f.promesse && (
          <button
            type="button"
            className="bouton bouton-second large"
            onClick={() => {
              noterPromesse(f.id, null);
              onFermer();
            }}
          >
            Retirer la promesse
          </button>
        )}
      </form>
    </Feuillet>
  );
}

function PanneauMenu({ facture: f, etat, compte, suite, onFermer }: { facture: Facture; etat: Etat; compte: Decompte; suite: ProchaineEtape | null; onFermer: () => void }) {
  const partager = async (creer: () => Promise<Parameters<typeof partagerFichier>[0]>) => {
    try {
      const issue = await partagerFichier(await creer());
      if (issue === 'telecharge') annoncer('Fichier téléchargé');
      if (issue === 'indisponible') annoncer('Les fichiers se créent dans l’app installée, pas dans cet aperçu.');
    } catch (e) {
      annoncerErreur(e);
    }
    onFermer();
  };
  return (
    <Feuillet titre={f.client.nom} onFermer={onFermer}>
      <LigneAction icone="crayon" texte="Modifier la facture" onClick={() => aller({ nom: 'modifier', id: f.id })} />
      {compte.total > 0 && !f.soldeeLe && (
        <LigneAction
          icone="partage"
          texte="Envoyer le décompte en PDF"
          note="Le calcul détaillé, à joindre à une relance"
          onClick={() =>
            void partager(async () => {
              if (EST_APERCU) return { nom: '', type: '', contenu: new Blob() };
              const { pdfDecompte } = await import('../../pdf/documents');
              return pdfDecompte({ facture: f, compte, emetteur: etat.donnees.reglages.emetteur, aujourdhui: etat.aujourdhui, signe: !etat.pro });
            })
          }
        />
      )}
      {!EST_NATIF && suite && !suite.due && (
        <LigneAction
          icone="agenda"
          texte="Ajouter à mon agenda"
          note={`${NOM_ETAPE[suite.etape]}, le ${dateLongue(suite.date)}`}
          onClick={() =>
            void partager(async () => ({
              nom: 'relance.ics',
              type: 'text/calendar',
              contenu: new Blob(
                [evenementAgenda({ id: `${f.id}-${suite.etape}`, jour: suite.date, titre: `${NOM_ETAPE[suite.etape]} : ${f.client.nom}`, description: `${formaterEuros(compte.total)} dus.`, creeLe: new Date() })],
                { type: 'text/calendar' },
              ),
            }))
          }
        />
      )}
      <LigneAction
        icone="corbeille"
        texte="Supprimer la facture"
        danger
        onClick={() => {
          onFermer();
          const annuler = supprimerFacture(f.id);
          remplacer({ nom: 'accueil' });
          annoncer('Facture supprimée', annuler);
        }}
      />
    </Feuillet>
  );
}
