import { useEffect, useState } from 'react';
import { copier } from '../../appareil/partage';
import { LIMITE_GRATUITE } from '../../config';
import { definirPro, useEtat } from '../../etat/magasin';
import dossier from '../../images/dossier.webp';
import lettre from '../../images/lettre.webp';
import { boutique, type Boutique, type Offre } from '../../pro/boutique';
import type { OffreId } from '../../pro/licence';
import { annoncer, annoncerErreur } from '../annonce';
import { Entete, Lien } from '../base';
import { Icone } from '../icones';
import { retour, type Route } from '../routes';

/** Les vraies pages produites par l'app, avec des noms fictifs. */
function Documents() {
  return (
    <div className="pro-documents" aria-hidden="true">
      <img src={dossier} alt="" width={560} height={792} />
      <img src={lettre} alt="" width={560} height={792} />
    </div>
  );
}

const AVANTAGES = [
  'Toutes vos factures en retard, sans limite',
  'La mise en demeure en PDF, prête à poster',
  'Le dossier complet pour le commissaire de justice ou le tribunal',
  'Des décomptes sans la mention Sonnant',
];

export function MurPro({ route, raison }: { route: Route; raison?: 'limite' }) {
  const pro = useEtat((e) => e.pro);
  const [offres, setOffres] = useState<Offre[] | null>(null);
  const [mode, setMode] = useState<Boutique['mode'] | null>(null);
  const [choix, setChoix] = useState<OffreId>('annuel');
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    let actif = true;
    void (async () => {
      const b = await boutique();
      if (!actif) return;
      setMode(b.mode);
      try {
        const lues = await b.offres();
        if (!actif) return;
        setOffres(lues);
        if (lues.length > 0 && !lues.some((o) => o.id === 'annuel')) setChoix(lues[0].id);
      } catch {
        if (actif) setOffres([]);
      }
    })();
    return () => {
      actif = false;
    };
  }, []);

  const tenter = async (action: () => Promise<void>) => {
    setOccupe(true);
    try {
      await action();
    } catch (e) {
      annoncerErreur(e);
    } finally {
      setOccupe(false);
    }
  };

  const acheter = () =>
    tenter(async () => {
      if ((await (await boutique()).acheter(choix)) === 'actif') {
        annoncer('Sonnant Pro est actif');
        if (!raison) retour(route);
      }
    });

  const restaurer = () => tenter(async () => annoncer((await (await boutique()).restaurer()) ? 'Achat retrouvé' : 'Aucun achat trouvé sur ce compte'));

  if (pro) {
    return (
      <>
        <Entete titre="Sonnant Pro" route={route} />
        <div className="pro">
          <p className="pro-actif">
            <Icone nom="coche" /> Pro est actif sur cet appareil.
          </p>
          <ul className="avantages">
            {AVANTAGES.map((a) => (
              <li key={a}>
                <Icone nom="coche" taille={18} /> {a}
              </li>
            ))}
          </ul>
          {mode === 'web' && (
            <>
              <button
                type="button"
                className="bouton bouton-second large"
                onClick={async () => {
                  const lien = await (await boutique()).lienActivation?.();
                  annoncer(lien && (await copier(lien)) ? 'Lien copié' : 'Le lien n’a pas pu être copié.');
                }}
              >
                <Icone nom="copier" /> Copier mon lien d’activation
              </button>
              <p className="note">Ouvrez-le sur votre autre appareil pour y activer Pro. Gardez-le pour vous : il sert aussi si vous changez de téléphone.</p>
            </>
          )}
          {mode === 'apercu' && (
            <button type="button" className="bouton bouton-second large" onClick={() => definirPro(false)}>
              Revenir à la version gratuite
            </button>
          )}
        </div>
      </>
    );
  }

  const choisie = offres?.find((o) => o.id === choix);
  return (
    <>
      <Entete titre="Sonnant Pro" route={route} />
      <div className="pro">
        <p className="pro-titre">Récupérez une seule indemnité de 40&nbsp;€, et l’année est payée.</p>
        {raison === 'limite' && <p>{`La version gratuite suit ${LIMITE_GRATUITE} factures à la fois. Réglez-⁠en une, ou passez à Pro pour en ajouter.`}</p>}
        <Documents />
        <ul className="avantages">
          {AVANTAGES.map((a) => (
            <li key={a}>
              <Icone nom="coche" taille={18} /> {a}
            </li>
          ))}
        </ul>

        {offres === null && <p className="note">Chargement des offres…</p>}
        {offres?.length === 0 && mode !== 'fermee' && <p className="note-erreur">Les offres ne se chargent pas. Vérifiez votre connexion, puis revenez sur cet écran.</p>}
        {offres && offres.length > 0 && (
          <fieldset className="offres">
            <legend className="lu">Choisissez une offre</legend>
            {offres.map((o) => (
              <label key={o.id}>
                <input type="radio" name="offre" value={o.id} checked={choix === o.id} onChange={() => setChoix(o.id)} />
                <span>
                  <strong>{o.id === 'annuel' ? 'Un an' : 'Un mois'}</strong>
                  {o.parMois && <small>{`soit ${o.parMois} par mois`}</small>}
                </span>
                <span className="montant">{o.prix}</span>
              </label>
            ))}
          </fieldset>
        )}

        {mode === 'fermee' ? (
          <p className="encart">Les abonnements ne sont pas encore ouverts. Les relances et le calcul restent gratuits.</p>
        ) : (
          <button type="button" className="bouton large" disabled={occupe || !choisie} onClick={() => void acheter()}>
            {occupe ? 'Un instant…' : mode === 'apercu' ? 'Essayer Pro sans payer' : 'Passer à Pro'}
          </button>
        )}
        {mode === 'apercu' ? (
          <p className="note">Version d’essai : aucun paiement n’est demandé et rien n’est débité.</p>
        ) : (
          choisie && mode !== 'fermee' && <p className="note">{`${choisie.prix} ${choisie.id === 'annuel' ? 'par an' : 'par mois'}, renouvelé automatiquement. Vous résiliez quand vous voulez dans les réglages.`}</p>
        )}
        <p className="note pro-liens">
          {mode === 'store' && (
            <button type="button" className="lien" onClick={() => void restaurer()} disabled={occupe}>
              Restaurer un achat
            </button>
          )}
          <Lien vers={{ nom: 'legal' }}>Conditions et confidentialité</Lien>
        </p>
      </div>
    </>
  );
}
