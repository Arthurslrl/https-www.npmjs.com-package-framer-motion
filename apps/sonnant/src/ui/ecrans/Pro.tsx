import { useEffect, useState, type FormEvent } from 'react';
import { DANS_SAFARI } from '../../appareil/iphone';
import { copier } from '../../appareil/partage';
import { LIMITE_GRATUITE } from '../../config';
import { definirPro, useEtat } from '../../etat/magasin';
import dossier from '../../images/dossier.webp';
import lettre from '../../images/lettre.webp';
import { boutique, type Boutique, type Offre } from '../../pro/boutique';
import type { OffreId } from '../../pro/licence';
import { annoncer, annoncerErreur } from '../annonce';
import { Champ, Entete, Feuillet, Lien } from '../base';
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

/** Colle un lien d'activation. Indispensable sur iPhone : le lien s'ouvre dans Safari, jamais dans l'app installée. */
function Activer({ onFermer }: { onFermer: () => void }) {
  const [lien, setLien] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const valider = async (e: FormEvent) => {
    e.preventDefault();
    setOccupe(true);
    try {
      await (await boutique()).activer?.(lien);
      annoncer('Sonnant Pro est actif');
      onFermer();
    } catch (x) {
      setErreur(x instanceof Error ? x.message : 'Réessayez dans un instant.');
      setOccupe(false);
    }
  };
  return (
    <Feuillet titre="Activer Pro" onFermer={onFermer}>
      <form onSubmit={(e) => void valider(e)} noValidate>
        <Champ
          nom="lien"
          libelle="Lien d’activation"
          valeur={lien}
          onChange={(v) => {
            setLien(v);
            setErreur(null);
          }}
          erreur={erreur}
          aide="Copiez-le là où vous avez payé : Réglages, Sonnant Pro."
        />
        <button type="submit" className="bouton large" disabled={occupe || !lien.trim()}>
          {occupe ? 'Un instant…' : 'Activer Pro'}
        </button>
      </form>
    </Feuillet>
  );
}

export function MurPro({ route, raison }: { route: Route; raison?: 'limite' }) {
  const pro = useEtat((e) => e.pro);
  const [offres, setOffres] = useState<Offre[] | null>(null);
  const [mode, setMode] = useState<Boutique['mode'] | null>(null);
  const [choix, setChoix] = useState<OffreId>('annuel');
  const [occupe, setOccupe] = useState(false);
  const [activer, setActiver] = useState(false);
  const [lien, setLien] = useState<string | null>(null);

  // Lu d'avance : Safari refuse la copie si elle n'a pas lieu au moment même où l'on touche le bouton.
  useEffect(() => {
    if (pro) void boutique().then(async (b) => setLien((await b.lienActivation?.()) ?? null));
  }, [pro]);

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
                disabled={!lien}
                onClick={async () => annoncer(lien && (await copier(lien)) ? 'Lien copié' : 'Le lien n’a pas pu être copié.')}
              >
                <Icone nom="copier" /> Copier mon lien d’activation
              </button>
              <p className="note">
                {DANS_SAFARI ? 'Copiez ce lien, puis collez-le dans l’app installée : Réglages, Sonnant Pro. ' : 'Ouvrez-le sur votre autre appareil pour y activer Pro. Sur iPhone, collez-le dans l’app : Réglages, Sonnant Pro. '}
                Gardez-le pour vous : il sert aussi si vous changez de téléphone.
              </p>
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
          {mode === 'web' && (
            <button type="button" className="lien" onClick={() => setActiver(true)}>
              J’ai déjà un lien d’activation
            </button>
          )}
          <Lien vers={{ nom: 'legal' }}>Conditions et confidentialité</Lien>
        </p>
        {activer && <Activer onFermer={() => setActiver(false)} />}
      </div>
    </>
  );
}
