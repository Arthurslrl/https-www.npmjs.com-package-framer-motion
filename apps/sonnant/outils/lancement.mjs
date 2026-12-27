// Contrôle ce qui doit être prêt avant de vendre : npm run lancement
// Lit .env s'il existe, puis les variables d'environnement.
import { existsSync, readFileSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');
const env = process.env;
const bloquants = [];
const avertissements = [];
const exiger = (nom, quoi, test = () => true) => {
  if (!env[nom]) bloquants.push(`${nom} manque : ${quoi}`);
  else if (!test(env[nom])) bloquants.push(`${nom} est incorrecte : ${quoi}`);
};

exiger('VITE_SITE', "adresse publique du site, en https, sans barre à la fin", (v) => /^https:\/\/[^/]+$/.test(v));
for (const [nom, quoi] of [
  ['NOM', 'votre nom ou votre société'],
  ['STATUT', 'votre statut, par exemple « Micro-entreprise »'],
  ['ADRESSE', 'votre adresse, obligatoire dans les mentions légales'],
  ['EMAIL', 'une adresse de contact que vous lisez'],
])
  exiger(`VITE_EDITEUR_${nom}`, quoi);
exiger('VITE_EDITEUR_SIRET', 'vos 14 chiffres', (v) => /^\d{14}$/.test(v.replace(/\s/g, '')));
exiger('STRIPE_SECRET_KEY', 'clé secrète Stripe', (v) => /^(sk|rk)_(live|test)_/.test(v));
if (/_test_/.test(env.STRIPE_SECRET_KEY ?? '')) avertissements.push('Stripe est en mode test : aucun vrai paiement ne sera encaissé.');
for (const [nom, quoi] of [['ANNUEL', 'prix récurrent de 39 € par an'], ['MENSUEL', 'prix récurrent de 5,90 € par mois']]) exiger(`STRIPE_PRIX_${nom}`, quoi, (v) => /^price_/.test(v));

if (env.VITE_PRO_ESSAI) bloquants.push('VITE_PRO_ESSAI est activée : Pro serait gratuit pour tout le monde. Retirez-la.');

const lireCle = (nom) => {
  try {
    return JSON.parse(Buffer.from(env[nom] ?? '', 'base64url').toString());
  } catch {
    return null;
  }
};
const privee = lireCle('LICENCE_CLE_PRIVEE');
for (const nom of ['VITE_LICENCE_CLE_PUBLIQUE', 'LICENCE_CLE_PUBLIQUE', 'LICENCE_CLE_PRIVEE']) exiger(nom, 'à créer avec npm run cles', () => lireCle(nom)?.x === privee?.x && Boolean(privee?.d));
if (lireCle('VITE_LICENCE_CLE_PUBLIQUE')?.d) bloquants.push('VITE_LICENCE_CLE_PUBLIQUE contient la clé privée. Elle serait visible de tous : inversez les deux clés.');

const table = JSON.parse(readFileSync('src/domaine/taux.json', 'utf8'));
const aujourdhui = new Date();
const annee = aujourdhui.getFullYear();
const s = aujourdhui.getMonth() < 6 ? 1 : 2;
const ligne = table.semestres.find((x) => x.annee === annee && x.s === s);
if (ligne?.bce == null || ligne?.legal == null) bloquants.push(`Les taux du semestre ${s} de ${annee} manquent dans src/domaine/taux.json.`);

for (const p of ['ANDROID', 'IOS']) if (!env[`VITE_REVENUECAT_${p}`]) avertissements.push(`VITE_REVENUECAT_${p} manque : l'application ${p === 'IOS' ? 'iOS' : 'Android'} ne pourra pas vendre Pro.`);

for (const a of avertissements) console.log(`À savoir : ${a}`);
for (const b of bloquants) console.error(`À régler : ${b}`);
if (bloquants.length > 0) {
  console.error(`\n${bloquants.length} ${bloquants.length > 1 ? 'points à régler' : 'point à régler'} avant la mise en vente.`);
  process.exitCode = 1;
} else console.log('\nTout est prêt pour la mise en vente.');
