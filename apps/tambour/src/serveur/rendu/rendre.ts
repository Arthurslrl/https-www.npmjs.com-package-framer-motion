import { createCanvas, GlobalFonts, loadImage, type Image } from '@napi-rs/canvas';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chronologie, dessinerDiapo, dessinerInstant, DIMENSIONS, IMAGES_PAR_SECONDE, synthetiser, versWav, type Images, type Scenario, type Toile } from '../../moteur';
import { marquerMp4, marquerPng } from '../../domaine/marquage';
import { titreDe } from '../../domaine/diffusion';

export interface Commande {
  scenario: Scenario;
  /** Images de l'utilisateur : identifiant et octets. */
  images: [string, Uint8Array][];
  ecritParIa: boolean;
}
export interface Fichier {
  nom: string;
  type: 'video/mp4' | 'image/png' | 'image/jpeg';
  octets: Uint8Array;
}

const FAMILLES = { 'tb-affiche': 'TbAffiche', 'tb-blocs': 'TbBlocs', 'tb-direct': 'TbDirect', 'tb-texte': 'TbTexte', 'tb-console': 'TbConsole', 'tb-revue': 'TbRevue' };
let pret = false;
function polices() {
  if (pret) return;
  const dossier = ['./polices/', '../polices/', '../../polices/'].map((d) => new URL(d, import.meta.url)).find((u) => existsSync(new URL('tb-direct.woff2', u)));
  if (!dossier) throw new Error('Polices introuvables');
  for (const [fichier, famille] of Object.entries(FAMILLES)) GlobalFonts.registerFromPath(new URL(`${fichier}.woff2`, dossier).pathname, famille);
  pret = true;
}

async function charger(images: Commande['images']): Promise<Images> {
  const table = new Map<string, Image>();
  for (const [id, octets] of images) {
    try {
      table.set(id, await loadImage(Buffer.from(octets)));
    } catch {
      /* Image illisible : le moteur dessine sans elle. */
    }
  }
  return table;
}

export async function rendreVideo({ scenario, images, ecritParIa }: Commande): Promise<Fichier> {
  polices();
  const table = await charger(images);
  const { l, h } = DIMENSIONS.video;
  const chrono = chronologie(scenario);
  const total = Math.round(chrono.duree * IMAGES_PAR_SECONDE);
  const dossier = await mkdtemp(join(tmpdir(), 'tambour-'));
  try {
    const son = join(dossier, 'son.wav');
    const sortie = join(dossier, 'video.mp4');
    if (scenario.son !== 'muet') await writeFile(son, versWav(synthetiser(scenario.son, chrono)));
    const args = [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${l}x${h}`, '-r', String(IMAGES_PAR_SECONDE), '-i', 'pipe:0',
      ...(scenario.son === 'muet' ? [] : ['-i', son, '-c:a', 'aac', '-b:a', '160k']),
      '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'animation', '-crf', '19', '-maxrate', '12M', '-bufsize', '20M', '-g', '60',
      '-shortest', '-movflags', '+faststart', '-metadata', `title=${titreDe(scenario.diapos)}`, sortie,
    ];
    const ffmpeg = spawn(process.env.FFMPEG ?? 'ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] });
    let journal = '';
    ffmpeg.stderr.on('data', (d) => (journal += d));
    const fini = new Promise<void>((ok, non) => {
      ffmpeg.on('error', (e) => non(new Error(`ffmpeg introuvable : ${e.message}`)));
      ffmpeg.on('close', (code) => (code === 0 ? ok() : non(new Error(`ffmpeg : ${journal.trim().slice(-400) || code}`))));
    });
    fini.catch(() => {});
    ffmpeg.stdin.on('error', () => {});
    const toile = createCanvas(l, h);
    const ctx = toile.getContext('2d') as unknown as Toile;
    for (let i = 0; i < total; i++) {
      dessinerInstant(ctx, scenario, i / IMAGES_PAR_SECONDE, table, chrono);
      if (!ffmpeg.stdin.write(Buffer.from(toile.data()))) await Promise.race([new Promise((ok) => ffmpeg.stdin.once('drain', ok)), fini]);
    }
    ffmpeg.stdin.end();
    await fini;
    return { nom: 'video.mp4', type: 'video/mp4', octets: marquerMp4(new Uint8Array(await readFile(sortie)), ecritParIa, titreDe(scenario.diapos)) };
  } finally {
    await rm(dossier, { recursive: true, force: true });
  }
}

export async function rendreDiapos({ scenario, images, ecritParIa }: Commande): Promise<Fichier[]> {
  polices();
  const table = await charger(images);
  const { l, h } = DIMENSIONS[scenario.format];
  const toile = createCanvas(l, h);
  const ctx = toile.getContext('2d') as unknown as Toile;
  return scenario.diapos.map((_, i) => {
    dessinerDiapo(ctx, scenario, i, table);
    return { nom: `diapo-${i + 1}.png`, type: 'image/png', octets: marquerPng(new Uint8Array(toile.encodeSync('png')), ecritParIa, titreDe(scenario.diapos)) };
  });
}

/** Vignette JPEG d'une diapo, pour les aperçus envoyés à une IA ou par e-mail. */
export async function rendreVignette({ scenario, images }: Commande, i: number, largeur = 540): Promise<Fichier> {
  polices();
  const table = await charger(images);
  const { l, h } = DIMENSIONS[scenario.format];
  const grande = createCanvas(l, h);
  dessinerDiapo(grande.getContext('2d') as unknown as Toile, scenario, i, table);
  const petite = createCanvas(largeur, Math.round((largeur * h) / l));
  petite.getContext('2d').drawImage(grande, 0, 0, petite.width, petite.height);
  return { nom: 'apercu.jpg', type: 'image/jpeg', octets: new Uint8Array(petite.encodeSync('jpeg', 82)) };
}

export const rendre = async (c: Commande): Promise<Fichier[]> => (c.scenario.format === 'video' ? [await rendreVideo(c)] : rendreDiapos(c));
