import { ArrowDown, ArrowLeft, ArrowUp, CheckCircle, DownloadSimple, Image as IconeImage, Info, PaperPlaneTilt, Plus, ShareNetwork, Star, Trash, Warning, WarningOctagon } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SONS, STYLES, type Diapo, type Format, type SonId, type StyleId } from '../../moteur';
import { FORMULES, publiable, titreDe, type Contenu, type Fait, type Point, type StatutContenu } from '../../domaine';
import { aller, appel, requete, useProjet } from '../client';
import { enregistrer, exporterDiapos, exporterVideo, type Fichier } from '../exporter';
import { preparerImage } from '../images';
import { Lecteur, Vignette } from '../moteur-ui';
import { Attente, Champ, Copier, EtatVerif, Fenetre, NOMS_FORMAT, NOMS_STATUT, pluriel, quand, Segments, useAction } from '../ui';
import { Apercu, IconeVariante, mediasDe, scenario, variante } from './commun';

export function Bibliotheque() {
  const { etat } = useProjet();
  const [filtre, setFiltre] = useState<StatutContenu | 'tous'>('tous');
  const tri = [...etat.contenus].sort((a, b) => (b.publieLe ?? b.prevuLe ?? b.creeLe).localeCompare(a.publieLe ?? a.prevuLe ?? a.creeLe));
  const liste = tri.filter((c) => filtre === 'tous' || c.statut === filtre);
  const visites = new Map(etat.bilan.contenus.map((c) => [c.id, c.resultat]));
  return (
    <div className="vue">
      <div className="vue-tete"><h1>Studio</h1><a className="b b-fort" href="#faits">Créer depuis un fait</a></div>
      {!etat.contenus.length ? <div className="vide"><h3>Aucun contenu</h3><p>Choisis un fait : Tambour en écrit une vidéo en une seconde.</p><a className="b b-encre" href="#faits">Voir mes faits</a></div> : <>
        <Segments nom="Filtrer" valeur={filtre} changer={setFiltre} choix={[{ id: 'tous' as const, nom: 'Tous', n: tri.length }, ...(['a_valider', 'programme', 'publie', 'echec'] as const).map((id) => ({ id, nom: NOMS_STATUT[id], n: tri.filter((c) => c.statut === id).length })).filter((x) => x.n)]} />
        <div className="mur">
          {liste.map((c) => {
            const v = visites.get(c.id);
            return (
              <a key={c.id} href={`#studio-${c.id}`}>
                <Apercu c={c} />
                <div><h3>{titreDe(c.diapos)}</h3><p className="meta" style={{ marginTop: 5 }}><span>{NOMS_STATUT[c.statut]}{c.prevuLe || c.publieLe ? ` ${quand(c.publieLe ?? c.prevuLe!, etat.projet.fuseau, { day: 'numeric', month: 'short' })}` : ''}</span>{v && c.statut === 'publie' && <span>{pluriel(v.visites + v.bio, 'visite')}</span>}</p></div>
              </a>
            );
          })}
        </div>
      </>}
    </div>
  );
}

const NOMS_DIAPO: Record<Diapo['genre'], string> = { accroche: 'Accroche', point: 'Idée', bascule: 'Avant, après', chiffre: 'Chiffre', avis: 'Avis client', liste: 'Liste', dialogue: 'Messages', ecran: 'Capture d’écran', livraison: 'Terminal', appel: 'Appel' };
const VIERGE: Partial<Record<Diapo['genre'], Diapo>> = {
  point: { genre: 'point', texte: 'Ton idée' }, bascule: { genre: 'bascule', avant: 'Avant', apres: 'Après' }, liste: { genre: 'liste', titre: 'À retenir', lignes: ['Un point', 'Un autre'] },
  dialogue: { genre: 'dialogue', lignes: [{ de: 'eux', texte: 'Une question' }, { de: 'nous', texte: 'Ta réponse' }] }, ecran: { genre: 'ecran', texte: 'Regarde' }, chiffre: { genre: 'chiffre', valeur: '0', legende: 'ce que tu comptes' },
};

export function Editeur({ id }: { id: string }) {
  const { etat, moi, agir } = useProjet();
  const c = etat.contenus.find((x) => x.id === id);
  const { occupe, lancer } = useAction();
  const [diapos, setDiapos] = useState<Diapo[]>(c?.diapos ?? []);
  const [legende, setLegende] = useState(c?.legende ?? '');
  const [onglet, setOnglet] = useState<'texte' | 'style' | 'legende'>('texte');
  const [saut, setSaut] = useState<{ i: number; n: number }>();
  const [vue, setVue] = useState(0);
  const [partage, setPartage] = useState(false);
  const [enCours, setEnCours] = useState<number | null>(null);
  const attente = useRef<ReturnType<typeof setTimeout>>(undefined);
  const aEnvoyer = useRef<Partial<Contenu> | null>(null);
  const fige = c?.statut === 'publie';

  const envoyer = async () => {
    clearTimeout(attente.current);
    const m = aEnvoyer.current;
    if (!m) return;
    aEnvoyer.current = null;
    await lancer('enregistrer', () => agir(`/contenus/${id}`, m, 'PATCH'));
  };
  const plusTard = (m: Partial<Contenu>) => {
    aEnvoyer.current = { ...aEnvoyer.current, ...m };
    clearTimeout(attente.current);
    attente.current = setTimeout(envoyer, 650);
  };
  useEffect(() => () => { void envoyer(); }, [id]);
  useEffect(() => { if (c && !aEnvoyer.current) { setDiapos(c.diapos); setLegende(c.legende); } }, [c?.majLe]);

  const s = useMemo(() => (c ? scenario(etat, { ...c, diapos }) : null), [c, diapos, etat.projet, etat.offre]);
  if (!c || !s) return <div className="vue"><div className="vide"><h3>Contenu introuvable</h3><p>Il a peut-être été écarté.</p><a className="b b-encre" href="#studio">Retour au studio</a></div></div>;

  const changer = (i: number, d: Diapo) => { const l = diapos.map((x, k) => (k === i ? d : x)); setDiapos(l); setSaut((v) => ({ i, n: (v?.n ?? 0) + 1 })); plusTard({ diapos: l }); };
  const poserListe = (l: Diapo[], i = 0) => { setDiapos(l); setSaut((v) => ({ i, n: (v?.n ?? 0) + 1 })); plusTard({ diapos: l }); };
  const regler = (m: Partial<Contenu>) => { plusTard(m); void envoyer(); };
  const restants = c.verif.points.filter((p) => !c.assumes.includes(p.id));

  const prouver = (p: Point) => lancer(`v${p.id}`, async () => {
    const d = typeof p.ou === 'number' ? diapos[p.ou] : undefined;
    const fait = d?.genre === 'avis'
      ? { type: 'avis', texte: d.texte, force: 3, source: { genre: 'manuel', auteur: d.auteur, ...(d.note ? { note: d.note } : {}) } }
      : { type: 'chiffre', texte: d?.genre === 'chiffre' ? `${d.valeur} ${d.legende}` : p.ou === 'legende' ? phraseAutour(legende, p.extrait) : d && 'texte' in d ? d.texte.replace(/\*/g, '') : p.extrait, force: 2, source: { genre: 'manuel' } };
    const r = await agir<{ crees: Fait[] }>('/faits', { faits: [fait] });
    const nouveau = r.crees[0];
    if (!nouveau) throw new Error('Ce fait existe déjà. Rattache-le depuis la liste.');
    await agir(`/contenus/${id}`, { faits: [...c.faits, nouveau.id] }, 'PATCH');
  }, 'Ajouté à tes faits.');
  const assumer = (p: Point) => lancer(`a${p.id}`, () => agir(`/contenus/${id}`, { assumes: [...c.assumes, p.id] }, 'PATCH'));
  const alertes = (ou: Point['ou']) => restants.filter((p) => p.ou === ou).map((p) => <Alerte key={p.id} p={p} fige={fige} prouver={() => prouver(p)} assumer={() => assumer(p)} />);

  const fabriquer = async (): Promise<Fichier[]> => {
    await envoyer();
    const nom = `${etat.projet.slug}-${c.code}`;
    if (moi.serveur) {
      const n = c.format === 'video' ? 1 : diapos.length;
      return Promise.all(Array.from({ length: n }, async (_, i) => {
        const r = await requete(`/api/projets/${etat.projet.id}/contenus/${id}/fichier/${i}`);
        if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { erreur?: string }).erreur ?? 'Fichier impossible à créer.');
        return { nom: c.format === 'video' ? `${nom}.mp4` : `${nom}-${i + 1}.png`, donnees: await r.blob() };
      }));
    }
    if (c.format !== 'video') return exporterDiapos(s, mediasDe(etat), nom, c.origine === 'ia');
    setEnCours(0);
    try { return [await exporterVideo(s, mediasDe(etat), nom, c.origine === 'ia', setEnCours)]; } finally { setEnCours(null); }
  };
  const telecharger = () => lancer('fichier', async () => { for (const f of await fabriquer()) await enregistrer(f); }, c.format === 'video' ? 'Vidéo prête.' : 'Images prêtes.');

  return (
    <div className="vue">
      <div className="vue-tete">
        <div className="actions"><a className="b b-doux b-icone" href="#studio" aria-label="Retour au studio"><ArrowLeft size={19} weight="bold" /></a><h1 style={{ fontSize: 'clamp(21px,2.4vw,28px)' }}>{FORMULES[c.formule].nom}</h1></div>
        <div className="actions">
          <span className="puce">{NOMS_STATUT[c.statut]}{c.statut === 'programme' && c.prevuLe ? ` ${quand(c.prevuLe, etat.projet.fuseau)}` : ''}</span>
          <EtatVerif v={{ etat: publiable(c) ? 'vert' : c.verif.etat, points: restants }} />
        </div>
      </div>
      <div className="studio">
        <div className="studio-ecran">
          <Lecteur scenario={s} base={mediasDe(etat)} titre={titreDe(diapos)} auto {...(saut ? { saut } : {})} auChangement={setVue} />
          {c.format !== 'video' && <div className="actions" style={{ justifyContent: 'center' }}>{diapos.map((_, i) => <button key={i} className={`b b-petit ${saut?.i === i ? 'b-encre' : 'b-doux'}`} onClick={() => setSaut((v) => ({ i, n: (v?.n ?? 0) + 1 }))} aria-label={`Diapo ${i + 1}`}>{i + 1}</button>)}</div>}
          <div className="actions" style={{ justifyContent: 'center' }}>
            <button className="b b-cadre" disabled={!!occupe} onClick={telecharger}>{occupe === 'fichier' ? <Attente /> : <DownloadSimple size={19} weight="bold" />}{enCours !== null ? <span className="chiffres">{Math.round(enCours * 100)} %</span> : 'Télécharger'}</button>
            <button className="b b-cadre" onClick={() => setPartage(true)}><ShareNetwork size={19} weight="bold" />Partager</button>
          </div>
        </div>

        <div className="studio-panneau">
          <div className="actions">
            {fige ? <button className="b b-fort" disabled={!!occupe} onClick={() => lancer('variante', () => variante(etat, c, agir))}><IconeVariante size={19} weight="bold" />Refaire autrement</button> : <>
              {c.statut === 'programme'
                ? <button className="b b-cadre" disabled={!!occupe} onClick={() => lancer('retirer', () => agir(`/contenus/${id}/retirer`, {}), 'Retiré du calendrier.')}>Déprogrammer</button>
                : <button className="b b-fort" disabled={!!occupe || !publiable(c)} onClick={async () => { await envoyer(); await lancer('valider', () => agir<Contenu>(`/contenus/${id}/valider`, {}), (r) => `Programmé ${quand(r.prevuLe!, etat.projet.fuseau)}.`); }}>{occupe === 'valider' && <Attente />}Programmer</button>}
              {moi.serveur && <button className="b b-cadre" disabled={!!occupe || !publiable(c)} onClick={async () => { await envoyer(); await lancer('publier', () => agir<Contenu>(`/contenus/${id}/publier`, {}), (r) => (r.statut === 'publie' ? 'C’est publié.' : r.statut === 'echec' ? 'Une sortie a refusé. Regarde ta semaine.' : 'Prêt à partager depuis ton téléphone.')); }}>{occupe === 'publier' ? <Attente /> : <PaperPlaneTilt size={18} weight="bold" />}Publier maintenant</button>}
              <button className="b b-cadre" disabled={!!occupe} onClick={() => lancer('variante', () => variante(etat, c, agir))}><IconeVariante size={18} weight="bold" />Variante</button>
              <button className="b b-nu b-icone b-rouge" aria-label="Écarter ce contenu" disabled={!!occupe} onClick={() => lancer('ecarter', async () => { aEnvoyer.current = null; await agir(`/contenus/${id}`, undefined, 'DELETE'); aller('studio'); }, 'Contenu écarté.')}><Trash size={19} weight="bold" /></button>
            </>}
          </div>
          {alertes('tout')}
          <Segments nom="Réglages du contenu" valeur={onglet} changer={setOnglet} choix={[{ id: 'texte', nom: 'Texte' }, { id: 'style', nom: 'Style et son' }, { id: 'legende', nom: 'Légende' }]} />

          {onglet === 'texte' && <>
            {diapos.map((d, i) => {
              const graves = restants.filter((p) => p.ou === i);
              return (
                <fieldset key={i} disabled={fige} className="diapo" style={{ margin: 0, minWidth: 0 }} data-vue={vue === i ? 'oui' : 'non'} data-gravite={graves.some((p) => p.gravite === 'bloque') ? 'bloque' : graves.some((p) => p.gravite === 'alerte') ? 'alerte' : ''} onFocus={() => setSaut((v) => (v?.i === i ? v : { i, n: (v?.n ?? 0) + 1 }))}>
                  <div className="diapo-tete"><strong>{i + 1}. {NOMS_DIAPO[d.genre]}</strong>
                    {!fige && <span style={{ display: 'flex' }}>
                      <button className="b b-nu b-petit b-icone" aria-label="Monter" disabled={i === 0} onClick={() => poserListe(echanger(diapos, i, i - 1), i - 1)}><ArrowUp size={16} weight="bold" /></button>
                      <button className="b b-nu b-petit b-icone" aria-label="Descendre" disabled={i === diapos.length - 1} onClick={() => poserListe(echanger(diapos, i, i + 1), i + 1)}><ArrowDown size={16} weight="bold" /></button>
                      <button className="b b-nu b-petit b-icone" aria-label="Retirer" disabled={diapos.length <= 2} onClick={() => poserListe(diapos.filter((_, k) => k !== i), Math.max(0, i - 1))}><Trash size={16} weight="bold" /></button>
                    </span>}
                  </div>
                  <Champs d={d} i={i} changer={(x) => changer(i, x)} />
                  {alertes(i)}
                </fieldset>
              );
            })}
            {!fige && diapos.length < 10 && <div className="champ"><label htmlFor="ajout">Ajouter une diapo</label><select id="ajout" className="saisie" value="" onChange={(e) => { const v = VIERGE[e.target.value as Diapo['genre']]; if (v) poserListe([...diapos.slice(0, -1), structuredClone(v), ...diapos.slice(-1)], diapos.length - 1); }}><option value="">Choisir un modèle</option>{Object.keys(VIERGE).map((g) => <option key={g} value={g}>{NOMS_DIAPO[g as Diapo['genre']]}</option>)}</select></div>}
          </>}

          {onglet === 'style' && <>
            <div className="champ"><span className="etiquette">Format</span><Segments nom="Format" valeur={c.format} changer={(format: Format) => regler({ format })} choix={(['video', 'diapos', 'carrousel'] as const).map((x) => ({ id: x, nom: NOMS_FORMAT[x] }))} /></div>
            <div className="champ"><span className="etiquette">Style</span><div className="styles-choix">{(Object.keys(STYLES) as StyleId[]).map((x) => <button key={x} disabled={fige} aria-pressed={x === c.style} onClick={() => regler({ style: x })}><Vignette scenario={{ ...s, style: x }} base={mediasDe(etat)} />{STYLES[x].nom}</button>)}</div></div>
            {c.format === 'video' && <div className="champ"><span className="etiquette">Musique</span><div className="sons">{(Object.keys(SONS) as SonId[]).map((x) => <button key={x} disabled={fige} aria-pressed={x === c.son} onClick={() => regler({ son: x })}><b>{SONS[x].nom}</b><span>{SONS[x].resume}</span></button>)}</div><small>Composée par Tambour : aucun droit à payer.</small></div>}
          </>}

          {onglet === 'legende' && <>
            <Champ libelle="Légende" aide="Le lien suivi s’ajoute tout seul là où il est cliquable. Ailleurs, elle renvoie à ta bio.">{(p) => <textarea {...p} className="saisie" rows={8} readOnly={fige} value={legende} onChange={(e) => { setLegende(e.target.value); plusTard({ legende: e.target.value }); }} />}</Champ>
            {alertes('legende')}
            <div><Copier texte={legende} nom="Copier la légende" /></div>
          </>}

          <Preuves c={c} faits={etat.faits} />
        </div>
      </div>
      {partage && <Partage c={c} fabriquer={fabriquer} progression={enCours} fermer={() => setPartage(false)} />}
    </div>
  );
}

const echanger = (l: Diapo[], a: number, b: number) => { const x = [...l]; [x[a], x[b]] = [x[b]!, x[a]!]; return x; };
const phraseAutour = (t: string, x: string) => t.split(/(?<=[.!?\n])\s+/).find((p) => p.includes(x))?.trim() ?? x;

function Alerte({ p, fige, prouver, assumer }: { p: Point; fige: boolean; prouver: () => void; assumer: () => void }) {
  const Icone = p.gravite === 'bloque' ? WarningOctagon : p.gravite === 'alerte' ? Warning : Info;
  const prouvable = p.genre === 'chiffre' || p.genre === 'avis';
  return (
    <div className="point" data-g={p.gravite}>
      <Icone size={20} weight="fill" aria-hidden="true" />
      <span>{p.message}</span>
      {!fige && (prouvable || p.gravite === 'alerte') && <span className="actions">{prouvable && <button onClick={prouver}>C’est vrai, l’ajouter à mes faits</button>}{p.gravite === 'alerte' && <button onClick={assumer}>J’assume</button>}</span>}
    </div>
  );
}

function Preuves({ c, faits }: { c: Contenu; faits: Fait[] }) {
  const lies = faits.filter((f) => c.faits.includes(f.id));
  if (!lies.length) return null;
  return <div className="bloc" style={{ gap: 8 }}><h2 style={{ fontSize: 17 }}>Ce qui le prouve</h2>{lies.map((f) => <p key={f.id} style={{ display: 'grid', gridTemplateColumns: '20px 1fr', gap: 9 }}><CheckCircle size={20} weight="fill" color="var(--succes)" style={{ marginTop: 2 }} /><span>{f.texte}{f.source.ref && <span className="gris"> · {f.source.genre === 'github' ? `commit ${f.source.ref}` : f.source.ref}</span>}{f.source.auteur && <span className="gris"> · {f.source.auteur}</span>}</span></p>)}</div>;
}

function Champs({ d, i, changer }: { d: Diapo; i: number; changer: (d: Diapo) => void }) {
  const zone = (cle: string, libelle: string, valeur: string, max: number, autre?: { court?: boolean }) => (
    <Champ key={cle} libelle={libelle}>{(p) => autre?.court ? <input {...p} className="saisie" maxLength={max} value={valeur} onChange={(e) => changer({ ...d, [cle]: e.target.value } as Diapo)} /> : <textarea {...p} className="saisie" rows={2} maxLength={max} value={valeur} onChange={(e) => changer({ ...d, [cle]: e.target.value.replace(/\n/g, ' ') } as Diapo)} />}</Champ>
  );
  switch (d.genre) {
    case 'accroche': return <>{zone('texte', 'Texte', d.texte, 140)}{i === 0 && <small className="gris">Entoure un mot d’*étoiles* pour le mettre en couleur.</small>}</>;
    case 'point': return <>{zone('texte', 'Texte', d.texte, 180)}{zone('detail', 'Précision', d.detail ?? '', 240)}</>;
    case 'bascule': return <div className="deux">{zone('avant', 'Avant', d.avant, 120)}{zone('apres', 'Après', d.apres, 120)}</div>;
    case 'chiffre': return <div className="deux">{zone('valeur', 'Chiffre', d.valeur, 24, { court: true })}{zone('legende', 'Ce qu’il compte', d.legende, 160)}</div>;
    case 'avis': return <>{zone('texte', 'Avis, mot pour mot', d.texte, 260)}<div className="deux">{zone('auteur', 'Auteur', d.auteur, 80, { court: true })}<Champ libelle="Note">{(p) => <span style={{ display: 'flex', gap: 2, minHeight: 46, alignItems: 'center' }} id={p.id}>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className="b b-nu b-petit b-icone" aria-label={`${n} sur 5`} aria-pressed={d.note === n} onClick={() => changer({ ...d, note: n })}><Star size={20} weight={(d.note ?? 0) >= n ? 'fill' : 'regular'} /></button>)}</span>}</Champ></div></>;
    case 'liste': return <>{zone('titre', 'Titre', d.titre, 80, { court: true })}<Champ libelle="Lignes" aide="Une par ligne, six au plus.">{(p) => <LignesListe id={p.id} lignes={d.lignes} changer={(lignes) => changer({ ...d, lignes })} />}</Champ></>;
    case 'dialogue': return <>{d.lignes.map((l, k) => <Champ key={k} libelle={l.de === 'eux' ? 'Client' : 'Toi'}>{(p) => <textarea {...p} className="saisie" rows={1} maxLength={160} value={l.texte} onChange={(e) => changer({ ...d, lignes: d.lignes.map((x, m) => (m === k ? { ...x, texte: e.target.value.replace(/\n/g, ' ') } : x)) })} />}</Champ>)}
      <span className="actions">{d.lignes.length < 6 && <button type="button" className="b b-doux b-petit" onClick={() => changer({ ...d, lignes: [...d.lignes, { de: d.lignes.at(-1)?.de === 'eux' ? 'nous' : 'eux', texte: 'Message' }] })}><Plus size={16} weight="bold" />Message</button>}{d.lignes.length > 1 && <button type="button" className="b b-doux b-petit" onClick={() => changer({ ...d, lignes: d.lignes.slice(0, -1) })}>Retirer le dernier</button>}</span></>;
    case 'ecran': return <>{zone('texte', 'Texte', d.texte, 120)}<Capture d={d} changer={changer} /></>;
    case 'livraison': return <>{zone('commande', 'Commande', d.commande, 90, { court: true })}{zone('texte', 'Texte', d.texte, 120)}</>;
    case 'appel': return <>{zone('texte', 'Texte', d.texte, 120)}{zone('mention', 'Mention', d.mention ?? '', 80, { court: true })}</>;
  }
}

/** Garde la frappe telle quelle : une ligne vide en cours de saisie ne disparaît pas. */
function LignesListe({ id, lignes, changer }: { id: string; lignes: string[]; changer: (l: string[]) => void }) {
  const [t, setT] = useState(lignes.join('\n'));
  useEffect(() => { if (t.split('\n').map((x) => x.trim()).filter(Boolean).join('\n') !== lignes.join('\n')) setT(lignes.join('\n')); }, [lignes.join('\n')]);
  return <textarea id={id} className="saisie" rows={Math.max(3, lignes.length)} value={t} onChange={(e) => { setT(e.target.value); const l = e.target.value.split('\n').map((x) => x.trim().slice(0, 90)).filter(Boolean).slice(0, 6); if (l.length >= 2) changer(l); }} />;
}

function Capture({ d, changer }: { d: Extract<Diapo, { genre: 'ecran' }>; changer: (d: Diapo) => void }) {
  const { etat } = useProjet();
  const { occupe, lancer } = useAction();
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="actions">
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="Capture d’écran" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void lancer('image', async () => { const r = await appel<{ id: string }>(`/projets/${etat.projet.id}/medias`, { donnees: await preparerImage(f) }); changer({ ...d, image: r.id }); }); }} />
      <button type="button" className="b b-doux" disabled={!!occupe} onClick={() => ref.current!.click()}>{occupe ? <Attente /> : <IconeImage size={19} weight="bold" />}{d.image ? 'Changer l’image' : 'Choisir une image'}</button>
    </div>
  );
}

interface InfosPartage { page: string; lien: string; bio: string; legendes: { reseau: string; nom: string; texte: string }[] }
function Partage({ c, fabriquer, progression, fermer }: { c: Contenu; fabriquer: () => Promise<Fichier[]>; progression: number | null; fermer: () => void }) {
  const { etat, moi, agir } = useProjet();
  const { occupe, lancer } = useAction();
  const [infos, setInfos] = useState<InfosPartage | null>(null);
  const [qr, setQr] = useState('');
  const [reseau, setReseau] = useState('');
  useEffect(() => {
    void lancer('partage', () => appel<InfosPartage>(`/projets/${etat.projet.id}/contenus/${c.id}/partage`)).then(async (r) => {
      if (!r) return;
      setInfos(r);
      setReseau(r.legendes[0]?.reseau ?? '');
      if (moi.serveur) setQr((await import('uqr')).renderSVG(r.page, { border: 1 }));
    });
  }, [c.id]);
  const texte = infos?.legendes.find((l) => l.reseau === reseau)?.texte ?? c.legende;
  return (
    <Fenetre titre="Partager" fermer={fermer} pied={c.statut === 'publie' ? undefined : <button className="b b-fort" disabled={!!occupe || !publiable(c)} onClick={async () => { if (await lancer('publie', () => agir(`/contenus/${c.id}/publie`, {}), 'Noté. Les visites comptent dès maintenant.')) fermer(); }}><CheckCircle size={19} weight="fill" />C’est publié</button>}>
      {!infos ? <Attente /> : <>
        {moi.serveur && qr && <div style={{ display: 'grid', gridTemplateColumns: '132px 1fr', gap: 18, alignItems: 'center' }}>
          <div style={{ width: 132 }} role="img" aria-label="QR code de la page de partage" dangerouslySetInnerHTML={{ __html: qr }} />
          <div className="bloc" style={{ gap: 8 }}><b>Scanne avec ton téléphone</b><span className="gris">La vidéo et la légende s’ouvrent, prêtes pour TikTok, Reels ou Shorts.</span><span><Copier texte={infos.page} nom="Copier le lien" className="b-doux b-petit" /></span></div>
        </div>}
        <button className="b b-encre" disabled={!!occupe} onClick={() => lancer('f', async () => { for (const f of await fabriquer()) await enregistrer(f); }, 'Fichier prêt.')}>{occupe === 'f' ? <Attente /> : <DownloadSimple size={19} weight="bold" />}{progression !== null ? <span className="chiffres">Fabrication {Math.round(progression * 100)} %</span> : c.format === 'video' ? 'Télécharger la vidéo' : 'Télécharger les images'}</button>
        <div className="champ">
          <span className="etiquette">Légende{infos.legendes.length > 1 ? ' par réseau' : ''}</span>
          {infos.legendes.length > 1 && <Segments nom="Réseau" valeur={reseau} changer={setReseau} choix={infos.legendes.map((l) => ({ id: l.reseau, nom: l.nom }))} />}
          <textarea className="saisie" aria-label="Légende" readOnly rows={6} value={texte} />
          <span><Copier texte={texte} nom="Copier la légende" /></span>
        </div>
        <div className="champ"><span className="etiquette">Lien suivi</span><span className="actions"><code className="code">{infos.lien.replace(/^https?:\/\//, '')}</code><Copier texte={infos.lien} className="b-doux b-petit" /></span>{!moi.serveur && <small>Ce lien fonctionnera une fois Tambour sur ton domaine.</small>}</div>
      </>}
    </Fenetre>
  );
}
