import { Capacitor } from '@capacitor/core';
import { EST_APERCU } from '../config';

export const EST_NATIF = Capacitor.isNativePlatform();

export type IssuePartage = 'partage' | 'telecharge' | 'annule' | 'indisponible';

export interface Fichier {
  nom: string;
  type: string;
  contenu: Blob;
}

const estAnnulation = (e: unknown): boolean => e instanceof Error && (e.name === 'AbortError' || /cancel/i.test(e.message));

async function enBase64(contenu: Blob): Promise<string> {
  const octets = new Uint8Array(await contenu.arrayBuffer());
  let binaire = '';
  for (let i = 0; i < octets.length; i += 0x8000) binaire += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  return btoa(binaire);
}

async function partagerNatif(f: Fichier): Promise<IssuePartage> {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
  const { uri } = await Filesystem.writeFile({ path: f.nom, data: await enBase64(f.contenu), directory: Directory.Cache });
  try {
    await Share.share({ files: [uri], dialogTitle: f.nom });
    return 'partage';
  } catch (e) {
    if (estAnnulation(e)) return 'annule';
    throw e;
  }
}

interface Enregistreur {
  save(f: { filename: string; data: Blob }): Promise<unknown>;
}

interface Hote {
  use?(nom: string): Promise<Enregistreur | null>;
}

/** Présent quand l'aperçu est ouvert sur claude.ai, absent quand le fichier est ouvert seul dans un navigateur. */
const hoteApercu = (): Hote | undefined => (window as { claude?: Hote }).claude;

/** Dans l'aperçu hébergé sur claude.ai, seule la page hôte peut enregistrer un fichier, avec l'accord du lecteur. */
async function enregistrerParLHote(hote: Hote, f: Fichier): Promise<IssuePartage> {
  const delaiDepasse = new Promise<null>((ok) => setTimeout(() => ok(null), 5000));
  const enregistreur = await Promise.race([hote.use?.('downloads') ?? null, delaiDepasse]);
  if (!enregistreur) return 'indisponible';
  try {
    await enregistreur.save({ filename: f.nom, data: f.contenu });
    return 'telecharge';
  } catch (e) {
    return (e as { code?: string } | null)?.code === 'declined' ? 'annule' : 'indisponible';
  }
}

/** Ouvre le menu de partage du téléphone, ou télécharge le fichier sur ordinateur. */
export async function partagerFichier(f: Fichier): Promise<IssuePartage> {
  const hote = EST_APERCU && hoteApercu();
  if (hote) return enregistrerParLHote(hote, f);
  if (EST_NATIF) return partagerNatif(f);

  const fichier = new File([f.contenu], f.nom, { type: f.type });
  const tactile = matchMedia('(pointer: coarse)').matches;
  if (tactile && navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier] });
      return 'partage';
    } catch (e) {
      if (estAnnulation(e)) return 'annule';
    }
  }
  const url = URL.createObjectURL(f.contenu);
  const lien = Object.assign(document.createElement('a'), { href: url, download: f.nom });
  document.body.append(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'telecharge';
}

export async function copier(texte: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    return false;
  }
}
