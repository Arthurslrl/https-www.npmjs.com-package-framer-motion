import { chronologie, dessinerDiapo, dessinerInstant, DIMENSIONS, FREQUENCE, IMAGES_PAR_SECONDE, synthetiser, type Scenario } from '../moteur';
import { marquerMp4, marquerPng } from '../domaine/marquage';
import { titreDe } from '../domaine/diffusion';
import { imagesDe, policesPretes } from './moteur-ui';

export interface Fichier { nom: string; donnees: Blob }

/** Rendu dans le navigateur, avec l'encodeur de l'appareil : rien ne part sur un serveur. */
export async function exporterVideo(s: Scenario, base: string, nom: string, ia: boolean, avancer: (p: number) => void): Promise<Fichier> {
  if (typeof VideoEncoder === 'undefined') throw new Error('Ce navigateur ne sait pas encoder une vidéo. Essaie avec Chrome, Edge ou Safari à jour.');
  const m = await import('mediabunny');
  await policesPretes();
  const images = await imagesDe(s, base);
  const { l, h } = DIMENSIONS.video;
  const toile = document.createElement('canvas');
  toile.width = l;
  toile.height = h;
  const ctx = toile.getContext('2d', { alpha: false })!;
  const chrono = chronologie(s);
  const total = Math.round(chrono.duree * IMAGES_PAR_SECONDE);
  const codec = await m.getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width: l, height: h });
  if (!codec) throw new Error('Aucun encodeur vidéo disponible sur cet appareil.');
  const sortie = new m.Output({ format: new m.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new m.BufferTarget() });
  const image = new m.CanvasSource(toile, { codec, bitrate: 8_000_000, keyFrameInterval: 2 });
  sortie.addVideoTrack(image, { frameRate: IMAGES_PAR_SECONDE });
  const codecSon = s.son === 'muet' ? null : await m.getFirstEncodableAudioCodec(['aac', 'opus', 'mp3'], { numberOfChannels: 2, sampleRate: FREQUENCE });
  const son = codecSon ? new m.AudioBufferSource({ codec: codecSon, bitrate: 160_000 }) : null;
  if (son) sortie.addAudioTrack(son);
  sortie.setMetadataTags({ title: titreDe(s.diapos) });
  await sortie.start();
  if (son) {
    const bande = synthetiser(s.son, chrono);
    const t = new AudioBuffer({ length: bande.gauche.length, numberOfChannels: 2, sampleRate: FREQUENCE });
    t.copyToChannel(bande.gauche as Float32Array<ArrayBuffer>, 0);
    t.copyToChannel(bande.droite as Float32Array<ArrayBuffer>, 1);
    await son.add(t);
    son.close();
  }
  for (let i = 0; i < total; i++) {
    dessinerInstant(ctx, s, i / IMAGES_PAR_SECONDE, images, chrono);
    await image.add(i / IMAGES_PAR_SECONDE, 1 / IMAGES_PAR_SECONDE);
    if (i % 6 === 0) { avancer(i / total); await new Promise((ok) => setTimeout(ok)); }
  }
  image.close();
  await sortie.finalize();
  avancer(1);
  return { nom: `${nom}.mp4`, donnees: new Blob([marquerMp4(new Uint8Array(sortie.target.buffer!), ia, titreDe(s.diapos)) as Uint8Array<ArrayBuffer>], { type: 'video/mp4' }) };
}

export async function exporterDiapos(s: Scenario, base: string, nom: string, ia: boolean): Promise<Fichier[]> {
  await policesPretes();
  const images = await imagesDe(s, base);
  const { l, h } = DIMENSIONS[s.format];
  const toile = document.createElement('canvas');
  toile.width = l;
  toile.height = h;
  const ctx = toile.getContext('2d')!;
  const l2: Fichier[] = [];
  for (let i = 0; i < s.diapos.length; i++) {
    dessinerDiapo(ctx, s, i, images);
    const b = await new Promise<Blob>((ok, non) => toile.toBlob((x) => (x ? ok(x) : non(new Error('Image impossible à créer.'))), 'image/png'));
    l2.push({ nom: `${nom}-${i + 1}.png`, donnees: new Blob([marquerPng(new Uint8Array(await b.arrayBuffer()), ia, titreDe(s.diapos)) as Uint8Array<ArrayBuffer>], { type: 'image/png' }) });
  }
  return l2;
}

export async function enregistrer(f: Fichier): Promise<void> {
  const natif = window.claude ? await window.claude.use('downloads').catch(() => null) : null;
  if (natif) return void (await natif.save({ filename: f.nom, data: f.donnees }));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f.donnees);
  a.download = f.nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20_000);
}
