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

/** Ouvre le menu de partage du téléphone, ou télécharge le fichier sur ordinateur. */
export async function partagerFichier(f: Fichier): Promise<IssuePartage> {
  if (EST_APERCU) return 'indisponible';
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
