import { AppStoreLogo, Archive, ArrowCounterClockwise, GithubLogo, Lightning, PencilSimple, Star, Trash } from '@phosphor-icons/react';
import { useState } from 'react';
import type { Fait, TypeFait } from '../../domaine';
import { useProjet } from '../client';
import { Attente, Champ, Fenetre, pluriel, quand, Segments, useAction } from '../ui';
import { Creer } from './commun';

export const NOMS_TYPE: Record<TypeFait, string> = { livraison: 'Nouveauté', avis: 'Avis', chiffre: 'Chiffre', question: 'Question', coulisse: 'Coulisses' };
const EXEMPLE = 'Export des factures en PDF\n« J’ai gagné mes dimanches » Julie, 5/5\n340 devis envoyés en décembre\nEst-ce que ça marche hors ligne ?';

export function Faits() {
  const { etat, moi, agir } = useProjet();
  const { occupe, lancer } = useAction();
  const [texte, setTexte] = useState('');
  const [filtre, setFiltre] = useState<TypeFait | 'tous' | 'archives'>('tous');
  const [creer, setCreer] = useState<Fait | null>(null);
  const [modif, setModif] = useState<Fait | null>(null);
  const [imports, setImports] = useState<'github' | 'appstore' | null>(null);
  const [lien, setLien] = useState('');
  const vifs = etat.faits.filter((f) => !f.archive);
  const liste = filtre === 'archives' ? etat.faits.filter((f) => f.archive) : vifs.filter((f) => filtre === 'tous' || f.type === filtre);
  const usage = (f: Fait) => etat.contenus.filter((c) => c.faits.includes(f.id)).length;
  const types = (Object.keys(NOMS_TYPE) as TypeFait[]).filter((t) => vifs.some((f) => f.type === t));

  const ajouter = async () => {
    const r = await lancer('ajouter', () => agir<{ crees: Fait[]; deja: number }>('/faits', { texte }), (x) => (x.crees.length ? `${pluriel(x.crees.length, 'fait')} ajouté${x.crees.length > 1 ? 's' : ''}.` : 'Tu avais déjà ces faits.'));
    if (r?.crees.length) { setTexte(''); if (r.crees.length === 1 && r.crees[0]!.type !== 'question') setCreer(r.crees[0]!); }
  };
  return (
    <div className="vue">
      <div className="vue-tete"><h1>Tes faits</h1></div>
      <form className="composeur" onSubmit={(e) => { e.preventDefault(); void ajouter(); }}>
        <label htmlFor="quoi"><h2>Quoi de neuf ?</h2></label>
        <textarea id="quoi" className="saisie" value={texte} placeholder={EXEMPLE} rows={4} onChange={(e) => setTexte(e.target.value)} onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') void ajouter(); }} aria-describedby="quoi-aide" />
        <div className="vue-tete">
          <small id="quoi-aide">Une ligne par fait. Nouveauté, avis, chiffre ou question : Tambour trie.</small>
          <div className="actions">
            {moi.serveur && <><button type="button" className="b b-cadre" onClick={() => { setImports('github'); setLien(etat.projet.depot ?? ''); }}><GithubLogo size={19} weight="fill" />GitHub</button>
            <button type="button" className="b b-cadre" onClick={() => { setImports('appstore'); setLien(''); }}><AppStoreLogo size={19} weight="fill" />App Store</button></>}
            <button className="b b-encre" disabled={!texte.trim() || !!occupe}>{occupe === 'ajouter' && <Attente />}Ajouter</button>
          </div>
        </div>
      </form>

      {etat.faits.length > 0 && <Segments nom="Filtrer" valeur={filtre} changer={setFiltre} choix={[{ id: 'tous' as const, nom: 'Tous', n: vifs.length }, ...types.map((id) => ({ id, nom: NOMS_TYPE[id], n: vifs.filter((f) => f.type === id).length })), ...(etat.faits.some((f) => f.archive) ? [{ id: 'archives' as const, nom: 'Archivés' }] : [])]} />}
      <div className="lignes">
        {liste.map((f) => (
          <article key={f.id} className="fait">
            <span className={`puce ${f.type === 'livraison' ? 'puce-ciel' : ''}`}>{NOMS_TYPE[f.type]}</span>
            <div>
              <h3>{f.type === 'avis' ? `« ${f.texte} »` : f.texte}</h3>
              {f.detail && <p>{f.detail}</p>}
              <p className="meta" style={{ marginTop: 4 }}>
                {f.source.auteur && <span>{f.source.auteur}</span>}
                {f.source.note && <span style={{ display: 'inline-flex', gap: 3, alignItems: 'center' }}><Star size={14} weight="fill" />{f.source.note}/5</span>}
                <span>{f.source.genre === 'github' ? `GitHub ${f.source.ref ?? ''}` : f.source.genre === 'appstore' ? 'App Store' : f.source.genre === 'ia' ? 'Ajouté par ton IA' : 'Ajouté par toi'}</span>
                <span>{quand(f.date, etat.projet.fuseau, { day: 'numeric', month: 'short' })}</span>
                <span>{usage(f) ? pluriel(usage(f), 'contenu') : 'Jamais raconté'}</span>
              </p>
            </div>
            <div className="actions">
              {f.archive ? <button className="b b-doux b-petit" onClick={() => lancer(f.id, () => agir(`/faits/${f.id}`, { archive: false }, 'PATCH'))}><ArrowCounterClockwise size={17} weight="bold" />Reprendre</button> : <>
                {f.type === 'question' && !f.detail ? <button className="b b-encre b-petit" onClick={() => setModif(f)}>Répondre</button> : <button className="b b-encre b-petit" onClick={() => setCreer(f)}><Lightning size={16} weight="fill" />Créer</button>}
                <button className="b b-doux b-petit b-icone" aria-label={`Modifier ${f.texte}`} onClick={() => setModif(f)}><PencilSimple size={17} weight="bold" /></button>
                <button className="b b-doux b-petit b-icone" aria-label={`Archiver ${f.texte}`} onClick={() => lancer(f.id, () => agir(`/faits/${f.id}`, { archive: true }, 'PATCH'), 'Fait archivé.')}><Archive size={17} weight="bold" /></button>
              </>}
            </div>
          </article>
        ))}
        {!liste.length && etat.faits.length > 0 && <p className="gris" style={{ padding: '20px 0' }}>Rien dans cette catégorie.</p>}
      </div>

      {creer && <Creer fait={creer} fermer={() => setCreer(null)} />}
      {modif && <Modifier fait={modif} fermer={() => setModif(null)} />}
      {imports && <Fenetre titre={imports === 'github' ? 'Importer depuis GitHub' : 'Importer depuis l’App Store'} fermer={() => setImports(null)} pied={<button className="b b-fort" disabled={!lien.trim() || !!occupe} onClick={async () => { const r = await lancer('import', () => agir<{ crees: number }>(`/import/${imports}`, imports === 'github' ? { depot: lien } : { lien }), (x) => (x.crees ? `${pluriel(x.crees, 'fait')} importé${x.crees > 1 ? 's' : ''}.` : 'Rien de nouveau depuis la dernière fois.')); if (r) setImports(null); }}>{occupe === 'import' && <Attente />}Importer</button>}>
        <Champ libelle={imports === 'github' ? 'Dépôt public' : 'Adresse de ta fiche'} aide={imports === 'github' ? 'Versions et commits. La maintenance interne est ignorée. Dépôt privé : utilise le webhook, dans Réglages.' : 'Notes de version et avis à partir de 4 étoiles, repris mot pour mot.'}>{(x) => <input {...x} className="saisie" value={lien} onChange={(e) => setLien(e.target.value)} placeholder={imports === 'github' ? 'compte/projet' : 'https://apps.apple.com/fr/app/id123456789'} autoCapitalize="off" autoCorrect="off" spellCheck={false} />}</Champ>
      </Fenetre>}
    </div>
  );
}

function Modifier({ fait, fermer }: { fait: Fait; fermer: () => void }) {
  const { agir } = useProjet();
  const { occupe, lancer } = useAction();
  const [f, setF] = useState({ type: fait.type, texte: fait.texte, detail: fait.detail ?? '', force: fait.force });
  const cite = fait.type === 'avis' && fait.source.genre === 'appstore';
  return (
    <Fenetre titre="Modifier le fait" fermer={fermer} pied={<>
      <button className="b b-nu b-rouge" style={{ marginRight: 'auto' }} disabled={!!occupe} onClick={async () => { if (await lancer('suppr', () => agir(`/faits/${fait.id}`, undefined, 'DELETE'), 'Fait supprimé.')) fermer(); }}><Trash size={18} weight="bold" />Supprimer</button>
      <button className="b b-fort" disabled={f.texte.trim().length < 3 || !!occupe} onClick={async () => { if (await lancer('ok', () => agir(`/faits/${fait.id}`, f, 'PATCH'), 'Fait enregistré.')) fermer(); }}>Enregistrer</button>
    </>}>
      <Champ libelle="Nature">{(x) => <select {...x} className="saisie" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as TypeFait })}>{Object.entries(NOMS_TYPE).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>}</Champ>
      <Champ libelle="Le fait" {...(cite ? { aide: 'Avis importé : il se cite mot pour mot.' } : {})}>{(x) => <textarea {...x} className="saisie" readOnly={cite} rows={3} value={f.texte} onChange={(e) => setF({ ...f, texte: e.target.value })} />}</Champ>
      <Champ libelle={f.type === 'question' ? 'Ta réponse' : 'Ce que ça change'} aide={f.type === 'question' ? 'Deux ou trois phrases courtes : elles deviennent des messages.' : 'Une phrase, côté client.'}>{(x) => <textarea {...x} className="saisie" rows={3} value={f.detail} onChange={(e) => setF({ ...f, detail: e.target.value })} />}</Champ>
      <div className="champ"><span className="etiquette">Importance</span><Segments nom="Importance" valeur={String(f.force)} changer={(v) => setF({ ...f, force: Number(v) as 1 | 2 | 3 })} choix={[{ id: '1', nom: 'Détail' }, { id: '2', nom: 'Utile' }, { id: '3', nom: 'Marquant' }]} /></div>
    </Fenetre>
  );
}
