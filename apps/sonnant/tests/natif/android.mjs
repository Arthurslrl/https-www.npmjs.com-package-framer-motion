// Ouvre l'APK de test dans un appareil Android branché ou émulé, et joue le parcours principal.
// Usage : node tests/natif/android.mjs chemin/vers/app-debug.apk
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as attendre } from 'node:timers/promises';
import { inflateSync } from 'node:zlib';

const APK = process.argv[2];
const APP = 'fr.sonnant.app';
const SORTIE = new URL('./sortie/', import.meta.url).pathname;
mkdirSync(SORTIE, { recursive: true });

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'pipe'] });
const decoder = (t) => t.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function ecran() {
  try {
    adb('shell', 'uiautomator', 'dump', '/sdcard/ecran.xml');
    const xml = adb('exec-out', 'cat', '/sdcard/ecran.xml');
    return [...xml.matchAll(/<node [^>]*>/g)].flatMap(([n]) => {
      const lire = (a) => decoder(new RegExp(` ${a}="([^"]*)"`).exec(n)?.[1] ?? '');
      const texte = (lire('text') || lire('content-desc')).replace(/[\u00a0\u202f]/g, ' ');
      const [x1, y1, x2, y2] = lire('bounds').match(/\d+/g)?.map(Number) ?? [];
      return texte ? [{ texte, x: Math.round((x1 + x2) / 2), y: Math.round((y1 + y2) / 2), visible: x2 > x1 && y2 > y1 }] : [];
    });
  } catch {
    return [];
  }
}

async function voir(motif, secondes = 40) {
  const fin = Date.now() + secondes * 1000;
  let vus = [];
  while (Date.now() < fin) {
    vus = ecran();
    const trouve = vus.find((n) => n.visible && motif.test(n.texte));
    if (trouve) return trouve;
    await attendre(700);
  }
  throw new Error(`${motif} n’apparaît pas. À l’écran : ${vus.map((n) => n.texte).join(' | ').slice(0, 1500)}`);
}

async function toucher(motif) {
  const { x, y } = await voir(motif);
  adb('shell', 'input', 'tap', String(x), String(y));
  await attendre(900);
}

const photo = (nom) => writeFileSync(`${SORTIE}${nom}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6 }));
/** Lit les premières lignes de l'écran : couleur de fond de la barre d'état, et contraste du texte qu'elle porte. */
function barreEtat() {
  const png = execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6 });
  const blocs = [];
  let largeur = 0;
  let octets = 4;
  for (let i = 8; i < png.length; ) {
    const taille = png.readUInt32BE(i);
    const type = png.toString('latin1', i + 4, i + 8);
    if (type === 'IHDR') {
      largeur = png.readUInt32BE(i + 8);
      octets = png[i + 17] === 6 ? 4 : 3;
    }
    if (type === 'IDAT') blocs.push(png.subarray(i + 8, i + 8 + taille));
    i += taille + 12;
  }
  const brut = inflateSync(Buffer.concat(blocs));
  const pas = largeur * octets;
  const compte = new Map();
  let avant = Buffer.alloc(pas);
  // 100 lignes : la barre d'état d'un Pixel 6 en fait 128.
  for (let y = 0; y < 100; y++) {
    const debut = y * (pas + 1);
    const filtre = brut[debut];
    const ligne = Buffer.from(brut.subarray(debut + 1, debut + 1 + pas));
    for (let x = 0; x < pas; x++) {
      const a = x >= octets ? ligne[x - octets] : 0;
      const b = avant[x];
      const c = x >= octets ? avant[x - octets] : 0;
      const [pa, pb, pc] = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)];
      ligne[x] += [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filtre];
    }
    for (let x = 0; x < pas; x += octets) {
      const cle = `${ligne[x]},${ligne[x + 1]},${ligne[x + 2]}`;
      compte.set(cle, (compte.get(cle) ?? 0) + 1);
    }
    avant = ligne;
  }
  const lum = (cle) => {
    const [r, v, b] = cle.split(',').map((n) => (n / 255 <= 0.03928 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * v + 0.0722 * b;
  };
  const [fond] = [...compte].sort((x, y) => y[1] - x[1])[0];
  const contraste = Math.max(...[...compte].filter(([, n]) => n > 40).map(([c]) => (Math.max(lum(c), lum(fond)) + 0.05) / (Math.min(lum(c), lum(fond)) + 0.05)));
  return { fond, contraste };
}

/** L'heure doit se lire, et la barre d'état porter la couleur du haut de l'écran. */
async function barreLisible(ecran, attendu) {
  let vue;
  for (let essai = 0; essai < 10; essai++) {
    await attendre(600);
    vue = barreEtat();
    if (vue.fond === attendu && vue.contraste >= 3) return console.log(`  ok  ${ecran} : l’heure est lisible, contraste ${vue.contraste.toFixed(1)}`);
  }
  throw new Error(`${ecran} : barre d’état ${vue.fond} au lieu de ${attendu}, contraste ${vue.contraste.toFixed(1)}`);
}

const etape = (nom) => console.log(`  ok  ${nom}`);
const lancer = () => adb('shell', 'am', 'start', '-W', '-n', `${APP}/.MainActivity`);

console.log(`Android ${adb('shell', 'getprop', 'ro.build.version.release').trim()}, WebView ${/versionName=(\S+)/.exec(adb('shell', 'dumpsys', 'package', 'com.google.android.webview'))?.[1] ?? 'inconnue'}`);
adb('logcat', '-c');
adb('install', '-r', APK);
try {
  lancer();
  await voir(/Votre client/, 90);
  await barreLisible('calculateur', '246,247,251');
  photo('1-ouverture');
  etape('l’app s’ouvre sur le calculateur');

  await toucher(/Voir l’app avec des exemples/);
  await voir(/On vous doit/);
  await barreLisible('accueil', '22,33,91');
  photo('2-accueil');
  etape('les factures d’exemple s’affichent');

  await toucher(/^Garage Lemoine/);
  await voir(/Le détail/);
  await barreLisible('facture en retard', '242,169,169');
  photo('3-facture');
  etape('une facture s’ouvre');

  await toucher(/Plus d’actions/);
  await toucher(/Envoyer le décompte en PDF/);
  const fin = Date.now() + 30_000;
  let devant = '';
  while (!/chooser|resolver/i.test(devant) && Date.now() < fin) {
    await attendre(700);
    devant = adb('shell', 'dumpsys', 'activity', 'activities').split('\n').filter((l) => /ResumedActivity/.test(l)).join(' ');
  }
  if (!/chooser|resolver/i.test(devant)) throw new Error(`Le partage du PDF ne s’ouvre pas : ${devant}`);
  await attendre(1500);
  photo('4-partage');
  etape('le décompte PDF part dans le menu de partage d’Android');

  adb('shell', 'input', 'keyevent', 'BACK');
  await voir(/Le détail/);
  adb('shell', 'input', 'keyevent', 'BACK');
  await voir(/On vous doit/);
  etape('le bouton retour revient à la liste');

  await attendre(1500);
  adb('shell', 'am', 'force-stop', APP);
  lancer();
  await voir(/On vous doit/, 60);
  etape('les factures sont encore là après fermeture complète');

  const plantages = adb('logcat', '-d', '-b', 'crash');
  if (plantages.includes(APP)) throw new Error(`Plantage relevé :\n${plantages.slice(0, 4000)}`);
  etape('aucun plantage dans le journal');
} catch (e) {
  try {
    photo('echec');
  } catch {
    // L'appareil ne répond plus : le message d'erreur suffit.
  }
  console.error(`ÉCHEC ${e.message}`);
  console.error(adb('logcat', '-d', '-t', '4000').split('\n').filter((l) => /Capacitor|chromium|AndroidRuntime|FATAL/.test(l)).slice(-60).join('\n'));
  process.exitCode = 1;
}
