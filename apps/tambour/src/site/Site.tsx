import { ArrowRight, CheckCircle, Play, Plus, Stop, WarningOctagon, Warning } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { JOURS, verifier, type Fait } from '../domaine';
import { STYLES, type Diapo, type StyleId } from '../moteur';
import { Lecteur } from '../app/moteur-ui';
import { Annonces, Fenetre, Marque, Zigzag } from '../app/ui';
import { jouerPad, useBoucle } from '../app/boucle';
import { faitsDe, mettreEnScene, projetDe } from './demo';
import { EDITEUR } from './editeur';

const APP = __APERCU__ ? '#semaine' : '/app#inscription';
const Cta = ({ children = 'Commencer gratuitement', className = 'b-fort b-grand' }: { children?: ReactNode; className?: string }) => <a className={`b ${className}`} href={APP}>{children}</a>;

export function Site() {
  const [legal, setLegal] = useState<'conditions' | 'donnees' | 'mentions' | null>(null);
  useEffect(() => {
    const lire = () => { const h = location.hash.slice(1); if (h === 'conditions' || h === 'donnees' || h === 'mentions') setLegal(h); };
    lire();
    addEventListener('hashchange', lire);
    return () => removeEventListener('hashchange', lire);
  }, []);
  return (
    <div className="site">
      <a className="b b-encre vh" href="#contenu">Aller au contenu</a>
      <header className="nav"><div className="l">
        <Marque href="#contenu" />
        <nav aria-label="Navigation"><a href="#machine">La machine</a><a href="#garde-fou">Garde-fou</a><a href="#prix">Prix</a><a href="#questions">Questions</a></nav>
        <Cta className="b-encre" />
      </div></header>
      <main id="contenu">
        <Heros />
        <Marche />
        <Machine />
        <GardeFou />
        <Tempo />
        <TonIa />
        <Comparaison />
        <Prix />
        <Questions />
        <section className="fin">
          <Zigzag haut={46} />
          <div className="l"><h2>Qu’as-tu livré cette semaine ?</h2><Cta /></div>
          <Zigzag haut={46} />
        </section>
      </main>
      <footer className="pied"><div className="l"><Marque href="#contenu" /><nav aria-label="Pied de page"><a href="#conditions">Conditions</a><a href="#donnees">Données</a><a href="#mentions">Mentions légales</a></nav></div></footer>
      {legal && <Legal quoi={legal} fermer={() => { setLegal(null); history.replaceState(null, '', location.pathname + location.search); }} />}
      <Annonces />
    </div>
  );
}

function Heros() {
  const [nom, setNom] = useState('Bocal');
  const [texte, setTexte] = useState('Scan du ticket de caisse : Bocal range tes courses et retient les dates');
  const [scene, setScene] = useState(() => mettreEnScene(nom, texte, 'affiche'));
  const [coup, setCoup] = useState(0);
  const premier = useRef(true);
  useEffect(() => {
    if (premier.current) { premier.current = false; return; }
    const t = setTimeout(() => setScene(mettreEnScene(nom, texte, 'affiche')), 260);
    return () => clearTimeout(t);
  }, [nom, texte]);
  const garder = () => { try { sessionStorage.setItem('tambour:neuf', JSON.stringify({ nom, texte })); } catch { /* Tant pis : il le retapera. */ } };
  return (
    <section className="heros">
      <div className="l">
        <div className="heros-texte">
          <h1>Tu livres.<br />Tambour le fait savoir.</h1>
          <p>Colle ce que tu viens de sortir. Tambour en fait une vidéo, la publie et compte les clients ramenés.</p>
          <form className="essai" onSubmit={(e) => { e.preventDefault(); garder(); location.href = __APERCU__ ? '#depart' : '/app#inscription'; }}>
            <label><span>Ton app</span><input value={nom} maxLength={24} onChange={(e) => setNom(e.target.value)} autoComplete="off" /></label>
            <label><span>Quoi de neuf ?</span><textarea rows={2} value={texte} maxLength={180} onChange={(e) => setTexte(e.target.value.replace(/\n/g, ' '))} /></label>
            <button className="b b-fort b-grand">Commencer avec ça<ArrowRight size={20} weight="bold" /></button>
          </form>
        </div>
        <div className="caisse" data-coup={coup % 2}>
          <div className="caisse-fut" aria-hidden="true"><i /><Zigzag couleur="#fff" haut={92} /><i /></div>
          <Lecteur scenario={scene} titre={`Vidéo de ${nom} : ${texte}`} auto auChangement={() => setCoup((c) => c + 1)} />
        </div>
      </div>
    </section>
  );
}

function Marche() {
  return (
    <section className="marche"><div className="l">
      <h2>Tout le monde sait coder une app. Reste à la faire connaître.</h2>
      <div className="marche-barres" role="img" aria-label="Nouvelles apps sur l’App Store : environ 128 000 au premier trimestre 2025, 235 800 au premier trimestre 2026.">
        <div><span>Début 2025</span><i style={{ width: '54.3%' }} /><b>≈ 128 000</b></div>
        <div data-fort=""><span>Début 2026</span><i style={{ width: '100%' }} /><b>235 800</b></div>
      </div>
      <p>Nouvelles apps sur l’App Store au premier trimestre, en hausse de 84 % en un an. <a className="lien" href="https://9to5mac.com/2026/04/06/app-store-sees-84-surge-in-new-apps-as-ai-coding-tools-take-off/" target="_blank" rel="noreferrer">Source : 9to5Mac</a></p>
    </div></section>
  );
}

const MATIERE = [
  { nom: 'Un commit', texte: 'feat(liste): partage à deux' },
  { nom: 'Un avis', texte: '« Simple, joli, et ma fille s’en sert mieux que moi. » Karim, 5/5' },
  { nom: 'Un chiffre', texte: '12 400 produits sauvés de la poubelle en novembre' },
  { nom: 'Une question', texte: 'On peut partager la liste avec son coloc ?' },
] as const;
const REPONSE = 'Oui. Invite-le depuis les réglages. Vous voyez la même liste.';

function Machine() {
  const [m, setM] = useState(1);
  const [style, setStyle] = useState<StyleId>('blocs');
  const scene = useMemo(() => { const f = faitsDe(MATIERE[m]!.texte)[0]!; return mettreEnScene('Bocal', m === 3 ? { ...f, detail: REPONSE } : f, style); }, [m, style]);
  return (
    <section className="machine" id="machine"><div className="l">
      <h2>Un fait entre. Une vidéo sort.</h2>
      <div className="machine-grille">
        <div className="machine-faits" role="group" aria-label="Choisis un fait">
          {MATIERE.map((x, i) => <button key={x.nom} aria-pressed={i === m} onClick={() => setM(i)}><b>{x.nom}</b><span>{x.texte}</span></button>)}
        </div>
        <Lecteur scenario={scene} titre={`Vidéo Bocal, style ${STYLES[style].nom}`} auto />
        <div className="machine-styles" role="group" aria-label="Choisis un style">
          {(Object.keys(STYLES) as StyleId[]).map((s) => <button key={s} aria-pressed={s === style} onClick={() => setStyle(s)}><b>{STYLES[s].nom}</b><span>{STYLES[s].resume}</span></button>)}
        </div>
      </div>
      <p className="gris">Bocal est une app d’exemple. Musique et animation sont fabriquées par Tambour : aucun droit à payer. Vidéo, diaporama ou carrousel.</p>
    </div></section>
  );
}

const SUS = '12 400 produits sauvés de la poubelle en novembre\n« Simple, joli, et ma fille s’en sert mieux que moi. » Karim, 5/5';
const ESSAIS = ['12 400 produits sauvés de la poubelle', '50 000 foyers nous font confiance', 'La meilleure app antigaspi', 'Plus que 3 jours pour en profiter'];
function GardeFou() {
  const [t, setT] = useState(ESSAIS[1]!);
  const faits = useMemo<Fait[]>(() => faitsDe(SUS), []);
  const v = useMemo(() => verifier({ diapos: [{ genre: 'accroche', texte: t || ' ' } as Diapo], legende: '', faits: ['f0'] }, projetDe('Bocal'), faits), [t, faits]);
  const points = v.points.filter((p) => p.gravite !== 'conseil');
  const etat = { vert: ['Ça peut partir', CheckCircle], orange: ['À relire avant de partir', Warning], rouge: ['Bloqué', WarningOctagon] } as const;
  const [nom, Icone] = etat[v.etat];
  return (
    <section className="garde" id="garde-fou"><div className="l">
      <div className="garde-texte">
        <h2>Rien de faux ne part.</h2>
        <p>YouTube coupe les revenus des vidéos produites en série. La loi punit les faux avis. Tambour relit chaque phrase avant de publier.</p>
        <p className="garde-sait"><b>Ce que Bocal a prouvé</b>{SUS.split('\n').map((x) => <span key={x}>{x}</span>)}</p>
      </div>
      <div className="garde-banc">
        <label htmlFor="phrase">Essaie une phrase</label>
        <textarea id="phrase" rows={2} value={t} maxLength={140} onChange={(e) => setT(e.target.value)} />
        <div className="garde-essais">{ESSAIS.map((x) => <button key={x} aria-pressed={x === t} onClick={() => setT(x)}>{x}</button>)}</div>
        <div className="verdict" data-etat={v.etat} role="status" key={v.etat}><Icone size={30} weight="fill" aria-hidden="true" /><b>{nom}</b><p>{points[0]?.message ?? (v.prouve.length ? 'Chaque chiffre se retrouve dans un fait.' : 'Aucune affirmation à prouver.')}</p></div>
      </div>
    </div></section>
  );
}

function Tempo() {
  const [pads, setPads] = useState(() => new Set(['1-2', '2-0', '3-2', '4-3', '5-1', '6-0', '7-3', '1-3', '3-3', '5-3']));
  const { pas, basculer } = useBoucle(pads);
  const heures = ['08:10', '12:20', '18:15', '21:05'];
  const frapper = (id: string) => {
    const [j, r] = id.split('-').map(Number) as [number, number];
    const s = new Set(pads);
    if (s.has(id)) s.delete(id); else { s.add(id); jouerPad(r, j); }
    setPads(s);
  };
  return (
    <section className="tempo"><div className="l">
      <div className="tempo-tete"><h2>Ta semaine se joue comme une boîte à rythmes.</h2>
        <button className="b b-fort b-grand" onClick={basculer} aria-pressed={pas !== null}>{pas !== null ? <Stop size={20} weight="fill" /> : <Play size={20} weight="fill" />}{pas !== null ? 'Arrêter' : 'Écouter la semaine'}</button></div>
      <div className="pads tempo-pads">
        <span className="pads-coin" />{JOURS.map((j) => <div key={j} className="pads-jour"><b>{j.slice(0, 3)}</b></div>)}
        {heures.map((h, r) => <RangeePads key={h} heure={h}>{JOURS.map((j, k) => { const id = `${k + 1}-${r}`; const a = pads.has(id); return <button key={id} className="pad" data-allume={a ? 'oui' : 'non'} data-coup={a && pas === k + 1 ? 'oui' : 'non'} aria-pressed={a} aria-label={`${j} ${h}`} onClick={() => frapper(id)} />; })}</RangeePads>)}
      </div>
      <p>Allume les créneaux où tu veux paraître. Tambour les remplit avec tes faits, garde ce qui ramène du monde et te prévient quand il manque de matière. <span className="chiffres">{pads.size}</span> publication{pads.size > 1 ? 's' : ''} par semaine ici.</p>
    </div></section>
  );
}
const RangeePads = ({ heure, children }: { heure: string; children: ReactNode }) => <><div className="pads-heure"><span className="chiffres">{heure}</span></div>{children}</>;

const OUTILS = [['lire_projet', 'Tes faits, ton ton, tes créneaux libres'], ['ecrire_contenu', 'Une vidéo ou un carrousel, vérifié aussitôt'], ['programmer_contenu', 'Le prochain créneau libre'], ['voir_resultats', 'Ce qui a ramené des clients'], ['ajouter_inspiration', 'Les vidéos de ta niche qui sortent du lot']] as const;
function TonIa() {
  return (
    <section className="ia"><div className="l">
      <div><h2>Ton IA écrit. Tu la paies déjà.</h2><p>Relie Claude, ChatGPT ou Cursor à Tambour, puis demande : « Remplis ma semaine. » Pas de crédits, pas de supplément. Sans IA, le rédacteur intégré écrit à sa place.</p></div>
      <div className="ia-outils"><pre className="code boite-code" tabIndex={0}>claude mcp add --transport http tambour https://ton-tambour/mcp</pre><dl>{OUTILS.map(([o, t]) => <div key={o}><dt className="code">{o}</dt><dd>{t}</dd></div>)}</dl></div>
    </div></section>
  );
}

const LIGNES: [string, string, string][] = [
  ['Point de départ', 'Tes sorties, avis et chiffres réels', 'Un thème ou une consigne'],
  ['Affirmations', 'Vérifiées une par une', 'À toi de relire'],
  ['Qui paie l’IA', 'Ton abonnement actuel', 'Comprise dans le prix, avec un quota'],
  ['Mesure', 'Visites, inscriptions, ventes Stripe', 'Selon l’outil'],
  ['Avatars et voix de synthèse', 'Non', 'Souvent'],
  ['Dizaines de comptes à la chaîne', 'Non, trop de comptes fermés', 'Souvent'],
  ['Premier prix payant', '19 € par mois', '19 à 49 $ par mois'],
];
function Comparaison() {
  return (
    <section className="compare"><div className="l">
      <h2>Pas une usine à vidéos.</h2>
      <table><thead><tr><th><span className="vh">Critère</span></th><th>Tambour</th><th>Générateurs en volume</th></tr></thead><tbody>{LIGNES.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>)}</tbody></table>
      <p className="gris">Observé sur ReelFarm et Genviral, d’après des <a className="lien" href="https://slidemill.co/compare/genviral-alternatives" target="_blank" rel="noreferrer">comparatifs publics</a>, décembre 2026. Si tu veux un avatar qui parle, prends plutôt l’un d’eux.</p>
    </div></section>
  );
}

function Prix() {
  const [an, setAn] = useState(false);
  const offres = [
    { nom: 'Gratuit', prix: ['0 €', '0 €'], lignes: ['3 publications par semaine', '1 app', 'Signature Tambour à la fin'] },
    { nom: 'Solo', prix: ['19 €', '190 €'], lignes: ['14 publications par semaine', '3 apps', 'Sans signature'], fort: true },
    { nom: 'Studio', prix: ['49 €', '490 €'], lignes: ['28 publications par semaine', '15 apps', 'Sans signature'] },
  ];
  return (
    <section className="prix" id="prix"><div className="l">
      <div className="prix-tete"><h2>Tu paies les publications. Rien d’autre.</h2><div className="segments" role="group" aria-label="Période"><button aria-pressed={!an} onClick={() => setAn(false)}>Par mois</button><button aria-pressed={an} onClick={() => setAn(true)}>Par an, 2 mois offerts</button></div></div>
      <div className="prix-table">{offres.map((o) => <article key={o.nom} data-fort={o.fort ? '' : undefined}><h3>{o.nom}</h3><p className="prix-montant chiffres">{o.prix[an ? 1 : 0]}<small>{o.prix[0] === '0 €' ? 'pour toujours' : an ? 'par an' : 'par mois'}</small></p><ul>{o.lignes.map((l) => <li key={l}>{l}</li>)}</ul><Cta className={o.fort ? 'b-encre' : 'b-cadre'}>{o.nom === 'Gratuit' ? undefined : `Choisir ${o.nom}`}</Cta></article>)}</div>
      <p className="gris">Partout : garde-fou, six styles, suivi des ventes et accès pour ton IA. La publication automatique sur TikTok, Instagram et YouTube passe par Upload-Post, un service à part avec son propre abonnement. Le partage depuis ton téléphone est gratuit.</p>
    </div></section>
  );
}

const FAQ: [string, string][] = [
  ['Est-ce que ça publie vraiment tout seul ?', 'Oui sur Bluesky, Mastodon, Telegram et Discord, en direct. Sur TikTok, Instagram et YouTube, soit par Upload-Post, soit en deux gestes depuis ton téléphone : la vidéo et la légende s’ouvrent à l’heure dite. Au départ, rien ne part sans ton accord.'],
  ['Pourquoi pas une connexion directe à TikTok ?', 'Tant qu’une app n’a pas passé l’audit de TikTok, ses vidéos restent privées. Tambour préfère te le dire et passer par un chemin qui marche.'],
  ['Mes vidéos vont-elles toutes se ressembler ?', 'Six styles, quatorze formules, tes couleurs et tes faits. Le garde-fou alerte quand un contenu ressemble trop à un récent.'],
  ['Et si je n’ai rien livré ?', 'Une question reçue, un avis ou une coulisse suffisent. S’il n’y a rien à dire, Tambour laisse le créneau vide au lieu d’inventer.'],
  ['Mon code est-il lu ?', 'Non. Seulement les messages de commits et les notes de version, que tu peux aussi coller à la main.'],
  ['Les vidéos signalent-elles l’IA ?', 'Oui. Chaque fichier porte la marque de contenu généré, dans ses métadonnées, comme le demande le règlement européen. La mention visible dans la légende est au choix.'],
];
const Questions = () => (
  <section className="faq" id="questions"><div className="l"><h2>Questions franches</h2><div>{FAQ.map(([q, r]) => <details key={q}><summary>{q}<Plus size={20} weight="bold" aria-hidden="true" /></summary><p>{r}</p></details>)}</div></div></section>
);

const manque = (x: string) => x || 'à compléter avant l’ouverture';
function Legal({ quoi, fermer }: { quoi: 'conditions' | 'donnees' | 'mentions'; fermer: () => void }) {
  return (
    <Fenetre titre={{ conditions: 'Conditions d’utilisation', donnees: 'Tes données', mentions: 'Mentions légales' }[quoi]} fermer={fermer}>
      {quoi === 'mentions' && <dl className="legal"><dt>Éditeur</dt><dd>{manque(EDITEUR.nom)}</dd><dt>Statut</dt><dd>{manque(EDITEUR.statut)}</dd><dt>Adresse</dt><dd>{manque(EDITEUR.adresse)}</dd><dt>Contact</dt><dd>{manque(EDITEUR.contact)}</dd><dt>Hébergeur</dt><dd>{manque(EDITEUR.hebergeur)}</dd></dl>}
      {quoi === 'donnees' && <><p><b>Ce que Tambour garde.</b> Ton e-mail, un mot de passe haché, tes projets, tes contenus et des compteurs de visites. Les accès à tes réseaux sont chiffrés.</p><p><b>Tes visiteurs.</b> Aucun cookie. Sur ton site, le script retient le code du contenu le temps de l’onglet, pour relier une inscription à une vidéo. Une option coupe cette mémoire. Aucune adresse IP n’est conservée.</p><p><b>Où ça part.</b> Vers les réseaux que tu branches, et vers Stripe si tu t’abonnes. Ton IA ne lit tes faits que si tu l’autorises.</p><p><b>Tes droits.</b> Dans Réglages, Compte : tout exporter ou tout supprimer, tout de suite.</p></>}
      {quoi === 'conditions' && <><p><b>Tes contenus sont à toi.</b> Images, textes et musiques fabriqués ici s’utilisent partout, sans droits à payer.</p><p><b>Tu réponds de ce que tu publies.</b> Le garde-fou aide à repérer les affirmations sans preuve. Il ne remplace pas un avis juridique.</p><p><b>Pas de faux.</b> Faux avis, faux chiffres, comptes en série ou imitation d’une marque : le compte est fermé.</p><p><b>Abonnement.</b> Sans engagement. Résilie en un clic, l’offre court jusqu’à la fin de la période payée. Un projet de conditions n’a pas encore été relu par un juriste.</p></>}
    </Fenetre>
  );
}
