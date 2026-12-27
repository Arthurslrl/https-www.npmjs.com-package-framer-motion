import { Image as IconeImage, Key, Plus, Trash, X } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { CONNECTEURS } from '../../api/connecteurs';
import { STYLES, type StyleId } from '../../moteur';
import { estInfinitif, PLAFOND, type GenreConnexion, type Projet } from '../../domaine';
import { aller, appel, charger, useProjet } from '../client';
import { preparerImage } from '../images';
import { chargerImage, Vignette } from '../moteur-ui';
import { Attente, Bascule, Champ, Copier, Fenetre, quand, Segments, useAction } from '../ui';
import { mediasDe } from './commun';

const PARTIES = [['produit', 'Produit'], ['marque', 'Marque'], ['sorties', 'Sorties'], ['ia', 'Mon IA'], ['suivi', 'Suivi'], ['compte', 'Compte']] as const;
type Partie = (typeof PARTIES)[number][0];

export function Reglages({ depart }: { depart?: string }) {
  const [partie, setPartie] = useState<Partie>(PARTIES.some(([p]) => p === depart) ? (depart as Partie) : 'produit');
  useEffect(() => { if (PARTIES.some(([p]) => p === depart)) setPartie(depart as Partie); }, [depart]);
  const { etat } = useProjet();
  /** Sur téléphone la rangée défile : l'onglet ouvert reste visible. */
  const onglets = useRef<HTMLElement>(null);
  useEffect(() => { const n = onglets.current, b = n?.querySelector<HTMLElement>('[aria-current=true]'); if (n && b) n.scrollLeft = b.offsetLeft - n.offsetLeft - 16; }, [partie]);
  return (
    <div className="vue">
      <div className="vue-tete"><h1>Réglages</h1></div>
      <div className="reglages">
        <nav aria-label="Parties des réglages" ref={onglets}>{PARTIES.map(([id, nom]) => <button key={id} aria-current={id === partie} onClick={() => { setPartie(id); history.replaceState(null, '', `#reglages-${id}`); }}>{nom}</button>)}</nav>
        <div className="formulaire" key={etat.projet.id}>
          {partie === 'produit' && <Produit />}
          {partie === 'marque' && <MarqueR />}
          {partie === 'sorties' && <Sorties />}
          {partie === 'ia' && <MonIa />}
          {partie === 'suivi' && <Suivi />}
          {partie === 'compte' && <CompteR />}
        </div>
      </div>
    </div>
  );
}

export function Angles({ angles, changer, nom }: { angles: Projet['angles']; changer: (a: Projet['angles']) => void; nom: string }) {
  const liste = angles.length ? angles : [{ sinon: '', peut: '' }];
  const faute = (t: string) => (t.trim() && !estInfinitif(t) ? 'Commence par un verbe : « perdre… », « voir… »' : undefined);
  return <>
    {liste.map((a, i) => (
      <div key={i} className="angle">
        <Champ libelle={i === 0 ? `Sans ${nom || 'ton app'}, on finit par…` : 'Ou par…'} faute={faute(a.sinon)}>{(p) => <input {...p} className="saisie" value={a.sinon} placeholder="jeter des yaourts périmés" maxLength={120} onChange={(e) => changer(liste.map((x, k) => (k === i ? { ...x, sinon: e.target.value } : x)))} />}</Champ>
        <Champ libelle="Avec, on peut…" faute={faute(a.peut)}>{(p) => <input {...p} className="saisie" value={a.peut} placeholder="voir ce qui périme avant de cuisiner" maxLength={120} onChange={(e) => changer(liste.map((x, k) => (k === i ? { ...x, peut: e.target.value } : x)))} />}</Champ>
        <button type="button" className="b b-doux b-icone" aria-label="Retirer cet angle" disabled={liste.length === 1} onClick={() => changer(liste.filter((_, k) => k !== i))}><X size={17} weight="bold" /></button>
      </div>
    ))}
    {liste.length < 6 && <div><button type="button" className="b b-doux b-petit" onClick={() => changer([...liste, { sinon: '', peut: '' }])}><Plus size={16} weight="bold" />Ajouter un angle</button></div>}
  </>;
}

function Produit() {
  const { etat, agir } = useProjet();
  const p = etat.projet;
  const { occupe, lancer } = useAction();
  const [f, setF] = useState({ nom: p.nom, url: p.url, pour: p.pour, angles: p.angles, ton: p.ton, langue: p.langue, motsCles: p.motsCles.join(', '), interdits: p.interdits.join(', '), mentionIa: p.mentionIa });
  const listeDe = (t: string) => t.split(',').map((x) => x.trim()).filter(Boolean);
  return (
    <form className="formulaire" onSubmit={(e) => { e.preventDefault(); void lancer('ok', () => agir('', { ...f, angles: f.angles.filter((a) => a.sinon.trim() && a.peut.trim()), motsCles: listeDe(f.motsCles), interdits: listeDe(f.interdits), marque: { ...p.marque, nom: f.nom, url: f.url.replace(/^https?:\/\//, '') } }, 'PATCH'), 'Produit enregistré.'); }}>
      <h2>Produit</h2>
      <div className="deux">
        <Champ libelle="Nom">{(x) => <input {...x} className="saisie" required maxLength={40} value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} />}</Champ>
        <Champ libelle="Adresse">{(x) => <input {...x} className="saisie" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} autoCapitalize="off" />}</Champ>
      </div>
      <Champ libelle="Pour qui">{(x) => <input {...x} className="saisie" value={f.pour} maxLength={120} onChange={(e) => setF({ ...f, pour: e.target.value })} />}</Champ>
      <Angles angles={f.angles} nom={f.nom} changer={(angles) => setF({ ...f, angles })} />
      <div className="deux">
        <div className="champ"><span className="etiquette">Ton</span><Segments nom="Ton" valeur={f.ton} changer={(ton) => setF({ ...f, ton })} choix={[{ id: 'tu', nom: 'Tutoiement' }, { id: 'vous', nom: 'Vouvoiement' }]} /></div>
        <div className="champ"><span className="etiquette">Langue</span><Segments nom="Langue" valeur={f.langue} changer={(langue) => setF({ ...f, langue })} choix={[{ id: 'fr', nom: 'Français' }, { id: 'en', nom: 'Anglais' }]} /></div>
      </div>
      <Champ libelle="Mots clés" aide="Séparés par des virgules. Ils deviennent les mots-dièse.">{(x) => <input {...x} className="saisie" value={f.motsCles} onChange={(e) => setF({ ...f, motsCles: e.target.value })} />}</Champ>
      <Champ libelle="Mots interdits" aide="Le garde-fou bloque tout contenu qui les contient.">{(x) => <input {...x} className="saisie" value={f.interdits} onChange={(e) => setF({ ...f, interdits: e.target.value })} />}</Champ>
      <Bascule actif={f.mentionIa} changer={(mentionIa) => setF({ ...f, mentionIa })}>Signaler dans la légende un texte écrit par une IA</Bascule>
      <div><button className="b b-fort" disabled={!!occupe}>{occupe && <Attente />}Enregistrer</button></div>
    </form>
  );
}

function MarqueR() {
  const { etat, agir } = useProjet();
  const p = etat.projet;
  const { occupe, lancer } = useAction();
  const [m, setM] = useState(p.marque);
  const [styles, setStyles] = useState(p.styles);
  const [logo, setLogo] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let vif = true;
    if (m.logo) void chargerImage(mediasDe(etat), m.logo).then((i) => { if (!vif || !i) return; const t = document.createElement('canvas'); t.width = i.width; t.height = i.height; t.getContext('2d')!.drawImage(i, 0, 0); setLogo(t.toDataURL()); });
    else setLogo('');
    return () => { vif = false; };
  }, [m.logo]);
  const exemple = { format: 'video' as const, son: p.son, langue: p.langue, marque: m, diapos: [{ genre: 'accroche' as const, texte: p.langue === 'fr' ? `${m.nom} vient de *changer*` : `${m.nom} just *changed*` }, { genre: 'appel' as const, texte: m.nom }] };
  return <>
    <h2>Marque</h2>
    <div className="palette">
      {([['fond', 'Couleur principale'], ['encre', 'Texte foncé'], ['accent', 'Accent']] as const).map(([k, nom]) => <Champ key={k} libelle={nom}>{(x) => <span style={{ display: 'flex', gap: 8 }}><input {...x} type="color" className="saisie" value={m[k]} onChange={(e) => setM({ ...m, [k]: e.target.value })} /><input className="saisie code" aria-label={`${nom}, code`} style={{ width: 108 }} defaultValue={m[k]} key={m[k]} onBlur={(e) => { if (/^#[0-9a-f]{6}$/i.test(e.target.value)) setM({ ...m, [k]: e.target.value }); }} /></span>}</Champ>)}
    </div>
    <div className="champ"><span className="etiquette">Logo</span>
      <div className="actions">
        {logo && <img src={logo} alt="" style={{ height: 46, maxWidth: 140, objectFit: 'contain', background: m.fond, borderRadius: 9, padding: 6 }} />}
        <input ref={ref} type="file" hidden accept="image/png,image/jpeg,image/webp" aria-label="Logo" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void lancer('logo', async () => { const r = await appel<{ id: string }>(`/projets/${p.id}/medias`, { donnees: await preparerImage(f, 512, true) }); setM((x) => ({ ...x, logo: r.id })); }); }} />
        <button className="b b-doux" disabled={!!occupe} onClick={() => ref.current!.click()}>{occupe === 'logo' ? <Attente /> : <IconeImage size={19} weight="bold" />}{m.logo ? 'Changer' : 'Choisir une image'}</button>
        {m.logo && <button className="b b-nu" onClick={() => { const { logo: _, ...x } = m; setM(x); }}>Retirer</button>}
      </div>
    </div>
    <div className="champ"><span className="etiquette">Styles que Tambour peut utiliser</span>
      <div className="styles-choix">{(Object.keys(STYLES) as StyleId[]).map((x) => <button key={x} aria-pressed={styles.includes(x)} onClick={() => setStyles(styles.includes(x) ? (styles.length > 1 ? styles.filter((y) => y !== x) : styles) : [...styles, x])}><Vignette scenario={{ ...exemple, style: x }} base={mediasDe(etat)} />{STYLES[x].nom}</button>)}</div>
      <small>Plusieurs styles : le pilote compare et garde ceux qui ramènent du monde.</small>
    </div>
    <div><button className="b b-fort" disabled={!!occupe} onClick={() => lancer('ok', () => agir('', { marque: m, styles }, 'PATCH'), 'Marque enregistrée.')}>{occupe === 'ok' && <Attente />}Enregistrer</button></div>
  </>;
}

function Sorties() {
  const { etat, moi, agir } = useProjet();
  const { occupe, lancer } = useAction();
  const [genre, setGenre] = useState<GenreConnexion | null>(null);
  const [valeurs, setValeurs] = useState<Record<string, string>>({});
  const c = etat.projet.cadence;
  const regler = (m: Partial<Projet['cadence']>) => lancer('cadence', () => agir('/cadence', { ...c, ...m }, 'PUT'), 'Réglage enregistré.');
  const fiche = genre && CONNECTEURS[genre];
  return <>
    <h2>Sorties</h2>
    <div className="champ"><span className="etiquette">Avant de publier</span><Segments nom="Validation" valeur={c.validation} changer={(validation) => regler({ validation })} choix={[{ id: 'toujours', nom: 'Je valide tout' }, { id: 'si_verifie', nom: 'Seul si tout est vérifié' }]} /><small>{c.validation === 'toujours' ? 'Rien ne part sans ton accord.' : 'Le garde-fou au vert suffit. Le moindre doute revient dans ta file.'}</small></div>
    {!moi.serveur && <p className="vide" style={{ padding: 18 }}><span>Les réseaux se branchent sur ton serveur Tambour. Ici, tu télécharges et tu partages le fichier.</span></p>}
    <div className="lignes">
      {(Object.entries(CONNECTEURS) as [GenreConnexion, (typeof CONNECTEURS)[GenreConnexion]][]).map(([g, f]) => {
        const x = etat.connexions.filter((k) => k.genre === g);
        return (
          <div key={g} className="sortie">
            <div><b>{f.nom}</b>{x.length > 0 && <span className="puce puce-vert" style={{ marginLeft: 9 }}>Branché</span>}<p>{f.resume}</p>{g !== 'telephone' && x.map((k) => <p key={k.id} className="actions" style={{ color: 'var(--encre)', fontWeight: 700 }}>{k.libelle}{k.reglages.reseaux && `, ${k.reseaux.join(', ')}`}<button className="b b-nu b-petit b-rouge" disabled={!!occupe} onClick={() => lancer(k.id, () => agir(`/connexions/${k.id}`, undefined, 'DELETE'), 'Sortie débranchée.')}>Débrancher</button></p>)}</div>
            {g === 'telephone' ? (x.length ? <button className="b b-nu b-petit" disabled={!!occupe} onClick={() => lancer(g, () => agir(`/connexions/${x[0]!.id}`, undefined, 'DELETE'), 'Partage depuis le téléphone coupé.')}>Couper</button> : <button className="b b-cadre b-petit" disabled={!!occupe || !moi.serveur} onClick={() => lancer(g, () => agir('/connexions', { genre: g, valeurs: {} }), 'Partage depuis le téléphone activé.')}>Activer</button>)
              : <button className="b b-cadre b-petit" disabled={!moi.serveur} onClick={() => { setGenre(g); setValeurs({}); }}>{x.length ? 'Ajouter' : 'Brancher'}</button>}
          </div>
        );
      })}
    </div>
    {fiche && genre && <Fenetre titre={`Brancher ${fiche.nom}`} fermer={() => setGenre(null)} pied={<button className="b b-fort" disabled={!!occupe || fiche.champs.some((x) => !valeurs[x.cle]?.trim())} onClick={async () => { if (await lancer('brancher', () => agir('/connexions', { genre, valeurs }), `${fiche.nom} est branché.`)) setGenre(null); }}>{occupe === 'brancher' && <Attente />}Vérifier et brancher</button>}>
      <p>{fiche.aide} {fiche.lien && <a className="lien" href={fiche.lien} target="_blank" rel="noreferrer">Ouvrir</a>}</p>
      {fiche.champs.map((x) => <Champ key={x.cle} libelle={x.libelle} {...(x.secret ? { aide: 'Chiffré sur le serveur. Il ne revient jamais dans le navigateur.' } : {})}>{(y) => <input {...y} className="saisie" type={x.secret ? 'password' : 'text'} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder={x.exemple} value={valeurs[x.cle] ?? ''} onChange={(e) => setValeurs({ ...valeurs, [x.cle]: e.target.value })} />}</Champ>)}
    </Fenetre>}
  </>;
}

interface Crochets { github: { adresse: string; secret: string }; stripe: { adresse: string; branche: boolean }; snippet: string; bio: string; mcp: string }
const useCrochets = () => { const { etat } = useProjet(); const [x, setX] = useState<Crochets | null>(null); useEffect(() => { void appel<Crochets>(`/projets/${etat.projet.id}/crochets`).then(setX).catch(() => {}); }, [etat.projet.id]); return x; };

function MonIa() {
  const { etat, moi, agir } = useProjet();
  const x = useCrochets();
  const { occupe, lancer } = useAction();
  const [outil, setOutil] = useState<'claude' | 'chatgpt' | 'cursor' | 'code'>('claude');
  const [cles, setCles] = useState<{ id: string; nom: string; creeLe: string; vueLe?: string }[]>([]);
  const [nouvelle, setNouvelle] = useState('');
  const relire = () => appel<typeof cles>('/cles').then(setCles).catch(() => {});
  useEffect(() => { void relire(); }, []);
  const c = etat.projet.cadence;
  const url = x?.mcp ?? '';
  const aides = {
    claude: ['Dans Claude, ouvre Réglages, puis Connecteurs.', 'Choisis « Ajouter un connecteur personnalisé » et colle l’adresse.', 'Autorise Tambour, puis demande : « Remplis ma semaine Tambour ».'],
    chatgpt: ['Dans ChatGPT, ouvre les réglages des connecteurs et active le mode développeur.', 'Ajoute un connecteur avec l’adresse, authentification OAuth.', 'Autorise Tambour, puis demande : « Remplis ma semaine Tambour ».'],
    cursor: ['Crée une clé ci-dessous.', 'Colle ce bloc dans .cursor/mcp.json, avec ta clé.', 'Demande : « Remplis ma semaine Tambour ».'],
    code: ['Lance la commande dans ton projet.', 'Tape /mcp et autorise Tambour.', 'Demande : « Raconte mon dernier commit avec Tambour ».'],
  } as const;
  const bloc = outil === 'cursor' ? JSON.stringify({ mcpServers: { tambour: { url, headers: { Authorization: 'Bearer tb_TA_CLE' } } } }, null, 2) : outil === 'code' ? `claude mcp add --transport http tambour ${url}` : url;
  return <>
    <h2>Mon IA</h2>
    <p>Tambour ne te revend pas d’IA. Celle que tu paies déjà lit tes faits, écrit et range les contenus, avec le même garde-fou.</p>
    <div className="champ"><span className="etiquette">Qui écrit la semaine</span><Segments nom="Rédacteur" valeur={c.redacteur} changer={(redacteur) => lancer('r', () => agir('/cadence', { ...c, redacteur }, 'PUT'), 'Réglage enregistré.')} choix={[{ id: 'integre', nom: 'Le rédacteur intégré' }, { id: 'mon_ia', nom: 'Mon IA' }]} /><small>{c.redacteur === 'integre' ? 'Instantané et sans IA. Tu peux confier un contenu à ton IA à tout moment.' : 'Les créneaux attendent ton IA. Sans réponse six heures avant l’heure, le rédacteur intégré prend le relais.'}</small></div>
    <Segments nom="Outil" valeur={outil} changer={setOutil} choix={[{ id: 'claude', nom: 'Claude' }, { id: 'chatgpt', nom: 'ChatGPT' }, { id: 'cursor', nom: 'Cursor' }, { id: 'code', nom: 'Claude Code' }]} />
    <pre className="boite-code code" tabIndex={0}>{bloc}</pre>
    <div><Copier texte={bloc} /></div>
    <ol style={{ display: 'grid', gap: 8 }}>{aides[outil].map((t, i) => <li key={t} style={{ display: 'grid', gridTemplateColumns: '24px 1fr' }}><b>{i + 1}.</b>{t}</li>)}</ol>
    {!moi.serveur && <p className="gris">Cette adresse répondra une fois Tambour sur ton domaine. En attendant, « Copier la consigne » marche avec n’importe quelle IA.</p>}
    {moi.serveur && <div className="bloc"><div className="vue-tete"><h3 style={{ fontSize: 18 }}>Clés d’accès</h3><button className="b b-cadre b-petit" disabled={!!occupe} onClick={() => lancer('cle', async () => { const r = await appel<{ cle: string }>('/cles', { nom: `Clé ${cles.length + 1}` }); setNouvelle(r.cle); await relire(); })}><Key size={16} weight="bold" />Créer une clé</button></div>
      <div className="lignes">{cles.map((k) => <div key={k.id} className="sortie"><div><b>{k.nom}</b><p>{k.vueLe ? `Utilisée ${quand(k.vueLe, etat.projet.fuseau)}` : 'Jamais utilisée'}</p></div><button className="b b-nu b-petit b-rouge" onClick={() => lancer(k.id, async () => { await appel(`/cles/${k.id}`, undefined, 'DELETE'); await relire(); }, 'Clé révoquée.')}>Révoquer</button></div>)}</div></div>}
    {nouvelle && <Fenetre titre="Ta nouvelle clé" fermer={() => setNouvelle('')}><p>Copie-la maintenant. Elle ne s’affichera plus.</p><pre className="boite-code code">{nouvelle}</pre><div><Copier texte={nouvelle} className="b-fort" /></div></Fenetre>}
  </>;
}

function Suivi() {
  const { etat, moi, agir } = useProjet();
  const x = useCrochets();
  const { occupe, lancer } = useAction();
  const [secret, setSecret] = useState('');
  if (!x) return <Attente />;
  const evenement = 'tambour("inscription")';
  return <>
    <h2>Suivi</h2>
    <div className="champ"><span className="etiquette">Lien pour ta bio</span><span className="actions"><code className="code">{x.bio.replace(/^https?:\/\//, '')}</code><Copier texte={x.bio} className="b-doux b-petit" /></span><small>Un seul lien. Chaque visite revient au dernier contenu publié.</small></div>
    <div className="champ"><span className="etiquette">Sur ton site</span><pre className="boite-code code" tabIndex={0}>{x.snippet}</pre><span><Copier texte={x.snippet} className="b-doux b-petit" /></span><small>Sans cookie. Après une inscription, appelle <code className="code">{evenement}</code>.</small></div>
    <div className="champ"><span className="etiquette">Ventes Stripe {x.stripe.branche && <span className="puce puce-vert">Branché</span>}</span><pre className="boite-code code" tabIndex={0}>{x.stripe.adresse}</pre><span><Copier texte={x.stripe.adresse} className="b-doux b-petit" /></span><small>Dans Stripe, ajoute ce webhook sur checkout.session.completed, puis colle ici son secret de signature.</small></div>
    {moi.serveur && <form className="actions" onSubmit={(e) => { e.preventDefault(); void lancer('stripe', () => agir('/crochets/stripe', { secret }, 'PUT'), 'Stripe est branché.').then((r) => { if (r) { setSecret(''); x.stripe.branche = true; } }); }}><input className="saisie" style={{ flex: '1 1 220px', width: 'auto' }} aria-label="Secret de signature Stripe" type="password" autoComplete="off" placeholder="whsec_…" value={secret} onChange={(e) => setSecret(e.target.value)} /><button className="b b-encre" disabled={!secret || !!occupe}>Brancher</button></form>}
    <div className="champ"><span className="etiquette">Commits GitHub</span><pre className="boite-code code" tabIndex={0}>{x.github.adresse}</pre><span className="actions"><Copier texte={x.github.adresse} nom="Copier l’adresse" className="b-doux b-petit" />{moi.serveur && <Copier texte={x.github.secret} nom="Copier le secret" className="b-doux b-petit" />}</span><small>Webhook en application/json, événements push et release. Fonctionne aussi avec un dépôt privé : Tambour ne lit que les messages.</small></div>
    {!moi.serveur && <p className="gris">Ces adresses répondront une fois Tambour sur ton domaine. Fuseau du calendrier : {etat.projet.fuseau}.</p>}
  </>;
}

function CompteR() {
  const { etat, moi } = useProjet();
  const { occupe, lancer } = useAction();
  const [quoi, setQuoi] = useState<'projet' | 'compte' | null>(null);
  const [mdp, setMdp] = useState('');
  const [periode, setPeriode] = useState<'mois' | 'an'>('mois');
  const payer = (offre: string) => lancer(offre, async () => { location.href = (await appel<{ url: string }>('/compte/abonnement', { offre, periode })).url; });
  const exporter = () => lancer('export', async () => {
    const d = moi.serveur ? JSON.stringify(await appel('/compte/export'), null, 2) : JSON.stringify(etat, null, 2);
    await (await import('../exporter')).enregistrer({ nom: 'tambour-export.json', donnees: new Blob([d], { type: 'application/json' }) });
  });
  return <>
    <h2>Compte</h2>
    {moi.serveur && <p><b>{moi.compte.email}</b><br /><span className="gris">Offre {moi.compte.offre === 'gratuit' ? 'Gratuite' : moi.compte.offre === 'solo' ? 'Solo' : 'Studio'}, {PLAFOND[moi.compte.offre]} publications par semaine.</span></p>}
    {moi.paiement && (moi.compte.offre === 'gratuit' ? <div className="bloc"><Segments nom="Période" valeur={periode} changer={setPeriode} choix={[{ id: 'mois', nom: 'Par mois' }, { id: 'an', nom: 'Par an, deux mois offerts' }]} /><div className="actions"><button className="b b-fort" disabled={!!occupe} onClick={() => payer('solo')}>Solo, {periode === 'mois' ? '19 € par mois' : '190 € par an'}</button><button className="b b-cadre" disabled={!!occupe} onClick={() => payer('studio')}>Studio, {periode === 'mois' ? '49 € par mois' : '490 € par an'}</button></div></div> : <div><button className="b b-cadre" disabled={!!occupe} onClick={() => payer('solo')}>Gérer l’abonnement</button></div>)}
    <div className="lignes">
      <div className="sortie"><div><b>Projets</b><p>{moi.projets.map((p) => p.nom).join(', ')}</p></div><button className="b b-cadre b-petit" onClick={() => aller('depart')}>Nouveau projet</button></div>
      <div className="sortie"><div><b>Mes données</b><p>Tout ce que Tambour garde, en JSON.</p></div><button className="b b-cadre b-petit" disabled={!!occupe} onClick={exporter}>Exporter</button></div>
      {moi.serveur && <div className="sortie"><div><b>Session</b><p>Sur cet appareil.</p></div><button className="b b-cadre b-petit" onClick={() => lancer('sortir', async () => { await appel('/compte/deconnexion', {}); await charger(); })}>Se déconnecter</button></div>}
      <div className="sortie"><div><b>{etat.projet.nom}</b><p>Faits, contenus et résultats de ce projet.</p></div><button className="b b-nu b-petit b-rouge" onClick={() => setQuoi('projet')}><Trash size={16} weight="bold" />Supprimer</button></div>
      {moi.serveur ? <div className="sortie"><div><b>Compte</b><p>Tout effacer, définitivement.</p></div><button className="b b-nu b-petit b-rouge" onClick={() => setQuoi('compte')}><Trash size={16} weight="bold" />Supprimer</button></div>
        : <div className="sortie"><div><b>Repartir de zéro</b><p>Efface tes essais et remet l’exemple.</p></div><button className="b b-nu b-petit b-rouge" onClick={async () => (await import('../page-api')).toutEffacer()}>Réinitialiser</button></div>}
    </div>
    {quoi && <Fenetre titre={quoi === 'projet' ? `Supprimer ${etat.projet.nom} ?` : 'Supprimer ton compte ?'} fermer={() => setQuoi(null)} pied={<><button className="b b-doux" onClick={() => setQuoi(null)}>Garder</button><button className="b" style={{ background: 'var(--erreur)', color: '#fff' }} disabled={!!occupe || (quoi === 'compte' && !mdp)} onClick={async () => {
      const ok = await lancer('suppr', async () => { if (quoi === 'projet') await appel(`/projets/${etat.projet.id}`, undefined, 'DELETE'); else await appel('/compte/supprimer', { motDePasse: mdp }); aller(''); await charger(); return true; });
      if (ok) setQuoi(null);
    }}>Supprimer définitivement</button></>}>
      <p>Impossible de revenir en arrière. Exporte tes données d’abord si tu veux les garder.</p>
      {quoi === 'compte' && <Champ libelle="Ton mot de passe">{(p) => <input {...p} type="password" className="saisie" autoComplete="current-password" value={mdp} onChange={(e) => setMdp(e.target.value)} />}</Champ>}
    </Fenetre>}
  </>;
}
