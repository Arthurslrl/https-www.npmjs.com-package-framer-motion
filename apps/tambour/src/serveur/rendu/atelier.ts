import { createHash } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import type { Env, Fichier } from '../../api/env';

const VERSION = 1;

/** Un seul rendu à la fois dans un fil séparé : l'API reste disponible pendant ce temps. */
export function creerAtelier(dossier: string): { rendre: NonNullable<Env['rendre']>; vignette: NonNullable<Env['vignette']>; nettoyer(jours: number): Promise<void>; arreter(): Promise<unknown> } {
  mkdirSync(dossier, { recursive: true });
  let ouvrier: Worker | undefined;
  let n = 0;
  const attente = new Map<number, { ok(f: Fichier[]): void; non(e: Error): void }>();
  const lancer = () => {
    if (ouvrier) return ouvrier;
    const compile = new URL('./rendu/ouvrier.mjs', import.meta.url);
    ouvrier = existsSync(compile)
      ? new Worker(compile)
      : new Worker(`import('tsx/esm/api').then(({ register }) => { register(); return import(${JSON.stringify(new URL('./ouvrier.ts', import.meta.url).href)}); });`, { eval: true });
    ouvrier.on('message', ({ id, fichiers, erreur }) => {
      const a = attente.get(id);
      attente.delete(id);
      if (erreur) a?.non(new Error(erreur));
      else a?.ok(fichiers);
    });
    const tomber = (e: Error) => {
      ouvrier = undefined;
      for (const a of attente.values()) a.non(e);
      attente.clear();
    };
    ouvrier.on('error', tomber);
    ouvrier.on('exit', () => tomber(new Error('Atelier de rendu arrêté')));
    ouvrier.unref();
    return ouvrier;
  };
  const demander = (message: object) => new Promise<Fichier[]>((ok, non) => {
    const id = ++n;
    attente.set(id, { ok, non });
    const w = lancer();
    w.ref();
    w.postMessage({ id, ...message });
  }).finally(() => { if (!attente.size) ouvrier?.unref(); });

  let file: Promise<unknown> = Promise.resolve();
  const enCours = new Map<string, Promise<Fichier[]>>();
  return {
    rendre(scenario, images, ecritParIa) {
      const h = createHash('sha256').update(JSON.stringify([VERSION, scenario, ecritParIa]));
      for (const [id, o] of images) h.update(id).update(o);
      const cle = h.digest('hex').slice(0, 32);
      const connu = enCours.get(cle);
      if (connu) return connu;
      const travail = (async () => {
        const base = join(dossier, cle);
        try {
          const fiche = JSON.parse(await readFile(`${base}.json`, 'utf8')) as { nom: string; type: string }[];
          return await Promise.all(fiche.map(async (f, i) => ({ ...f, octets: new Uint8Array(await readFile(`${base}-${i}`)) })));
        } catch { /* Pas encore rendu. */ }
        const tour = file.then(() => demander({ commande: { scenario, images, ecritParIa } }));
        file = tour.catch(() => {});
        const fichiers = await tour;
        await Promise.all(fichiers.map((f, i) => writeFile(`${base}-${i}`, f.octets)));
        await writeFile(`${base}.tmp`, JSON.stringify(fichiers.map(({ nom, type }) => ({ nom, type }))));
        await rename(`${base}.tmp`, `${base}.json`);
        return fichiers;
      })().finally(() => enCours.delete(cle));
      enCours.set(cle, travail);
      return travail;
    },
    vignette: async (scenario, images, i) => (await demander({ commande: { scenario, images, ecritParIa: false }, vignette: i }))[0]!,
    async nettoyer(jours) {
      const limite = Date.now() - jours * 86_400_000;
      for (const f of await readdir(dossier)) if ((await stat(join(dossier, f))).mtimeMs < limite) await rm(join(dossier, f), { force: true });
    },
    arreter: async () => ouvrier?.terminate(),
  };
}
