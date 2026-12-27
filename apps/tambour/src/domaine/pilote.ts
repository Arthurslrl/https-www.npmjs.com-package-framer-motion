import { formulesPour } from './redacteur';
import type { Contenu, Fait, Format, FormuleId, Projet, Resultat, StyleId } from './types';

/** Un inscrit compte plus qu'un curieux, un client plus qu'un inscrit. */
export const valeurDe = (r: Resultat) => r.visites + r.bio * 0.5 + r.inscriptions * 8 + r.ventes * 40;

export interface Mesure {
  contenu: Pick<Contenu, 'id' | 'formule' | 'style' | 'format' | 'publieLe'>;
  resultat: Resultat;
}

export type Critere = 'formule' | 'style' | 'format';

export interface Bras<T extends string = string> {
  id: T;
  essais: number;
  /** Rang moyen parmi tes contenus : 0,5 = dans la moyenne, 1 = toujours devant. */
  rang: number;
  a: number;
  b: number;
}

/** Rang de chaque contenu entre 0 et 1. Un rang résiste aux coups de chance, une moyenne de vues non. */
function rangs(mesures: Mesure[]): Map<string, number> {
  const tri = mesures.map((m) => ({ id: m.contenu.id, v: valeurDe(m.resultat) })).sort((x, y) => x.v - y.v);
  const n = tri.length;
  const r = new Map<string, number>();
  for (let i = 0; i < n; ) {
    let j = i;
    while (j + 1 < n && tri[j + 1]!.v === tri[i]!.v) j++;
    const rang = n === 1 ? 0.5 : (i + j) / 2 / (n - 1);
    for (let k = i; k <= j; k++) r.set(tri[k]!.id, rang);
    i = j + 1;
  }
  return r;
}

export function bras<T extends string>(mesures: Mesure[], critere: Critere, choix: readonly T[]): Bras<T>[] {
  const r = rangs(mesures);
  return choix.map((id) => {
    const siens = mesures.filter((m) => m.contenu[critere] === id);
    const somme = siens.reduce((s, m) => s + r.get(m.contenu.id)!, 0);
    return { id, essais: siens.length, rang: siens.length ? somme / siens.length : 0.5, a: 1 + somme, b: 1 + siens.length - somme };
  });
}

function normale(alea: () => number) {
  return Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(2 * Math.PI * alea());
}

/** Tirage Gamma (Marsaglia et Tsang). */
function gamma(k: number, alea: () => number): number {
  if (k < 1) return gamma(k + 1, alea) * alea() ** (1 / k);
  const d = k - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    const x = normale(alea);
    const v = (1 + c * x) ** 3;
    if (v > 0 && Math.log(1 - alea()) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v;
  }
}

export const tirerBeta = (a: number, b: number, alea: () => number) => {
  const x = gamma(a, alea);
  return x / (x + gamma(b, alea));
};

/** Échantillonnage de Thompson : on tire une performance plausible par option, la meilleure gagne. */
export function choisir<T extends string>(options: Bras<T>[], alea: () => number, recents: T[] = []): T {
  let gagnant = options[0]!.id;
  let max = -1;
  for (const o of options) {
    const usure = recents[0] === o.id ? 0.45 : recents[1] === o.id ? 0.75 : 1;
    const tirage = tirerBeta(o.a, o.b, alea) * (options.length > 1 ? usure : 1);
    if (tirage > max) [max, gagnant] = [tirage, o.id];
  }
  return gagnant;
}

/** Probabilité que chaque option soit la meilleure, par simulation. */
export function chances<T extends string>(options: Bras<T>[], alea: () => number, tours = 1500): Map<T, number> {
  const gains = new Map(options.map((o) => [o.id, 0]));
  for (let i = 0; i < tours; i++) {
    let gagnant = options[0]!.id;
    let max = -1;
    for (const o of options) {
      const x = tirerBeta(o.a, o.b, alea);
      if (x > max) [max, gagnant] = [x, o.id];
    }
    gains.set(gagnant, gains.get(gagnant)! + 1);
  }
  return new Map([...gains].map(([id, n]) => [id, n / tours]));
}

/** En dessous de ce nombre de contenus mesurés, on ne tire aucune conclusion. */
export const ASSEZ = 8;

export interface Choix {
  fait: Fait;
  formule: FormuleId;
  style: StyleId;
  format: Format;
}

const FORMATS: Format[] = ['video', 'diapos', 'carrousel'];

/** Choisit le prochain contenu : le fait le plus frais et le moins servi, puis la forme la plus prometteuse. */
export function prochain({ projet, faits, contenus, mesures, maintenant, alea, formats = ['video', 'carrousel'] }: {
  projet: Pick<Projet, 'styles' | 'angles'>;
  faits: Fait[];
  contenus: Pick<Contenu, 'faits' | 'formule' | 'style' | 'format' | 'statut' | 'prevuLe' | 'creeLe'>[];
  mesures: Mesure[];
  maintenant: Date;
  alea: () => number;
  formats?: Format[];
}): Choix | null {
  const vifs = contenus.filter((c) => c.statut !== 'ecarte').sort((a, b) => (b.prevuLe ?? b.creeLe).localeCompare(a.prevuLe ?? a.creeLe));
  const servis = new Map<string, Set<FormuleId>>();
  for (const c of vifs) for (const id of c.formule === 'recap' ? [] : c.faits) servis.set(id, (servis.get(id) ?? new Set()).add(c.formule));

  const candidats = faits
    .filter((f) => !f.archive)
    .map((f) => {
      const deja = servis.get(f.id) ?? new Set<FormuleId>();
      const libres = formulesPour(f, faits, projet).filter((x) => !deja.has(x) && !(x === 'recap' && vifs.slice(0, 6).some((c) => c.formule === 'recap')));
      const jours = Math.max(0, (maintenant.getTime() - Date.parse(f.date)) / 86_400_000);
      return { f, libres, note: f.force * 1.2 + 3 * Math.exp(-jours / 21) - deja.size * 2.2 + alea() * 0.6 };
    })
    .filter((c) => c.libres.length)
    .sort((a, b) => b.note - a.note);
  const elu = candidats[0];
  if (!elu) return null;
  return {
    fait: elu.f,
    formule: choisir(bras(mesures, 'formule', elu.libres), alea, vifs.map((c) => c.formule)),
    style: choisir(bras(mesures, 'style', projet.styles.length ? projet.styles : ['affiche']), alea, vifs.map((c) => c.style)),
    format: choisir(bras(mesures, 'format', formats.length ? formats : FORMATS), alea, vifs.map((c) => c.format)),
  };
}
