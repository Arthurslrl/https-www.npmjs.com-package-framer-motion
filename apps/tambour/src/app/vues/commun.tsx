import { ArrowsClockwise, Lightning, Robot, Sparkle } from '@phosphor-icons/react';
import { useState } from 'react';
import type { Etat } from '../../api/service';
import { FORMULES, formulesPour, scenarioDe, titreDe, type Contenu, type Fait, type Format, type FormuleId } from '../../domaine';
import { aller, appel, useProjet } from '../client';
import { raisonIa, useClaude } from '../ia';
import { Vignette } from '../moteur-ui';
import { annoncer, Attente, Champ, Copier, Fenetre, NOMS_FORMAT, Segments, useAction } from '../ui';

export const mediasDe = (e: Etat) => `/api/projets/${e.projet.id}/medias`;
export const scenario = (e: Etat, c: Pick<Contenu, 'format' | 'style' | 'son' | 'langue' | 'diapos'>) => scenarioDe(c, e.projet, e.offre);
export const Apercu = ({ c, i = 0, className }: { c: Contenu; i?: number; className?: string }) => {
  const { etat } = useProjet();
  return <Vignette scenario={scenario(etat, c)} i={i} base={mediasDe(etat)} {...(className ? { className } : {})} />;
};

/** Du fait au contenu : choisir la formule, puis qui écrit. */
export function Creer({ fait, formuleDepart, prevuLe, brief, fermer }: { fait: Fait; formuleDepart?: FormuleId; prevuLe?: string; brief?: string; fermer: () => void }) {
  const { etat, agir } = useProjet();
  const { occupe, lancer } = useAction();
  const claude = useClaude();
  const toutes = formulesPour(fait, etat.faits, etat.projet, false);
  const integrees = formulesPour(fait, etat.faits, etat.projet);
  const [formule, setFormule] = useState<FormuleId>(formuleDepart && toutes.includes(formuleDepart) ? formuleDepart : integrees[0] ?? toutes[0] ?? 'attendu');
  const [format, setFormat] = useState<Format>('video');
  const [collage, setCollage] = useState<string | null>(null);
  const possible = integrees.includes(formule);
  const demander = () => appel<{ consigne: string }>(`/projets/${etat.projet.id}/consigne`, { faits: [fait.id], formule, format });
  const ouvrir = (c?: Contenu) => { if (c) { fermer(); aller(`studio-${c.id}`); } };
  const suite = { ...(prevuLe ? { prevuLe } : {}), ...(brief ? { brief } : {}) };

  return (
    <Fenetre titre="Créer un contenu" fermer={fermer} large pied={collage === null ? <>
      <Copier className="b-cadre" nom="Copier la consigne" texte={async () => (await demander()).consigne} annonce="Colle-la dans ton IA, puis rapporte sa réponse ici." />
      <button className="b b-cadre" onClick={() => setCollage('')}>Coller une réponse</button>
      {claude && <button className="b b-encre" disabled={!!occupe} onClick={async () => ouvrir(await lancer('ia', async () => {
        const { consigne } = await demander();
        const brouillon = await claude(consigne).catch((e) => { throw raisonIa(e); });
        return agir<Contenu>('/contenus/importer', { brouillon, ...suite });
      }))}>{occupe === 'ia' ? <Attente /> : <Sparkle size={18} weight="fill" />}Écrire avec Claude</button>}
      <button className="b b-fort" disabled={!possible || !!occupe} onClick={async () => ouvrir(await lancer('ecrire', () => agir<Contenu>('/contenus', { faitId: fait.id, formule, format, ...(prevuLe ? { prevuLe } : {}) })))}>{occupe === 'ecrire' ? <Attente /> : <Lightning size={18} weight="fill" />}Écrire maintenant</button>
    </> : <>
      <button className="b b-doux" onClick={() => setCollage(null)}>Retour</button>
      <button className="b b-fort" disabled={!collage.trim() || !!occupe} onClick={async () => ouvrir(await lancer('coller', () => agir<Contenu>('/contenus/importer', { texte: collage, ...suite })))}>{occupe === 'coller' && <Attente />}Vérifier et ouvrir</button>
    </>}>
      <p><b>{fait.texte}</b>{fait.detail && <span className="gris"><br />{fait.detail}</span>}</p>
      {collage !== null ? (
        <Champ libelle="Réponse de ton IA" aide="Colle tout, même le texte autour. Le garde-fou vérifie avant d’enregistrer.">{(p) => <textarea {...p} className="saisie code" rows={10} value={collage} onChange={(e) => setCollage(e.target.value)} />}</Champ>
      ) : <>
        <Segments nom="Format" valeur={format} changer={setFormat} choix={(['video', 'diapos', 'carrousel'] as const).map((id) => ({ id, nom: NOMS_FORMAT[id] }))} />
        <div className="sons" role="group" aria-label="Formule">
          {toutes.map((id) => <button key={id} aria-pressed={id === formule} onClick={() => setFormule(id)}><b>{FORMULES[id].nom}{!FORMULES[id].integre && <Robot size={16} weight="bold" style={{ display: 'inline', marginLeft: 6, verticalAlign: -2 }} aria-label="avec ton IA" />}</b><span>{FORMULES[id].resume}</span></button>)}
        </div>
        {!toutes.length && <p className="gris">Complète d’abord ce fait : il manque la réponse ou le détail.</p>}
        {!possible && toutes.length > 0 && <p className="gris">Cette formule demande une IA. {claude ? 'Laisse Claude l’écrire, ou copie' : 'Copie'} la consigne, puis colle sa réponse.</p>}
      </>}
    </Fenetre>
  );
}

/** Écarte, avec huit secondes pour changer d'avis. La date revient aussi. */
export async function ecarter(c: Contenu, agir: ReturnType<typeof useProjet>['agir']) {
  await agir(`/contenus/${c.id}`, undefined, 'DELETE');
  annoncer('Contenu écarté.', 'ok', { nom: 'Annuler', faire: () => void (async () => {
    await agir(`/contenus/${c.id}/retirer`, {});
    if (c.prevuLe) await agir(`/contenus/${c.id}`, { prevuLe: c.prevuLe }, 'PATCH');
    if (c.statut === 'programme') await agir(`/contenus/${c.id}/valider`, {});
  })().catch((e: Error) => annoncer(e.message, 'erreur')) });
}

export async function variante(etat: Etat, c: Contenu, agir: ReturnType<typeof useProjet>['agir']) {
  const v = await agir<Contenu>(`/contenus/${c.id}/variante`, {});
  aller(`studio-${v.id}`);
  annoncer('Nouvelle version, autre style.');
  return v;
}
export const Titre = ({ c }: { c: Contenu }) => <>{titreDe(c.diapos)}</>;
export const IconeVariante = ArrowsClockwise;
