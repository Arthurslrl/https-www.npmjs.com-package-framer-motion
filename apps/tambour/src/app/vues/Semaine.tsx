import { CaretLeft, CaretRight, Check, Clock, DeviceMobile, Eye, PencilSimple, Play, Robot, SlidersHorizontal, Stop, Warning, X } from '@phosphor-icons/react';
import { useEffect, useMemo, useState } from 'react';
import { caseDe, creneaux, debutSemaine, enLocal, FORMULES, JOURS, PLAFOND, publiable, titreDe, type Brief, type Cadence, type Contenu } from '../../domaine';
import { aller, appel, rafraichir, useProjet } from '../client';
import { jouerPad, useBoucle } from '../boucle';
import { annoncer, Attente, Bascule, EtatVerif, NOMS_FORMAT, NOMS_STATUT, pluriel, quand, useAction } from '../ui';
import { Apercu, Creer } from './commun';

const J = 86_400_000;
const ICONES = { a_valider: Eye, programme: Clock, publie: Check, echec: Warning, ecarte: X };

export function Semaine() {
  const { etat, agir } = useProjet();
  const { projet: p, contenus, briefs, publications, faits } = etat;
  const { occupe, lancer } = useAction();
  /** En fin de semaine, tout ce qui reste à faire est dans la suivante : on l'ouvre directement. */
  const ecartDe = (iso: string) => Math.round((debutSemaine(new Date(iso), p.fuseau).getTime() - debutSemaine(new Date(), p.fuseau).getTime()) / (7 * J));
  const [ecart, setEcart] = useState(() => { const s = contenus.filter((c) => c.prevuLe && c.prevuLe > new Date().toISOString() && c.statut !== 'publie').map((c) => c.prevuLe!).sort()[0]; return s && ecartDe(s) === 1 ? 1 : 0; });
  const [reglage, setReglage] = useState(false);
  const [cadence, setCadence] = useState<Cadence>(p.cadence);
  const [brief, setBrief] = useState<Brief | null>(null);
  useEffect(() => setCadence(p.cadence), [p.cadence]);

  const maintenant = new Date();
  const lundi = useMemo(() => debutSemaine(new Date(debutSemaine(maintenant, p.fuseau).getTime() + ecart * 7 * J + J / 2), p.fuseau), [ecart, p.fuseau]);
  const fin = new Date(lundi.getTime() + 7 * J + J / 12);
  const aujourdhui = enLocal(maintenant, p.fuseau);
  const cases = useMemo(() => {
    const m = new Map<string, Contenu>();
    for (const c of contenus) {
      const d = c.prevuLe ?? c.publieLe;
      if (d && d >= lundi.toISOString() && d < fin.toISOString()) m.set(caseDe(new Date(d), cadence, p.fuseau), c);
    }
    return m;
  }, [contenus, cadence, lundi]);
  const enAttente = useMemo(() => new Map(briefs.filter((b) => b.pourLe >= lundi.toISOString() && b.pourLe < fin.toISOString()).map((b) => [caseDe(new Date(b.pourLe), cadence, p.fuseau), b])), [briefs, cadence, lundi]);
  const { pas, basculer } = useBoucle(new Set(cadence.pads));

  const enregistrer = async (c: Cadence) => {
    const avant = cadence;
    setCadence(c);
    const ok = await lancer('cadence', () => agir('/cadence', c, 'PUT'));
    if (!ok) setCadence(avant);
  };
  const toucher = (id: string) => {
    const [j, r] = id.split('-').map(Number) as [number, number];
    const allume = cadence.pads.includes(id);
    if (!allume) {
      if (cadence.pads.length >= PLAFOND[etat.offre]) return annoncer(`Ton offre comprend ${PLAFOND[etat.offre]} publications par semaine.`, 'erreur');
      jouerPad(r, j);
    }
    void enregistrer({ ...cadence, pads: allume ? cadence.pads.filter((x) => x !== id) : [...cadence.pads, id] });
  };

  const aValider = contenus.filter((c) => c.statut === 'a_valider').sort((a, b) => (a.prevuLe ?? '9').localeCompare(b.prevuLe ?? '9'));
  const verts = aValider.filter((c) => publiable(c));
  const aFaire = contenus.filter((c) => publications.some((x) => x.contenuId === c.id && x.statut === 'a_faire'));
  const echecs = contenus.filter((c) => c.statut === 'echec');
  const prochaines = creneaux(cadence, p.fuseau, maintenant, 7).length;
  const jourDate = (j: number) => new Date(lundi.getTime() + (j - 1) * J + J / 2);

  return (
    <div className="vue">
      <div className="vue-tete">
        <h1>Ta semaine</h1>
        <div className="actions">
          <button className="b b-fort" disabled={!!occupe || !faits.length} onClick={() => lancer('remplir', async () => { const r = await agir<{ contenus: number; briefs: number }>('/remplir', {}); const suite = creneaux(cadence, p.fuseau, new Date(), 7)[0]; if (suite) setEcart(ecartDe(suite.date.toISOString())); return r; }, (r) => (r.briefs ? `${pluriel(r.briefs, 'créneau', 'créneaux')} en attente de ton IA.` : `${pluriel(r.contenus, 'contenu')} prêt${r.contenus > 1 ? 's' : ''} à relire.`))}>{occupe === 'remplir' && <Attente />}Remplir la semaine</button>
        </div>
      </div>

      {!faits.length && <div className="vide"><h3>Tout part d’un fait</h3><p>Colle ce que tu viens de sortir, un avis reçu ou un chiffre. Tambour s’occupe du reste.</p><a className="b b-encre" href="#faits">Ajouter un fait</a></div>}

      <section className="boite" aria-label="Boîte à rythmes de la semaine">
        <div className="boite-tete">
          <div className="semaine-nav">
            <button className="b b-nu b-icone" onClick={() => setEcart(ecart - 1)} aria-label="Semaine précédente"><CaretLeft size={18} weight="bold" /></button>
            <span aria-live="polite">{quand(jourDate(1).toISOString(), p.fuseau, { day: 'numeric', month: 'short' })} au {quand(jourDate(7).toISOString(), p.fuseau, { day: 'numeric', month: 'short' })}</span>
            <button className="b b-nu b-icone" onClick={() => setEcart(ecart + 1)} aria-label="Semaine suivante"><CaretRight size={18} weight="bold" /></button>
            {ecart !== 0 && <button className="b b-nu b-petit" onClick={() => setEcart(0)}>Aujourd’hui</button>}
          </div>
          <div className="actions">
            <button className="b b-cadre b-petit" onClick={basculer} aria-pressed={pas !== null}>{pas !== null ? <Stop size={16} weight="fill" /> : <Play size={16} weight="fill" />}{pas !== null ? 'Arrêter' : 'Écouter'}</button>
            <button className="b b-cadre b-petit" onClick={() => setReglage(!reglage)} aria-pressed={reglage}><SlidersHorizontal size={16} weight="bold" />Créneaux</button>
            <Bascule actif={cadence.actif} changer={(actif) => enregistrer({ ...cadence, actif })}>Pilote</Bascule>
          </div>
        </div>
        <div className="pads">
          <span className="pads-coin" />
          {JOURS.map((nom, k) => {
            const l = enLocal(jourDate(k + 1), p.fuseau);
            return <div key={nom} className="pads-jour" data-jour={l.j === aujourdhui.j && l.m === aujourdhui.m && l.a === aujourdhui.a ? 'oui' : 'non'}>{nom.slice(0, 3)}<b className="chiffres">{l.j}</b></div>;
          })}
          {cadence.heures.map((heure, r) => (
            <Rangee key={r} heure={heure} changer={(h) => { if (h && h !== heure) void enregistrer({ ...cadence, heures: cadence.heures.map((x, i) => (i === r ? h : x)) as Cadence['heures'] }); }}>
              {JOURS.map((nom, k) => {
                const id = `${k + 1}-${r}`;
                const c = cases.get(id);
                const b = enAttente.get(id);
                const allume = cadence.pads.includes(id);
                const Icone = c ? ICONES[c.statut] : null;
                const libelle = `${nom} ${heure}, ${c && !reglage ? `${NOMS_STATUT[c.statut].toLowerCase()} : ${titreDe(c.diapos)}` : b ? 'en attente de ton IA' : allume ? 'créneau allumé' : 'créneau éteint'}`;
                return (
                  <button key={id} className="pad" data-allume={allume ? 'oui' : 'non'} data-coup={pas === k + 1 && allume ? 'oui' : 'non'} aria-label={libelle} {...(c && !reglage ? {} : { 'aria-pressed': allume })} onClick={() => (reglage ? toucher(id) : c ? aller(`studio-${c.id}`) : b ? setBrief(b) : toucher(id))}>
                    {c && !reglage && <><Apercu c={c} />{Icone && <span className="pad-etat" data-e={c.statut}><Icone size={13} weight="bold" /></span>}</>}
                    {!c && b && !reglage && <Robot size={22} weight="bold" />}
                    {reglage && allume && <Check size={20} weight="bold" />}
                  </button>
                );
              })}
            </Rangee>
          ))}
        </div>
        <div className="boite-pied">
          {reglage ? <span>Touche un pad pour allumer ou éteindre un créneau. {cadence.pads.length} sur {PLAFOND[etat.offre]}.</span> : (['a_valider', 'programme', 'publie'] as const).map((s) => { const I = ICONES[s]; return <span key={s}><i className="pad-etat" data-e={s}><I size={11} weight="bold" /></i>{NOMS_STATUT[s]}</span>; })}
          <span style={{ marginLeft: 'auto' }}>{cadence.actif ? `Pilote en marche, ${pluriel(prochaines, 'créneau', 'créneaux')} à venir` : 'Pilote arrêté'}</span>
        </div>
      </section>

      {aFaire.length > 0 && <section className="bloc"><h2 className="sous-titre">À publier maintenant <span className="chiffres">{aFaire.length}</span></h2><div className="file">{aFaire.map((c) => <Attendu key={c.id} c={c} action={<a className="b b-fort b-petit" href={`#studio-${c.id}`}><DeviceMobile size={17} weight="bold" />Partager</a>} />)}</div></section>}
      {echecs.length > 0 && <section className="bloc"><h2 className="sous-titre">Pas partis <span className="chiffres">{echecs.length}</span></h2><div className="file">{echecs.map((c) => <Attendu key={c.id} c={c} note={publications.find((x) => x.contenuId === c.id && x.erreur)?.erreur} action={<button className="b b-encre b-petit" disabled={!!occupe} onClick={() => lancer(c.id, () => agir(`/contenus/${c.id}/publier`, {}))}>Réessayer</button>} />)}</div></section>}

      {briefs.length > 0 && <section className="bloc">
        <h2 className="sous-titre">Ton IA doit écrire <span className="chiffres">{briefs.length}</span></h2>
        <div className="vide"><p>Dans Claude, ChatGPT ou Cursor, dis simplement : « Remplis ma semaine Tambour. » Sans réponse six heures avant l’heure, le rédacteur intégré prend le relais.</p>
          <div className="actions">{briefs.slice(0, 6).map((b) => <button key={b.id} className="b b-cadre b-petit" onClick={() => setBrief(b)}>{quand(b.pourLe, p.fuseau, { weekday: 'short', hour: '2-digit', minute: '2-digit' })} · {FORMULES[b.formule].nom}</button>)}</div></div>
      </section>}

      {aValider.length > 0 && <section className="bloc">
        <div className="vue-tete"><h2 className="sous-titre">À valider <span className="chiffres">{aValider.length}</span></h2>
          {verts.length > 1 && <button className="b b-cadre b-petit" disabled={!!occupe} onClick={() => lancer('tout', async () => { for (const c of verts) await appel(`/projets/${p.id}/contenus/${c.id}/valider`, {}); await rafraichir(); }, `${pluriel(verts.length, 'contenu')} programmé${verts.length > 1 ? 's' : ''}.`)}>{occupe === 'tout' && <Attente taille={16} />}Tout programmer</button>}</div>
        <div className="file">{aValider.map((c) => (
          <Attendu key={c.id} c={c} action={<>
            {publiable(c) ? <button className="b b-encre b-petit" disabled={!!occupe} onClick={() => lancer(c.id, () => agir<Contenu>(`/contenus/${c.id}/valider`, {}), (r) => `Programmé ${quand(r.prevuLe!, p.fuseau)}.`)}>{occupe === c.id && <Attente taille={16} />}Programmer</button> : <a className="b b-encre b-petit" href={`#studio-${c.id}`}>Relire</a>}
            <a className="b b-doux b-petit b-icone" href={`#studio-${c.id}`} aria-label="Modifier"><PencilSimple size={17} weight="bold" /></a>
            <button className="b b-doux b-petit b-icone" aria-label="Écarter" disabled={!!occupe} onClick={() => lancer(`x${c.id}`, () => agir(`/contenus/${c.id}`, undefined, 'DELETE'), 'Contenu écarté.')}><X size={17} weight="bold" /></button>
          </>} />
        ))}</div>
      </section>}

      {brief && (() => { const f = faits.find((x) => x.id === brief.faitId); return f ? <Creer fait={f} formuleDepart={brief.formule} prevuLe={brief.pourLe} brief={brief.id} fermer={() => setBrief(null)} /> : null; })()}
    </div>
  );
}

function Rangee({ heure, changer, children }: { heure: string; changer: (h: string) => void; children: React.ReactNode }) {
  const [h, setH] = useState(heure);
  useEffect(() => setH(heure), [heure]);
  return <><div className="pads-heure"><input type="time" value={h} aria-label="Heure de cette rangée" onChange={(e) => setH(e.target.value)} onBlur={() => changer(h)} /></div>{children}</>;
}

export function Attendu({ c, action, note }: { c: Contenu; action: React.ReactNode; note?: string | undefined }) {
  const { etat } = useProjet();
  return (
    <article className="carte attendu">
      <a href={`#studio-${c.id}`} aria-label={`Ouvrir ${titreDe(c.diapos)}`}><Apercu c={c} /></a>
      <div>
        <h3>{titreDe(c.diapos)}</h3>
        <p className="meta"><span>{c.prevuLe ? quand(c.prevuLe, etat.projet.fuseau) : 'Sans date'}</span><span>{NOMS_FORMAT[c.format]}</span></p>
        {note ? <p className="meta" style={{ color: 'var(--erreur)' }}>{note}</p> : <span><EtatVerif v={c.verif} /></span>}
      </div>
      <div className="actions">{action}</div>
    </article>
  );
}
