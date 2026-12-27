// Crée la paire de clés qui signe les licences achetées sur le web. À lancer une seule fois : npm run cles
import { webcrypto } from 'node:crypto';

export async function creerCles() {
  const { publicKey, privateKey } = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const exporter = async (cle) => {
    const { kty, crv, x, y, d } = await webcrypto.subtle.exportKey('jwk', cle);
    return Buffer.from(JSON.stringify({ kty, crv, x, y, ...(d && { d }) })).toString('base64url');
  };
  return { publique: await exporter(publicKey), privee: await exporter(privateKey) };
}

if (process.argv[1] === import.meta.filename) {
  const { publique, privee } = await creerCles();
  console.log(`
Copiez ces trois lignes dans Netlify, « Environment variables ».
Gardez aussi la clé privée dans un gestionnaire de mots de passe : si vous en changez,
tous vos abonnés du web perdent Pro et devront vous écrire. Ne la mettez jamais dans le dépôt.

VITE_LICENCE_CLE_PUBLIQUE=${publique}
LICENCE_CLE_PUBLIQUE=${publique}
LICENCE_CLE_PRIVEE=${privee}
`);
}
