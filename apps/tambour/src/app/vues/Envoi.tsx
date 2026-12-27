import { CheckCircle, DownloadSimple, ShareNetwork } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import type { Scenario } from '../../moteur';
import { appel, requete } from '../client';
import { enregistrer, type Fichier } from '../exporter';
import { Lecteur } from '../moteur-ui';
import { Attente, Copier, Marque, Segments, useAction } from '../ui';

interface Infos { titre: string; scenario: Scenario; publie: boolean; legendes: { reseau: string; nom: string; texte: string }[]; lien: string; bio: string }

/** Ouverte sur le téléphone à l'heure du créneau, sans compte à taper. */
export function Envoi({ jeton }: { jeton: string }) {
  const { occupe, lancer } = useAction();
  const [infos, setInfos] = useState<Infos | null>(null);
  const [erreur, setErreur] = useState('');
  const [reseau, setReseau] = useState('');
  const [fichiers, setFichiers] = useState<Fichier[] | null>(null);
  useEffect(() => { appel<Infos>(`/envoi/${jeton}`).then((r) => { setInfos(r); setReseau(r.legendes[0]!.reseau); }).catch((e: Error) => setErreur(e.message)); }, [jeton]);
  /** Préparés d'avance : le partage natif exige d'être appelé dans le geste. */
  useEffect(() => {
    if (!infos) return;
    const n = infos.scenario.format === 'video' ? 1 : infos.scenario.diapos.length;
    Promise.all(Array.from({ length: n }, async (_, i) => {
      const r = await requete(`/api/envoi/${jeton}/fichier/${i}`);
      if (!r.ok) throw new Error('Le fichier n’a pas pu être préparé. Recharge la page.');
      return { nom: infos.scenario.format === 'video' ? 'tambour.mp4' : `tambour-${i + 1}.png`, donnees: await r.blob() };
    })).then(setFichiers).catch((e: Error) => setErreur(e.message));
  }, [infos]);
  if (!infos) return <div className="entree"><header><Marque href="/" /></header><main><div className="panneau"><h1>{erreur ? 'Lien introuvable' : 'On prépare'}</h1><p>{erreur || <Attente />}</p></div></main></div>;
  const texte = infos.legendes.find((l) => l.reseau === reseau)?.texte ?? '';
  const partageables = fichiers?.map((f) => new File([f.donnees], f.nom, { type: f.donnees.type }));
  const natif = !!partageables && !!navigator.canShare?.({ files: partageables });
  return (
    <div className="entree">
      <header><Marque href="/" /></header>
      <main>
        <div className="envoi">
          <Lecteur scenario={infos.scenario} base={`/api/envoi/${jeton}/media`} titre={infos.titre} auto />
          <div className="panneau" style={{ gap: 14 }}>
            {infos.publie && <span className="puce puce-vert"><CheckCircle size={15} weight="fill" />Déjà publié</span>}
            <button className="b b-fort b-grand" disabled={!fichiers} onClick={() => (natif ? void navigator.share({ files: partageables! }).catch(() => {}) : void lancer('f', async () => { for (const f of fichiers!) await enregistrer(f); }, 'Fichier enregistré.'))}>{!fichiers ? <Attente /> : natif ? <ShareNetwork size={20} weight="bold" /> : <DownloadSimple size={20} weight="bold" />}{!fichiers ? (erreur ? 'Fichier indisponible' : 'Fabrication du fichier') : natif ? 'Partager' : 'Enregistrer'}</button>
            {erreur && <p style={{ color: 'var(--erreur)' }}>{erreur}</p>}
            <Segments nom="Réseau" valeur={reseau} changer={setReseau} choix={infos.legendes.map((l) => ({ id: l.reseau, nom: l.nom }))} />
            <textarea className="saisie" readOnly rows={5} aria-label="Légende" value={texte} />
            <Copier texte={texte} nom="Copier la légende" />
            {!infos.publie && <button className="b b-encre" disabled={!!occupe} onClick={() => lancer('ok', async () => { await appel(`/envoi/${jeton}/publie`, {}); setInfos({ ...infos, publie: true }); }, 'Noté. Les visites comptent dès maintenant.')}><CheckCircle size={19} weight="fill" />C’est publié</button>}
          </div>
        </div>
      </main>
    </div>
  );
}
