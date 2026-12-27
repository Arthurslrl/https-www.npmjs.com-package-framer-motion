import { ArrowSquareOut, Lightning, Plus, Trash } from '@phosphor-icons/react';
import { useState } from 'react';
import { ecart, FORMULES, formulesPour, RESEAUX, sortDuLot, type Fait, type FormuleId } from '../../domaine';
import { useProjet } from '../client';
import { annoncer, Attente, Champ, Copier, Fenetre, nombre, pluriel, useAction } from '../ui';
import { Creer } from './commun';

const lireNombre = (t: string) => {
  const m = /([\d\s.,]+)\s*(k|m)?/i.exec(t.trim());
  if (!m || !/\d/.test(m[1]!)) return undefined;
  const v = m[2] ? Number(m[1]!.replace(/\s/g, '').replace(',', '.')) * (m[2].toLowerCase() === 'k' ? 1e3 : 1e6) : Number(m[1]!.replace(/[\s.,]/g, ''));
  return Number.isFinite(v) ? Math.round(v) : undefined;
};

export function Veille() {
  const { etat, agir } = useProjet();
  const { occupe, lancer } = useAction();
  const [ouvert, setOuvert] = useState(false);
  const [f, setF] = useState({ lien: '', accroche: '', vues: '', habitude: '' });
  const [choix, setChoix] = useState<FormuleId | null>(null);
  const [fait, setFait] = useState<Fait | null>(null);
  const liste = [...etat.inspirations].sort((a, b) => (ecart(b) ?? 0) - (ecart(a) ?? 0));
  const compatibles = choix ? etat.faits.filter((x) => !x.archive && formulesPour(x, etat.faits, etat.projet, false).includes(choix)) : [];
  const reprendre = (id: FormuleId) => { if (etat.faits.some((x) => !x.archive && formulesPour(x, etat.faits, etat.projet, false).includes(id))) setChoix(id); else annoncer('Aucun de tes faits ne va avec cette formule. Ajoute-en un.', 'erreur'); };
  const demande = `Avec Tambour, cherche des vidéos courtes récentes dans la niche « ${etat.projet.pour || etat.projet.nom} » (mots clés : ${etat.projet.motsCles.join(', ') || etat.projet.nom}). Garde celles qui font au moins 3 fois les vues habituelles de leur compte. Donne le lien, l’accroche mot pour mot, les vues et les vues habituelles, puis enregistre-les dans Tambour.`;

  return (
    <div className="vue">
      <div className="vue-tete"><h1>Veille</h1><div className="actions"><Copier className="b-cadre" texte={demande} nom="Demander à mon IA" annonce="Colle cette demande dans ton IA branchée à Tambour." /><button className="b b-fort" onClick={() => setOuvert(true)}><Plus size={18} weight="bold" />Ajouter une vidéo</button></div></div>
      {!liste.length ? <div className="vide"><h3>Repère ce qui sort du lot</h3><p>Colle le lien d’une vidéo de ta niche. Tambour reconnaît sa formule, puis l’applique à tes propres faits. Les mots des autres restent chez eux.</p><button className="b b-encre" onClick={() => setOuvert(true)}>Ajouter une vidéo</button></div> : <>
        <section className="bloc">
          <h2 className="sous-titre">Les formules qui prennent</h2>
          <div className="lignes">{etat.tendances.map((t) => (
            <article key={t.formule} className="fait">
              <span className="puce puce-ciel chiffres">{t.meilleur ? `× ${t.meilleur.toFixed(1).replace('.', ',')}` : 'À suivre'}</span>
              <div><h3>{FORMULES[t.formule].nom}</h3><p>{FORMULES[t.formule].resume}</p></div>
              <div className="actions"><button className="b b-encre b-petit" onClick={() => reprendre(t.formule)}><Lightning size={16} weight="fill" />Appliquer</button></div>
            </article>
          ))}</div>
        </section>
        <section className="bloc">
          <h2 className="sous-titre">Vidéos suivies <span className="chiffres">{liste.length}</span></h2>
          <div style={{ overflowX: 'auto' }}><table className="table">
            <thead><tr><th>Accroche</th><th className="large">Formule</th><th className="n large">Vues</th><th className="n">Écart</th><th><span className="vh">Actions</span></th></tr></thead>
            <tbody>{liste.map((i) => {
              const e = ecart(i);
              return (
                <tr key={i.id}>
                  <td style={{ minWidth: 190 }}><b>{i.accroche}</b><br /><small className="gris">{RESEAUX[i.reseau].nom}{i.auteur ? ` · ${i.auteur}` : ''}</small></td>
                  <td className="large">{FORMULES[i.formule].nom}</td>
                  <td className="n large">{i.vues ? nombre(i.vues) : ''}</td>
                  <td className="n">{e ? <span className={`puce ${sortDuLot(i) ? 'puce-vert' : ''}`}>× {e.toFixed(1).replace('.', ',')}</span> : <span className="gris">Inconnu</span>}</td>
                  <td><span className="actions" style={{ flexWrap: 'nowrap', justifyContent: 'flex-end', gap: 4 }}>{!etat.projet.exemple && <a className="b b-doux b-petit b-icone large" href={i.lien} target="_blank" rel="noreferrer" aria-label="Voir la vidéo"><ArrowSquareOut size={17} weight="bold" /></a>}<button className="b b-doux b-petit b-icone" aria-label={`Ne plus suivre ${i.accroche}`} disabled={!!occupe} onClick={() => lancer(i.id, () => agir(`/inspirations/${i.id}`, undefined, 'DELETE'))}><Trash size={17} weight="bold" /></button></span></td>
                </tr>
              );
            })}</tbody>
          </table></div>
          <p className="gris" style={{ maxWidth: '68ch' }}>L’écart compare les vues d’une vidéo à l’habitude de son compte. À partir de × 3, c’est la formule qui porte, pas la taille du compte.</p>
        </section>
      </>}

      {ouvert && <Fenetre titre="Suivre une vidéo" fermer={() => setOuvert(false)} pied={<button className="b b-fort" disabled={!f.lien.trim() || !f.accroche.trim() || !!occupe} onClick={async () => {
        const vues = lireNombre(f.vues), habitude = lireNombre(f.habitude);
        const r = await lancer('ajout', () => agir<{ formule: FormuleId }>('/inspirations', { lien: f.lien, accroche: f.accroche, ...(vues !== undefined ? { vues } : {}), ...(habitude !== undefined ? { habitude } : {}) }), (x) => `Formule reconnue : ${FORMULES[x.formule].nom}.`);
        if (r) { setOuvert(false); setF({ lien: '', accroche: '', vues: '', habitude: '' }); }
      }}>{occupe === 'ajout' && <Attente />}Suivre</button>}>
        <Champ libelle="Lien de la vidéo">{(p) => <input {...p} className="saisie" type="url" inputMode="url" value={f.lien} onChange={(e) => setF({ ...f, lien: e.target.value })} placeholder="https://www.tiktok.com/@compte/video/…" />}</Champ>
        <Champ libelle="Son accroche" aide="Les premiers mots à l’écran, tels quels.">{(p) => <input {...p} className="saisie" value={f.accroche} onChange={(e) => setF({ ...f, accroche: e.target.value })} />}</Champ>
        <div className="deux">
          <Champ libelle="Vues">{(p) => <input {...p} className="saisie" value={f.vues} onChange={(e) => setF({ ...f, vues: e.target.value })} placeholder="412 k" />}</Champ>
          <Champ libelle="Vues habituelles du compte">{(p) => <input {...p} className="saisie" value={f.habitude} onChange={(e) => setF({ ...f, habitude: e.target.value })} placeholder="31 k" />}</Champ>
        </div>
      </Fenetre>}
      {choix && !fait && <Fenetre titre={FORMULES[choix].nom} fermer={() => setChoix(null)}>
        <p>À quel fait veux-tu l’appliquer ? {pluriel(compatibles.length, 'possible')}.</p>
        <div className="sons" style={{ gridTemplateColumns: '1fr' }}>{compatibles.slice(0, 12).map((x) => <button key={x.id} onClick={() => setFait(x)}><b>{x.texte}</b>{x.detail && <span>{x.detail}</span>}</button>)}</div>
      </Fenetre>}
      {choix && fait && <Creer fait={fait} formuleDepart={choix} fermer={() => { setFait(null); setChoix(null); }} />}
    </div>
  );
}
