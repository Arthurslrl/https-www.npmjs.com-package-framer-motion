import { Broadcast, CalendarDots, CaretUpDown, ChartBar, FilmSlate, GearSix, Lightning, Plus } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { aller, charger, choisirProjet, useHash, useMagasin } from './client';
import { Annonces, Attente, Fenetre, Marque } from './ui';
import { Depart } from './vues/Depart';
import { Entree } from './vues/Compte';
import { Faits } from './vues/Faits';
import { Reglages } from './vues/Reglages';
import { Resultats } from './vues/Resultats';
import { Semaine } from './vues/Semaine';
import { Bibliotheque, Editeur } from './vues/Studio';
import { Veille } from './vues/Veille';

const ONGLETS = [['semaine', 'Semaine', CalendarDots], ['faits', 'Faits', Lightning], ['studio', 'Studio', FilmSlate], ['veille', 'Veille', Broadcast], ['resultats', 'Résultats', ChartBar]] as const;
const TITRES: Record<string, string> = { semaine: 'Semaine', faits: 'Faits', studio: 'Studio', veille: 'Veille', resultats: 'Résultats', reglages: 'Réglages', depart: 'Nouveau projet' };

export function App() {
  const hash = useHash();
  const { moi, etat } = useMagasin();
  const [panne, setPanne] = useState('');
  const lancer = () => { setPanne(''); charger().catch((e: Error) => setPanne(e.message)); };
  useEffect(lancer, []);
  const [route = 'semaine', ...suite] = (hash || 'semaine').split('-');
  const id = suite.join('-');
  useEffect(() => { scrollTo(0, 0); document.title = `${TITRES[route] ?? 'Tambour'} · Tambour`; }, [hash]);
  /** L'app en ligne travaille aussi sans cette page : on relit l'état quand on y revient. */
  useEffect(() => {
    const f = () => { if (!document.hidden && !__APERCU__) charger().catch(() => {}); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);

  if (panne) return <div className="entree"><header><Marque /></header><main><div className="panneau"><h1>Tambour ne répond pas</h1><p>{panne}</p><button className="b b-fort" onClick={lancer}>Réessayer</button></div></main></div>;
  if (moi === undefined) return <div className="entree"><header><Marque /></header><main><Attente taille={34} /></main></div>;
  if (moi === null || route === 'nouveau') return <><Entree /><Annonces /></>;
  if (!etat || route === 'depart') return <><Depart /><Annonces /></>;

  const aFaire = etat.contenus.filter((c) => c.statut === 'a_valider').length + etat.publications.filter((p) => p.statut === 'a_faire').length;
  return (
    <div className="app">
      <a className="b b-encre vh" href="#vue" onClick={(e) => { e.preventDefault(); document.getElementById('vue')?.focus(); }}>Aller au contenu</a>
      <aside className="rail">
        <Marque href={__APERCU__ ? '#accueil' : '#semaine'} />
        <nav aria-label="Navigation">{ONGLETS.map(([r, nom, Icone]) => <a key={r} href={`#${r}`} aria-current={route === r ? 'page' : undefined}><Icone size={23} weight={route === r ? 'fill' : 'bold'} />{nom}{r === 'semaine' && aFaire > 0 && <span className="chiffres" aria-label={`${aFaire} à traiter`}>{aFaire}</span>}</a>)}</nav>
        <div className="rail-bas">
          <nav aria-label="Réglages"><a href="#reglages" aria-current={route === 'reglages' ? 'page' : undefined}><GearSix size={23} weight={route === 'reglages' ? 'fill' : 'bold'} />Réglages</a></nav>
          <ChoixProjet />
        </div>
      </aside>
      <header className="haut-mobile"><ChoixProjet /><a className="b b-nu b-icone" href="#reglages" aria-label="Réglages"><GearSix size={24} weight="bold" /></a></header>
      <main className="corps" id="vue" tabIndex={-1} style={{ outline: 'none' }}>
        {etat.projet.exemple && <div className="bande-exemple"><span>Bocal est un exemple. L’app est imaginaire et ses résultats sont fictifs.</span><button onClick={() => aller('depart')}>Essayer avec mon app</button></div>}
        {route === 'faits' ? <Faits /> : route === 'studio' ? (id ? <Editeur key={id} id={id} /> : <Bibliotheque />) : route === 'veille' ? <Veille /> : route === 'resultats' ? <Resultats /> : route === 'reglages' ? <Reglages depart={id} /> : <Semaine />}
      </main>
      <nav className="onglets" aria-label="Navigation">{ONGLETS.map(([r, nom, Icone]) => <a key={r} href={`#${r}`} aria-current={route === r ? 'page' : undefined}><Icone size={23} weight={route === r ? 'fill' : 'bold'} />{nom}{r === 'semaine' && aFaire > 0 && <span className="chiffres" aria-label={`${aFaire} à traiter`}>{aFaire}</span>}</a>)}</nav>
      <Annonces />
    </div>
  );
}

function ChoixProjet() {
  const { moi, etat } = useMagasin();
  const [ouvert, setOuvert] = useState(false);
  const Pastille = ({ m }: { m: { nom: string; fond: string; accent: string } }) => <span className="pastille" style={{ background: m.fond, color: clair(m.fond) ? '#14131A' : '#fff' }} aria-hidden="true">{m.nom[0]?.toUpperCase()}</span>;
  return <>
    <button className="projet-choix" onClick={() => setOuvert(true)} aria-label={`Projet ${etat!.projet.nom}, changer`}><Pastille m={etat!.projet.marque} /><span>{etat!.projet.nom}</span><CaretUpDown size={17} weight="bold" /></button>
    {ouvert && <Fenetre titre="Projets" fermer={() => setOuvert(false)}>
      <div className="lignes">{moi!.projets.map((p) => <button key={p.id} className="sortie" style={{ gridTemplateColumns: 'auto 1fr auto', textAlign: 'left' }} onClick={async () => { await choisirProjet(p.id); setOuvert(false); aller('semaine'); }}><Pastille m={p.marque} /><b>{p.nom}</b>{p.id === etat!.projet.id && <span className="puce puce-ciel">Ouvert</span>}</button>)}</div>
      <button className="b b-encre" onClick={() => { setOuvert(false); aller('depart'); }}><Plus size={18} weight="bold" />Nouveau projet</button>
    </Fenetre>}
  </>;
}
const clair = (h: string) => { const [r, v, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]; return r * 0.299 + v * 0.587 + b * 0.114 > 150; };
