import { BPM, hasard, type Chronologie } from './temps';
import type { SonId } from './types';

export const FREQUENCE = 44100;

export interface Bande {
  gauche: Float32Array;
  droite: Float32Array;
}

export const SONS: Record<SonId, { nom: string; resume: string }> = {
  marche: { nom: 'Marche', resume: 'Caisse claire et roulements, la signature Tambour' },
  soleil: { nom: 'Soleil', resume: 'Marimba et shaker, léger' },
  club: { nom: 'Club', resume: 'Grosse caisse régulière, basse ronde' },
  nuit: { nom: 'Nuit', resume: 'Accords feutrés, tempo lent' },
  tension: { nom: 'Tension', resume: 'Pulsation sourde, montée avant chaque coupe' },
  muet: { nom: 'Muet', resume: 'Sans musique, pour ajouter un son dans l’app' },
};

const DOUX_PI = Math.PI * 2;
const note = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

class Table {
  readonly g: Float32Array;
  readonly d: Float32Array;
  private alea = hasard('tambour');
  constructor(readonly n: number) {
    this.g = new Float32Array(n);
    this.d = new Float32Array(n);
  }

  /** Ajoute un son court : `f(t)` rend l'échantillon à `t` secondes de son début. */
  jouer(t0: number, duree: number, volume: number, pan: number, f: (t: number, i: number) => number) {
    const debut = Math.floor(t0 * FREQUENCE);
    const fin = Math.min(this.n, debut + Math.floor(duree * FREQUENCE));
    const vg = volume * Math.min(1, 1 - pan);
    const vd = volume * Math.min(1, 1 + pan);
    for (let i = Math.max(0, debut); i < fin; i++) {
      const v = f((i - debut) / FREQUENCE, i - debut);
      this.g[i]! += v * vg;
      this.d[i]! += v * vd;
    }
  }

  bruit = () => this.alea() * 2 - 1;

  grosseCaisse(t: number, v = 1) {
    let phase = 0;
    this.jouer(t, 0.34, 0.95 * v, 0, (x) => {
      phase += (DOUX_PI * (44 + 118 * Math.exp(-x * 34))) / FREQUENCE;
      return Math.sin(phase) * Math.exp(-x * 9) + (x < 0.004 ? 0.35 : 0);
    });
  }

  caisseClaire(t: number, v = 1, pan = 0.06) {
    let avant = 0;
    this.jouer(t, 0.2, 0.5 * v, pan, (x) => {
      const b = this.bruit();
      const aigu = b - avant * 0.72;
      avant = b;
      const peau = Math.sin(DOUX_PI * 196 * x) * Math.exp(-x * 30) + Math.sin(DOUX_PI * 287 * x) * Math.exp(-x * 38) * 0.5;
      return aigu * 0.62 * Math.exp(-x * 21) + peau * 0.8;
    });
  }

  roulement(t: number, duree: number, v = 1) {
    const coups = Math.round(duree / 0.052);
    for (let i = 0; i < coups; i++) this.caisseClaire(t + i * 0.052, v * (0.16 + 0.5 * (i / coups) ** 1.6), i % 2 ? 0.16 : -0.1);
  }

  charley(t: number, v = 1, ouvert = false, pan = 0.24) {
    let a = 0;
    let b = 0;
    this.jouer(t, ouvert ? 0.2 : 0.06, 0.2 * v, pan, (x) => {
      const n = this.bruit();
      const h = n - 2 * a + b;
      b = a;
      a = n;
      return h * 0.5 * Math.exp(-x * (ouvert ? 17 : 75));
    });
  }

  claquement(t: number, v = 1) {
    let a = 0;
    this.jouer(t, 0.22, 0.42 * v, -0.08, (x) => {
      const n = this.bruit();
      a += (n - a) * 0.42;
      const env = x < 0.028 ? Math.exp(-((x * 1000) % 9.5) * 0.42) : Math.exp(-(x - 0.028) * 24);
      return (n - a) * env;
    });
  }

  basse(t: number, midi: number, duree: number, v = 1) {
    const f = note(midi);
    this.jouer(t, duree, 0.34 * v, 0, (x) => {
      const env = Math.min(1, x * 160) * Math.min(1, (duree - x) * 40) * (0.65 + 0.35 * Math.exp(-x * 7));
      return (Math.sin(DOUX_PI * f * x) + 0.32 * Math.sin(DOUX_PI * f * 2 * x) + 0.12 * Math.sin(DOUX_PI * f * 3 * x)) * env;
    });
  }

  marimba(t: number, midi: number, v = 1, pan = 0) {
    const f = note(midi);
    this.jouer(t, 0.62, 0.27 * v, pan, (x) => {
      const attaque = Math.min(1, x * 900);
      return attaque * (Math.sin(DOUX_PI * f * x) * Math.exp(-x * 7) + 0.34 * Math.sin(DOUX_PI * f * 3.93 * x) * Math.exp(-x * 22) + 0.1 * Math.sin(DOUX_PI * f * 9.2 * x) * Math.exp(-x * 60));
    });
  }

  piano(t: number, midi: number, duree: number, v = 1, pan = 0) {
    const f = note(midi);
    this.jouer(t, duree, 0.16 * v, pan, (x) => {
      const env = Math.min(1, x * 240) * Math.exp(-x * 1.7) * Math.min(1, (duree - x) * 9);
      const module = Math.sin(DOUX_PI * f * 2 * x) * 0.9 * Math.exp(-x * 5);
      return Math.sin(DOUX_PI * f * x + module) * env;
    });
  }

  nappe(t: number, notes: number[], duree: number, v = 1) {
    for (const [k, midi] of notes.entries()) {
      const f = note(midi);
      this.jouer(t, duree, 0.055 * v, k % 2 ? 0.4 : -0.4, (x) => {
        const env = Math.min(1, x * 2.2) * Math.min(1, (duree - x) * 2.6);
        return (Math.sin(DOUX_PI * f * x) + 0.6 * Math.sin(DOUX_PI * f * 1.004 * x) + 0.28 * Math.sin(DOUX_PI * f * 2.003 * x)) * env;
      });
    }
  }

  /** Souffle qui monte vers la coupe. */
  montee(fin: number, duree: number, v = 1) {
    let a = 0;
    this.jouer(fin - duree, duree, 0.2 * v, 0, (x) => {
      const p = x / duree;
      a += (this.bruit() - a) * (0.04 + 0.5 * p * p);
      return a * p * p * Math.min(1, (duree - x) * 60);
    });
  }

  impact(t: number, v = 1) {
    let a = 0;
    this.jouer(t, 0.9, 0.34 * v, 0, (x) => {
      a += (this.bruit() - a) * 0.16;
      return a * Math.exp(-x * 5) * 0.8 + Math.sin(DOUX_PI * 52 * x) * Math.exp(-x * 6);
    });
  }
}

type Partition = (t: Table, mesure: number, debut: number, temps: number, derniere: boolean) => void;

const PARTITIONS: Record<Exclude<SonId, 'muet'>, Partition> = {
  marche(t, m, d, b, fin) {
    t.grosseCaisse(d);
    t.grosseCaisse(d + 2 * b, 0.9);
    const motif = [0, 0.75, 1, 1.5, 2, 2.75, 3, 3.25, 3.5];
    motif.forEach((x, i) => t.caisseClaire(d + x * b, x === 1 || x === 3 ? 0.95 : 0.34 + (i % 3) * 0.07, i % 2 ? 0.12 : -0.08));
    if (m % 2 === 1 || fin) t.roulement(d + 3 * b, b * 0.94, 0.9);
    const racine = [38, 38, 43, 45][m % 4]!;
    t.basse(d, racine, b * 0.7, 0.9);
    t.basse(d + 1.5 * b, racine, b * 0.4, 0.6);
    t.basse(d + 2 * b, racine + 7, b * 0.7, 0.8);
    if (m > 0) [0, 1.5, 3].forEach((x, i) => t.marimba(d + x * b, racine + 24 + [0, 7, 12][i]!, 0.6, 0.3));
  },
  soleil(t, m, d, b) {
    const accord = [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]][m % 4]!;
    [0, 2, 1, 3, 2, 1, 3, 2].forEach((n, i) => t.marimba(d + i * 0.5 * b, accord[n]! + 12, i % 4 ? 0.62 : 0.95, i % 2 ? 0.34 : -0.34));
    t.basse(d, accord[0]! - 24, b * 0.9);
    t.basse(d + 2.5 * b, accord[0]! - 24, b * 0.6, 0.7);
    for (let i = 0; i < 8; i++) t.charley(d + i * 0.5 * b, i % 2 ? 0.75 : 0.4, false, 0.4);
    if (m > 0) {
      t.grosseCaisse(d, 0.7);
      t.grosseCaisse(d + 2 * b, 0.55);
      t.claquement(d + b, 0.55);
      t.claquement(d + 3 * b, 0.6);
    }
  },
  club(t, m, d, b, fin) {
    for (let i = 0; i < 4; i++) {
      t.grosseCaisse(d + i * b);
      t.charley(d + (i + 0.5) * b, 0.95, true);
      t.charley(d + (i + 0.25) * b, 0.35);
      t.charley(d + (i + 0.75) * b, 0.35);
    }
    t.claquement(d + b, 0.8);
    t.claquement(d + 3 * b, 0.8);
    const racine = [33, 33, 36, 31][m % 4]!;
    [0.5, 1.5, 2.5, 3.25, 3.5].forEach((x) => t.basse(d + x * b, racine + (x === 3.25 ? 12 : 0), b * 0.42, 1));
    if (m > 0) [0.75, 2.75].forEach((x) => [0, 3, 7, 10].forEach((n, k) => t.piano(d + x * b, racine + 24 + n, b * 0.5, 0.75, k % 2 ? 0.3 : -0.3)));
    if (fin) t.roulement(d + 3 * b, b * 0.9, 0.5);
  },
  nuit(t, m, d, b) {
    const accord = [[57, 60, 64, 67, 71], [53, 57, 60, 64, 67], [50, 57, 60, 65, 69], [52, 56, 59, 62, 67]][m % 4]!;
    accord.forEach((n, k) => t.piano(d + k * 0.018, n, b * 3.6, 1, (k - 2) * 0.18));
    [accord[4]! + 12, accord[2]! + 12].forEach((n, k) => t.piano(d + (2.5 + k * 0.75) * b, n, b * 1.2, 0.5, 0.35));
    t.basse(d, accord[0]! - 24, b * 1.6, 0.9);
    t.basse(d + 2.5 * b, accord[0]! - 24, b * 0.8, 0.7);
    t.grosseCaisse(d, 0.62);
    t.grosseCaisse(d + 2.5 * b, 0.5);
    t.caisseClaire(d + b, 0.42);
    t.caisseClaire(d + 3 * b, 0.46);
    for (let i = 0; i < 8; i++) t.charley(d + (i * 0.5 + (i % 2 ? 0.07 : 0)) * b, i % 2 ? 0.3 : 0.5);
  },
  tension(t, m, d, b, fin) {
    const racine = [28, 28, 31, 27][m % 4]!;
    for (let i = 0; i < 8; i++) t.basse(d + i * 0.5 * b, racine + 12, b * 0.38, i % 4 === 0 ? 1.1 : 0.62);
    t.grosseCaisse(d);
    t.grosseCaisse(d + 2.75 * b, 0.6);
    t.claquement(d + 2 * b, 0.55);
    for (let i = 0; i < 16; i++) t.charley(d + i * 0.25 * b, i % 4 === 2 ? 0.6 : 0.26, false, i % 2 ? 0.5 : -0.5);
    t.nappe(d, [racine + 24, racine + 31, racine + 34], b * 4, 1.1);
    if (fin) t.roulement(d + 2 * b, b * 1.9, 0.5);
  },
};

/** Compose la bande-son d'une vidéo, avec un accent à chaque changement de scène. */
export function synthetiser(son: SonId, chrono: Chronologie): Bande {
  const n = Math.ceil(chrono.duree * FREQUENCE);
  const t = new Table(n);
  if (son === 'muet') return { gauche: t.g, droite: t.d };
  const temps = 60 / BPM[son];
  const mesures = Math.ceil(chrono.duree / (temps * 4));
  for (let m = 0; m < mesures; m++) PARTITIONS[son](t, m, m * temps * 4, temps, m === mesures - 1);
  for (const [i, scene] of chrono.scenes.entries()) {
    if (!i) continue;
    t.montee(scene.debut, Math.min(0.42, temps), son === 'nuit' ? 0.4 : 0.9);
    t.impact(scene.debut, son === 'nuit' ? 0.35 : 0.8);
  }
  const sortie = Math.min(n, Math.floor(0.55 * FREQUENCE));
  let crete = 0;
  for (const voie of [t.g, t.d]) {
    for (let i = 0; i < n; i++) {
      voie[i] = Math.tanh(voie[i]! * 1.05);
      crete = Math.max(crete, Math.abs(voie[i]!));
    }
  }
  let energie = 0;
  for (const voie of [t.g, t.d]) for (let i = 0; i < n; i++) energie += voie[i]! ** 2;
  const moyenne = Math.sqrt(energie / (2 * n || 1));
  /** Crête sous -1 dB et volume moyen plafonné : toutes les bandes sortent au même niveau. */
  const gain = crete ? Math.min(0.89 / crete, 0.17 / moyenne) : 1;
  for (const voie of [t.g, t.d]) {
    for (let i = 0; i < n; i++) {
      const reste = n - i;
      voie[i]! *= gain * (reste < sortie ? reste / sortie : 1) * (i < 60 ? i / 60 : 1);
    }
  }
  return { gauche: t.g, droite: t.d };
}

/** Un seul coup de pad, pour la boîte à rythmes de la page Semaine. */
export function coup(genre: 'grosse' | 'claire' | 'charley' | 'claquement' | 'marimba', hauteur = 72): Bande {
  const t = new Table(Math.floor(0.5 * FREQUENCE));
  if (genre === 'grosse') t.grosseCaisse(0);
  else if (genre === 'claire') t.caisseClaire(0);
  else if (genre === 'charley') t.charley(0, 1.6, true);
  else if (genre === 'claquement') t.claquement(0, 1.2);
  else t.marimba(0, hauteur, 1.8);
  return { gauche: t.g, droite: t.d };
}

export function versWav({ gauche, droite }: Bande): Uint8Array {
  const n = gauche.length;
  const vue = new DataView(new ArrayBuffer(44 + n * 4));
  const texte = (o: number, s: string) => [...s].forEach((c, i) => vue.setUint8(o + i, c.charCodeAt(0)));
  texte(0, 'RIFF');
  vue.setUint32(4, 36 + n * 4, true);
  texte(8, 'WAVEfmt ');
  vue.setUint32(16, 16, true);
  vue.setUint16(20, 1, true);
  vue.setUint16(22, 2, true);
  vue.setUint32(24, FREQUENCE, true);
  vue.setUint32(28, FREQUENCE * 4, true);
  vue.setUint16(32, 4, true);
  vue.setUint16(34, 16, true);
  texte(36, 'data');
  vue.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) {
    vue.setInt16(44 + i * 4, Math.max(-1, Math.min(1, gauche[i]!)) * 32767, true);
    vue.setInt16(46 + i * 4, Math.max(-1, Math.min(1, droite[i]!)) * 32767, true);
  }
  return new Uint8Array(vue.buffer);
}
