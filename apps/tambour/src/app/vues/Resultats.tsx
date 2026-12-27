import { ArrowDown, ArrowUp, Table } from '@phosphor-icons/react';
import { useRef, useState } from 'react';
import { STYLES, type StyleId } from '../../moteur';
import { FORMULES, titreDe, type FormuleId } from '../../domaine';
import { rafraichir, useMagasin, useProjet } from '../client';
import { euros, Fenetre, nombre, NOMS_FORMAT, pluriel, Segments } from '../ui';
import { Apercu } from './commun';

const NOMS_CRITERE = { formule: 'Formule', style: 'Style', format: 'Format' } as const;
const nomLecon = (critere: keyof typeof NOMS_CRITERE, id: string) => (critere === 'formule' ? FORMULES[id as FormuleId]?.nom : critere === 'style' ? STYLES[id as StyleId]?.nom : NOMS_FORMAT[id as 'video']) ?? id;

export function Resultats() {
  const { etat } = useProjet();
  const { periode } = useMagasin();
  const [table, setTable] = useState(false);
  const { bilan: b } = etat;
  const visites = b.total.visites + b.total.bio, avant = b.precedent.visites + b.precedent.bio;
  const conv = visites ? b.total.inscriptions / visites : 0;
  const ecart = (n: number, p: number) => (p >= 10 ? Math.round(((n - p) / p) * 100) : null);
  const mesures = [
    { nom: 'Visites', valeur: nombre(visites), e: ecart(visites, avant), note: `${nombre(b.total.bio)} par la bio` },
    { nom: 'Inscriptions', valeur: nombre(b.total.inscriptions), e: ecart(b.total.inscriptions, b.precedent.inscriptions), note: `${(conv * 100).toFixed(1).replace('.', ',')} % des visites` },
    { nom: 'Ventes', valeur: nombre(b.total.ventes), e: ecart(b.total.ventes, b.precedent.ventes), note: 'reliées à un contenu' },
    { nom: 'Encaissé', valeur: euros(b.total.montant), e: ecart(b.total.montant, b.precedent.montant), note: b.total.ventes ? `${euros(Math.round(b.total.montant / b.total.ventes))} par vente` : 'aucune vente' },
  ];
  return (
    <div className="vue">
      <div className="vue-tete"><h1>Résultats</h1><Segments nom="Période" valeur={String(periode)} changer={(v) => void rafraichir(Number(v))} choix={[{ id: '7', nom: '7 jours' }, { id: '28', nom: '28 jours' }, { id: '90', nom: '90 jours' }]} /></div>
      {!b.mesures ? <div className="vide"><h3>Rien à compter pour l’instant</h3><p>Dès la première publication, chaque lien suivi relie les visites, les inscriptions et les ventes à la vidéo qui les a amenées.</p><a className="b b-encre" href="#semaine">Préparer la semaine</a></div> : <>
        <dl className="mesures">{mesures.map((m) => (
          <div key={m.nom}><dt>{m.nom}</dt><dd className="chiffres">{m.valeur}</dd><dd className="note">{m.e !== null && <span style={{ color: m.e >= 0 ? 'var(--succes)' : 'var(--erreur)', fontWeight: 800, marginRight: 7, whiteSpace: 'nowrap' }}>{m.e >= 0 ? <ArrowUp size={13} weight="bold" style={{ display: 'inline', verticalAlign: -1 }} aria-label="hausse" /> : <ArrowDown size={13} weight="bold" style={{ display: 'inline', verticalAlign: -1 }} aria-label="baisse" />} {Math.abs(m.e)} %</span>}{m.note}</dd></div>
        ))}</dl>
        <section className="bloc">
          <div className="graphes">
            <Barres titre="Visites par jour" jours={b.jours.map((j) => ({ jour: j.jour, v: j.visites }))} unite="visite" />
            <Barres titre="Inscriptions par jour" jours={b.jours.map((j) => ({ jour: j.jour, v: j.inscriptions }))} unite="inscription" />
          </div>
          <div><button className="b b-doux b-petit" onClick={() => setTable(true)}><Table size={17} weight="bold" />Voir en tableau</button></div>
        </section>
        <section className="bloc">
          <h2 className="sous-titre">Qui ramène quoi</h2>
          <div style={{ overflowX: 'auto' }}><table className="table">
            <thead><tr><th>Contenu</th><th className="n">Visites</th><th className="n">Inscrits</th><th className="n large">Ventes</th><th className="n large">Encaissé</th></tr></thead>
            <tbody>{b.contenus.slice(0, 10).map(({ id, resultat: r }) => { const c = etat.contenus.find((x) => x.id === id); return c && (
              <tr key={id}><td><a className="contenu-cell" href={`#studio-${id}`}><Apercu c={c} /><span>{titreDe(c.diapos)}<small>{FORMULES[c.formule].nom}, {STYLES[c.style].nom}</small></span></a></td><td className="n">{nombre(r.visites + r.bio)}</td><td className="n">{nombre(r.inscriptions)}</td><td className="n large">{nombre(r.ventes)}</td><td className="n large">{euros(r.montant)}</td></tr>
            ); })}</tbody>
          </table></div>
        </section>
        <section className="bloc">
          <h2 className="sous-titre">Ce que Tambour en retient</h2>
          <p style={{ maxWidth: '64ch' }}>{etat.conclusion}</p>
          {b.lecons.length > 0 && <div className="graphes">{(['formule', 'style'] as const).map((critere) => {
            const l = b.lecons.filter((x) => x.critere === critere);
            return <div key={critere} className="bloc"><h3 style={{ fontSize: 17 }}>{NOMS_CRITERE[critere]}</h3><div className="lecons">{l.map((x) => (
              <div key={x.id} className="lecon"><span>{nomLecon(critere, x.id)}</span><span><i style={{ display: 'block', width: `${Math.max(2, x.rang * 100)}%` }} /></span><small className="chiffres">{pluriel(x.essais, 'essai')}</small></div>
            ))}</div></div>;
          })}</div>}
          {b.lecons.length > 0 && <p className="gris" style={{ maxWidth: '64ch' }}>La barre donne le rang moyen parmi tes contenus. Au-delà du trait, au milieu, le choix fait mieux que la moitié d’entre eux.</p>}
        </section>
      </>}
      {table && <Fenetre titre="Jour par jour" fermer={() => setTable(false)}><table className="table"><thead><tr><th>Jour</th><th className="n">Visites</th><th className="n">Inscrits</th><th className="n">Ventes</th></tr></thead><tbody>{[...b.jours].reverse().map((j) => <tr key={j.jour}><td>{jourCourt(j.jour)}</td><td className="n">{nombre(j.visites)}</td><td className="n">{nombre(j.inscriptions)}</td><td className="n">{nombre(j.ventes)}</td></tr>)}</tbody></table></Fenetre>}
    </div>
  );
}

const jourCourt = (j: string, long = false) => new Intl.DateTimeFormat('fr', { day: 'numeric', month: long ? 'long' : 'short', timeZone: 'UTC' }).format(new Date(`${j}T00:00:00Z`));
const rond = (n: number) => { const p = 10 ** Math.floor(Math.log10(Math.max(1, n))); return Math.max(2, [1, 2, 4, 5, 10].map((k) => k * p).find((x) => x >= n)!); };

function Barres({ titre, jours, unite }: { titre: string; jours: { jour: string; v: number }[]; unite: string }) {
  const [i, setI] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const haut = rond(Math.max(...jours.map((j) => j.v)));
  const L = 560, H = 168, bas = 22, gauche = 38;
  const pas = (L - gauche) / jours.length;
  const y = (v: number) => H - bas - (v / haut) * (H - bas - 8);
  const viser = (x: number) => { const r = ref.current!.getBoundingClientRect(); const k = Math.floor((((x - r.left) / r.width) * L - gauche) / pas); setI(k >= 0 && k < jours.length ? k : null); };
  const vise = i === null ? null : jours[i]!;
  return (
    <figure className="bloc" style={{ gap: 12 }}>
      <figcaption style={{ fontWeight: 750 }}>{titre}</figcaption>
      <div className="graphe" ref={ref} tabIndex={0} role="group" aria-label={`${titre}. Flèches gauche et droite pour lire chaque jour.`} onPointerMove={(e) => viser(e.clientX)} onPointerDown={(e) => viser(e.clientX)} onPointerLeave={() => setI(null)} onBlur={() => setI(null)}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') setI(Math.min(jours.length - 1, (i ?? -1) + 1)); else if (e.key === 'ArrowLeft') setI(Math.max(0, (i ?? jours.length) - 1)); else return; e.preventDefault(); }}>
        <svg viewBox={`0 0 ${L} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          {[0, haut / 2, haut].map((v) => <line key={v} x1={gauche} x2={L} y1={y(v)} y2={y(v)} stroke={v ? 'var(--ligne)' : 'var(--ligne-forte)'} strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
          {jours.map((j, k) => { const w = Math.max(1.5, pas - 2); const x = gauche + k * pas + 1; const h = y(0) - y(j.v); const r = Math.min(4, w / 2, h); return j.v > 0 && <path key={j.jour} d={`M${x} ${y(0)}V${y(j.v) + r}q0-${r} ${r}-${r}h${w - 2 * r}q${r} 0 ${r} ${r}V${y(0)}z`} fill="var(--encre)" opacity={i === null || i === k ? 1 : 0.35} />; })}
        </svg>
        <div aria-hidden="true" className="chiffres gris" style={{ position: 'absolute', inset: 0, fontSize: 12.5, fontWeight: 600, pointerEvents: 'none' }}>
          {[haut / 2, haut].map((v) => <span key={v} style={{ position: 'absolute', left: 0, top: `${(y(v) / H) * 100}%`, transform: 'translateY(-50%)' }}>{nombre(v)}</span>)}
          <span style={{ position: 'absolute', left: `${(gauche / L) * 100}%`, bottom: 0 }}>{jourCourt(jours[0]!.jour)}</span><span style={{ position: 'absolute', right: 0, bottom: 0 }}>{jourCourt(jours.at(-1)!.jour)}</span>
        </div>
        {vise && <div className="graphe-info" role="status" style={{ left: `${Math.min(88, Math.max(14, ((gauche + (i! + 0.5) * pas) / L) * 100))}%` }}>{jourCourt(vise.jour, true)} : {pluriel(vise.v, unite)}</div>}
      </div>
    </figure>
  );
}
