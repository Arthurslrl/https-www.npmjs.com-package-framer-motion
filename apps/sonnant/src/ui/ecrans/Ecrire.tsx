import { useMemo, useState } from 'react';
import { copier } from '../../appareil/partage';
import { estEmail, lienEmail, lienSms, lienWhatsapp, numeroInternational } from '../../domaine/contact';
import { NOM_ETAPE } from '../../domaine/etapes';
import { redigerMessage } from '../../domaine/messages';
import { decompte } from '../../domaine/penalites';
import type { Canal, EtapeId, Facture } from '../../domaine/types';
import { noterAction, type Etat } from '../../etat/magasin';
import { annoncer } from '../annonce';
import { Champ, Entete, Feuillet, Interrupteur, Lien } from '../base';
import { Icone, type NomIcone } from '../icones';
import { retour, type Route } from '../routes';

/** Le message est prêt : on le relit, on choisit par où il part, puis on confirme l'envoi. */
export function Ecrire({ etat, route, facture: f, etape }: { etat: Etat; route: Route; facture: Facture; etape: Exclude<EtapeId, 'demeure' | 'suites'> }) {
  const [geste, setGeste] = useState(false);
  const [long, setLong] = useState<string | null>(null);
  const [bref, setBref] = useState<string | null>(null);
  const [objet, setObjet] = useState<string | null>(null);
  const [version, setVersion] = useState<'mail' | 'court'>(estEmail(f.client.email) || !numeroInternational(f.client.telephone) ? 'mail' : 'court');
  const [parti, setParti] = useState<Canal | null>(null);

  const { emetteur } = etat.donnees.reglages;
  const compte = useMemo(() => decompte(f, etat.aujourdhui, etat.taux), [f, etat.aujourdhui, etat.taux]);
  const m = redigerMessage({ etape, facture: f, compte, emetteur, aujourdhui: etat.aujourdhui, geste });
  const texte = version === 'mail' ? (long ?? m.corps) : (bref ?? m.court);
  const sujet = objet ?? m.objet;
  const email = estEmail(f.client.email);
  const numero = numeroInternational(f.client.telephone);
  const frais = compte.penalites + compte.indemnite > 0 && compte.resteFacture > 0;

  const canaux: { canal: Canal; icone: NomIcone; nom: string; href: string }[] =
    version === 'mail'
      ? [{ canal: 'email', icone: 'mail', nom: email ? 'Ouvrir mon e-mail' : 'Ouvrir mon e-mail, sans adresse', href: lienEmail(email ? f.client.email : '', { objet: sujet, corps: texte }) }]
      : numero
        ? [
            { canal: 'sms', icone: 'sms', nom: 'SMS', href: lienSms(numero, texte) },
            { canal: 'whatsapp', icone: 'whatsapp', nom: 'WhatsApp', href: lienWhatsapp(numero, texte) },
          ]
        : [];

  return (
    <>
      <Entete titre={NOM_ETAPE[etape]} route={route} />
      <div className="ecrire">
        <div className="onglets" role="group" aria-label="Format du message">
          <button type="button" aria-pressed={version === 'mail'} onClick={() => setVersion('mail')}>
            E-mail
          </button>
          <button type="button" aria-pressed={version === 'court'} onClick={() => setVersion('court')}>
            SMS ou WhatsApp
          </button>
        </div>
        {etape === 'ferme' && frais && (
          <Interrupteur
            libelle="Renoncer aux frais s’il paie sous 8 jours"
            aide="Souvent le moyen le plus rapide d’être payé"
            actif={geste}
            onChange={(v) => {
              setGeste(v);
              setLong(null);
              setBref(null);
            }}
          />
        )}
        {version === 'mail' && <Champ nom="objet" libelle="Objet" valeur={sujet} onChange={setObjet} />}
        <Champ nom="message" libelle={`Message pour ${f.client.nom}`} valeur={texte} onChange={version === 'mail' ? setLong : setBref} lignes={version === 'mail' ? 16 : 7} />
        {!emetteur.nom.trim() && (
          <p className="note">
            Le message n’est pas signé. <Lien vers={{ nom: 'reglages' }}>Ajouter votre nom</Lien>
          </p>
        )}
        {version === 'court' && !numero && (
          <p className="note">
            Pas de numéro pour ce client. <Lien vers={{ nom: 'modifier', id: f.id }}>L’ajouter</Lien>, ou copiez le message.
          </p>
        )}
        <div className="envois">
          {canaux.map((c) => (
            <a key={c.canal} className="bouton" href={c.href} target={c.canal === 'whatsapp' ? '_blank' : undefined} rel="noreferrer" onClick={() => setParti(c.canal)}>
              <Icone nom={c.icone} /> {c.nom}
            </a>
          ))}
          <button
            type="button"
            className={`bouton ${canaux.length > 0 ? 'bouton-second' : ''}`}
            onClick={async () => {
              if (await copier(version === 'mail' ? `${sujet}\n\n${texte}` : texte)) setParti('copie');
              else annoncer('Copie refusée par l’appareil. Sélectionnez le texte et copiez-le à la main.');
            }}
          >
            <Icone nom="copier" /> Copier
          </button>
        </div>
      </div>
      {parti && (
        <Feuillet titre={parti === 'copie' ? 'Message copié. L’avez-vous envoyé ?' : 'Le message est parti ?'} onFermer={() => setParti(null)}>
          <p className="note">Sonnant ne voit pas vos envois. Confirmez, et l’étape suivante se programme.</p>
          <button
            type="button"
            className="bouton large"
            onClick={() => {
              noterAction(f.id, etape, parti, etat.aujourdhui);
              annoncer(`${NOM_ETAPE[etape]} notée`.replace('Rappel amical notée', 'Rappel amical noté'));
              retour(route);
            }}
          >
            Oui, c’est envoyé
          </button>
          <button type="button" className="bouton bouton-second large" onClick={() => setParti(null)}>
            Pas encore
          </button>
        </Feuillet>
      )}
    </>
  );
}
