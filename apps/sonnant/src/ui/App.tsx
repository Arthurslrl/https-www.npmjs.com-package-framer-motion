import { domAnimation, LazyMotion, MotionConfig } from 'motion/react';
import * as m from 'motion/react-m';
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { accorderBarre, suivreBarre } from '../appareil/barre';
import { useEtat, type Etat } from '../etat/magasin';
import { Annonces } from './annonce';
import { Lien } from './base';
import { Accueil, trier } from './ecrans/Accueil';
import { Calculateur } from './ecrans/Calculateur';
import { Demeure } from './ecrans/Demeure';
import { Ecrire } from './ecrans/Ecrire';
import { Encaisse } from './ecrans/Encaisse';
import { Fiche } from './ecrans/Fiche';
import { Formulaire } from './ecrans/Formulaire';
import { Legal } from './ecrans/Legal';
import { MurPro } from './ecrans/Pro';
import { Reglages } from './ecrans/Reglages';
import { Suites } from './ecrans/Suites';
import { Icone, type NomIcone } from './icones';
import { adresse, dernierSens, lireRoute, positionMemorisee, useAncre, type Route } from './routes';

const ONGLETS: { route: Route; texte: string; icone: NomIcone }[] = [
  { route: { nom: 'accueil' }, texte: 'À encaisser', icone: 'billets' },
  { route: { nom: 'encaisse' }, texte: 'Encaissé', icone: 'encaisse' },
  { route: { nom: 'reglages' }, texte: 'Réglages', icone: 'reglages' },
];

function Navigation({ route }: { route: Route }) {
  const actif = route.nom === 'encaisse' || route.nom === 'reglages' ? route.nom : route.nom === 'pro' || route.nom === 'legal' ? 'reglages' : 'accueil';
  return (
    <nav className="onglets-bas" aria-label="Navigation principale">
      {ONGLETS.map((o) => (
        <Lien key={o.texte} vers={o.route} aria-current={actif === o.route.nom ? 'page' : undefined}>
          <Icone nom={o.icone} />
          <span>{o.texte}</span>
        </Lien>
      ))}
      <Lien vers={{ nom: 'ajouter' }} className="ajouter">
        <Icone nom="plus" taille={24} />
        <span>Ajouter</span>
      </Lien>
    </nav>
  );
}

function contenu(route: Route, etat: Etat): ReactNode {
  if ('id' in route) {
    const facture = etat.donnees.factures.find((f) => f.id === route.id);
    if (!facture) {
      return (
        <section className="vide">
          <h1 tabIndex={-1}>Cette facture n’existe plus</h1>
          <Lien vers={{ nom: 'accueil' }} className="bouton large">
            Voir mes factures
          </Lien>
        </section>
      );
    }
    const communs = { etat, route, facture };
    if (route.nom === 'facture') return <Fiche {...communs} />;
    if (route.nom === 'modifier') return <Formulaire {...communs} />;
    if (route.nom === 'demeure') return <Demeure {...communs} />;
    if (route.nom === 'suites') return <Suites {...communs} />;
    if (route.nom === 'message') return <Ecrire {...communs} etape={route.etape} />;
  }
  if (route.nom === 'encaisse') return <Encaisse etat={etat} />;
  if (route.nom === 'reglages') return <Reglages etat={etat} />;
  if (route.nom === 'ajouter') return <Formulaire etat={etat} route={route} />;
  if (route.nom === 'pro') return <MurPro route={route} />;
  if (route.nom === 'legal') return <Legal route={route} />;
  return <Accueil etat={etat} />;
}

export function App() {
  const etat = useEtat((e) => e);
  const route = lireRoute(useAncre());
  const cle = adresse(route);
  const principal = useRef<HTMLElement>(null);
  const premier = useRef(true);

  useLayoutEffect(() => {
    if (!etat.pret) return;
    window.scrollTo(0, positionMemorisee());
    // Le titre reçoit le focus à chaque écran, pour que les lecteurs d'écran annoncent où l'on est.
    if (!premier.current) principal.current?.querySelector<HTMLElement>('.volet-courant h1')?.focus({ preventScroll: true });
    premier.current = false;
  }, [cle, etat.pret]);

  const decouverte = etat.donnees.factures.length === 0 && route.nom === 'accueil';
  useEffect(suivreBarre, []);
  // Après chaque rendu : l'écran, la facture ou son étape ont pu changer la couleur du haut.
  useEffect(accorderBarre);

  if (!etat.pret) return null;

  if (decouverte) {
    return (
      <Cadre>
        <main ref={principal} className="ecran">
          <div className="volet-courant">
            <Calculateur />
          </div>
        </main>
      </Cadre>
    );
  }

  const surFacture = route.nom === 'accueil' || 'id' in route;
  // Sur grand écran, la liste reste à gauche et une facture est toujours ouverte à droite.
  const tri = route.nom === 'accueil' ? trier(etat) : null;
  const parDefaut = tri ? (tri.aFaire[0] ?? tri.enAttente[0] ?? tri.aVenir[0]) : undefined;
  const idCourant = 'id' in route ? route.id : parDefaut?.id;

  return (
    <Cadre>
      {etat.alerte && (
        <p className="alerte" role="alert">
          {etat.alerte}
        </p>
      )}
      <div className={`coque${surFacture ? ' coque-double' : ''}`} data-ecran={route.nom}>
        <button type="button" className="lu passer" onClick={() => principal.current?.querySelector<HTMLElement>('h1')?.focus()}>
          Aller au contenu
        </button>
        <Navigation route={route} />
        {surFacture && route.nom !== 'accueil' && (
          <aside className="volet-liste" aria-label="Mes factures">
            <Accueil etat={etat} courante={idCourant} />
          </aside>
        )}
        <main ref={principal} className="ecran">
          <m.div key={cle} className="volet-courant" initial={dernierSens() === 'avant' ? { opacity: 0, x: 20 } : { opacity: 0 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}>
            {route.nom === 'accueil' ? <Accueil etat={etat} courante={idCourant} /> : contenu(route, etat)}
          </m.div>
        </main>
        {route.nom === 'accueil' && parDefaut && (
          <aside className="volet-defaut" aria-label={`Facture de ${parDefaut.client.nom}`}>
            <Fiche key={parDefaut.id} etat={etat} route={{ nom: 'facture', id: parDefaut.id }} facture={parDefaut} />
          </aside>
        )}
      </div>
    </Cadre>
  );
}

function Cadre({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <div className="haut-ecran" aria-hidden="true" />
        {children}
        <Annonces />
      </MotionConfig>
    </LazyMotion>
  );
}
