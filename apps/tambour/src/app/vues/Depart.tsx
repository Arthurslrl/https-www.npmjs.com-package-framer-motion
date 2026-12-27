import { ArrowRight, MagnifyingGlass } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';
import { creneaux, estInfinitif, lireTexte, type Contenu, type Fait, type Projet } from '../../domaine';
import { aller, appel, choisirProjet, useMagasin } from '../client';
import { Attente, Champ, Marque, useAction } from '../ui';
import { Angles } from './Reglages';

const PALETTES = [
  { nom: 'Bleu', fond: '#2B4BFF', encre: '#0E1433', accent: '#FFD84D' }, { nom: 'Vert', fond: '#1F7A4D', encre: '#10231A', accent: '#FFC531' },
  { nom: 'Rouge', fond: '#D7263D', encre: '#23070C', accent: '#FFE1A8' }, { nom: 'Rose', fond: '#E0418B', encre: '#2B0A1A', accent: '#FFE66B' },
  { nom: 'Orange', fond: '#F26B1D', encre: '#2A1204', accent: '#FFF0C2' }, { nom: 'Nuit', fond: '#1D2433', encre: '#0B0F18', accent: '#7EE0C3' },
];
const net = (u: string) => u.trim().replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

/** Ce que le visiteur a tapé sur la page d'accueil. */
const apporte = (() => { let x: { nom: string; texte: string } | null | undefined; return () => { if (x === undefined) try { x = JSON.parse(sessionStorage.getItem('tambour:neuf') ?? 'null'); } catch { x = null; } return x && x.nom !== 'Bocal' ? x : null; }; })();

/** Trois questions, puis une vraie vidéo. */
export function Depart() {
  const { moi } = useMagasin();
  const { occupe, lancer } = useAction();
  const [pas, setPas] = useState(0);
  const [p, setP] = useState({ nom: apporte()?.nom ?? '', url: '', pour: '', angles: [] as Projet['angles'], langue: 'fr' as 'fr' | 'en' });
  const [marque, setMarque] = useState({ fond: PALETTES[0]!.fond, encre: PALETTES[0]!.encre, accent: PALETTES[0]!.accent });
  const [trouvees, setTrouvees] = useState<string[]>([]);
  const [neuf, setNeuf] = useState(apporte()?.texte ?? '');
  const angles = p.angles.filter((a) => a.sinon.trim() && a.peut.trim());
  const anglesBons = angles.length > 0 && angles.every((a) => estInfinitif(a.sinon) && estInfinitif(a.peut));
  const faits = useMemo(() => lireTexte(neuf, new Date().toISOString()), [neuf]);

  const lireSite = () => lancer('site', async () => {
    const r = await appel<{ nom: string; palette: string[]; langue: 'fr' | 'en' }>('/import/site', { url: p.url });
    setP({ ...p, nom: p.nom || r.nom, langue: r.langue });
    if (r.palette[0]) { setTrouvees(r.palette); setMarque({ ...marque, fond: r.palette[0] }); }
  }, 'Nom et couleurs repris de ton site.');

  const finir = () => lancer('finir', async () => {
    const cree = await appel<Projet>('/projets', { ...p, url: net(p.url), angles, marque: { nom: p.nom.trim(), url: net(p.url), ...marque }, fuseau: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris' });
    const { crees } = await appel<{ crees: Fait[] }>(`/projets/${cree.id}/faits`, { texte: neuf });
    let premier: Contenu | null = null;
    const f = crees.find((x) => x.type !== 'question' || x.detail);
    if (f) {
      const place = creneaux(cree.cadence, cree.fuseau, new Date(), 14)[0];
      premier = await appel<Contenu>(`/projets/${cree.id}/contenus`, { faitId: f.id, ...(place ? { prevuLe: place.date.toISOString() } : {}) });
    }
    await choisirProjet(cree.id);
    aller(premier ? `studio-${premier.id}` : 'faits');
  });
  const suivant = [!!p.nom.trim(), anglesBons, faits.length > 0][pas]!;

  return (
    <div className="entree">
      <header><Marque href={moi?.projets.length ? '#semaine' : __APERCU__ ? '#' : '/'} />{!!moi?.projets.length && <a className="b b-nu" href="#semaine">Annuler</a>}</header>
      <main>
        <form className="panneau panneau-large" onSubmit={(e) => { e.preventDefault(); if (!suivant) return; if (pas < 2) setPas(pas + 1); else void finir(); }}>
          <div className="pas" role="img" aria-label={`Étape ${pas + 1} sur 3`}>{[0, 1, 2].map((i) => <i key={i} data-ok={i <= pas ? 'oui' : 'non'} />)}</div>
          {pas === 0 && <>
            <h1>Quelle app ?</h1>
            <Champ libelle="Son adresse" {...(moi?.serveur ? { aide: 'Tambour y lit le nom et les couleurs.' } : {})}>{(x) => <span style={{ display: 'flex', gap: 8 }}><input {...x} className="saisie" value={p.url} onChange={(e) => setP({ ...p, url: e.target.value })} placeholder="monapp.fr" autoCapitalize="off" autoCorrect="off" spellCheck={false} inputMode="url" />{moi?.serveur && <button type="button" className="b b-doux" disabled={net(p.url).length < 4 || !!occupe} onClick={lireSite}>{occupe === 'site' ? <Attente /> : <MagnifyingGlass size={18} weight="bold" />}Lire</button>}</span>}</Champ>
            <Champ libelle="Son nom">{(x) => <input {...x} className="saisie" value={p.nom} maxLength={40} required onChange={(e) => setP({ ...p, nom: e.target.value })} />}</Champ>
            <div className="champ"><span className="etiquette">Sa couleur</span><div className="actions">
              {(trouvees.length ? trouvees.map((fond) => ({ nom: fond, fond, encre: marque.encre, accent: marque.accent })) : PALETTES).map((c) => <button key={c.nom} type="button" aria-label={c.nom} aria-pressed={marque.fond === c.fond} onClick={() => setMarque({ fond: c.fond, encre: c.encre, accent: c.accent })} style={{ width: 44, height: 44, borderRadius: 12, background: c.fond, boxShadow: marque.fond === c.fond ? '0 0 0 3px #fff, 0 0 0 6px var(--encre)' : 'none' }} />)}
              <input type="color" aria-label="Autre couleur" className="saisie" style={{ height: 44, minHeight: 44 }} value={marque.fond.toLowerCase()} onChange={(e) => setMarque({ ...marque, fond: e.target.value.toUpperCase() })} />
            </div></div>
          </>}
          {pas === 1 && <>
            <h1>Qu’est-ce que {p.nom.trim()} change ?</h1>
            <Angles angles={p.angles} nom={p.nom.trim()} changer={(a) => setP({ ...p, angles: a })} />
            <Champ libelle="Pour qui" aide="Facultatif.">{(x) => <input {...x} className="saisie" maxLength={120} value={p.pour} onChange={(e) => setP({ ...p, pour: e.target.value })} placeholder="les foyers qui veulent moins jeter" />}</Champ>
          </>}
          {pas === 2 && <>
            <h1>Quoi de neuf ?</h1>
            <Champ libelle="Tes dernières nouveautés, un avis, un chiffre" aide={faits.length ? `${faits.length > 1 ? `${faits.length} faits reconnus` : 'Un fait reconnu'}. Uniquement du vrai : le garde-fou s’appuie dessus.` : 'Une ligne par fait. Uniquement du vrai : le garde-fou s’appuie dessus.'}>{(x) => <textarea {...x} className="saisie" rows={6} value={neuf} onChange={(e) => setNeuf(e.target.value)} placeholder={'Partage de liste à deux\n« Je ne jette presque plus rien » Maïlys, 5/5'} />}</Champ>
          </>}
          <div className="actions" style={{ justifyContent: 'space-between' }}>
            {pas > 0 ? <button type="button" className="b b-doux" onClick={() => setPas(pas - 1)}>Retour</button> : <span />}
            <button className="b b-fort b-grand" disabled={!suivant || !!occupe}>{occupe === 'finir' && <Attente />}{pas < 2 ? 'Continuer' : 'Voir ma première vidéo'}{pas < 2 && <ArrowRight size={19} weight="bold" />}</button>
          </div>
        </form>
      </main>
    </div>
  );
}
