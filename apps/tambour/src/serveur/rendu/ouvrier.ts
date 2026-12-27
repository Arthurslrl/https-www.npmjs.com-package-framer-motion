import { parentPort } from 'node:worker_threads';
import { rendre, rendreVignette, type Commande } from './rendre';

parentPort!.on('message', async ({ id, commande, vignette }: { id: number; commande: Commande; vignette?: number }) => {
  try {
    const fichiers = vignette === undefined ? await rendre(commande) : [await rendreVignette(commande, vignette)];
    parentPort!.postMessage({ id, fichiers });
  } catch (e) {
    parentPort!.postMessage({ id, erreur: e instanceof Error ? e.message : String(e) });
  }
});
