// Ouvre l'APK de test dans un appareil Android branché ou émulé, et joue le parcours principal.
// Usage : node tests/natif/android.mjs chemin/vers/app-debug.apk
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as attendre } from 'node:timers/promises';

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
const etape = (nom) => console.log(`  ok  ${nom}`);
const lancer = () => adb('shell', 'am', 'start', '-W', '-n', `${APP}/.MainActivity`);

adb('logcat', '-c');
adb('install', '-r', APK);
try {
  lancer();
  await voir(/Votre client/, 90);
  photo('1-ouverture');
  etape('l’app s’ouvre sur le calculateur');

  await toucher(/Voir l’app avec des exemples/);
  await voir(/On vous doit/);
  photo('2-accueil');
  etape('les factures d’exemple s’affichent');

  await toucher(/^Garage Lemoine/);
  await voir(/Le détail/);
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
