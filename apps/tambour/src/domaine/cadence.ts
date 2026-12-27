import type { Cadence, OffreId } from './types';

export const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'] as const;

/** Plafond hebdomadaire par offre. Au-delà, les plateformes traitent le compte comme du spam. */
export const PLAFOND: Record<OffreId, number> = { gratuit: 3, solo: 14, studio: 28 };

export const CADENCE_DEPART: Cadence = {
  heures: ['08:10', '12:20', '18:15', '21:05'],
  pads: ['1-2', '3-1', '4-2', '6-0'],
  actif: false,
  validation: 'toujours',
  redacteur: 'integre',
};

interface Parties { a: number; m: number; j: number; h: number; min: number; jour: number }

const lecteurs = new Map<string, Intl.DateTimeFormat>();
function lecteur(fuseau: string) {
  let f = lecteurs.get(fuseau);
  if (!f) lecteurs.set(fuseau, (f = new Intl.DateTimeFormat('en-GB', { timeZone: fuseau, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short' })));
  return f;
}

export function enLocal(date: Date, fuseau: string): Parties {
  const p = Object.fromEntries(lecteur(fuseau).formatToParts(date).map((x) => [x.type, x.value]));
  return { a: Number(p.year), m: Number(p.month), j: Number(p.day), h: Number(p.hour), min: Number(p.minute), jour: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday!) + 1 };
}

/** Heure murale vers UTC. Deux passes suffisent, changement d'heure compris. */
export function versUtc(a: number, m: number, j: number, h: number, min: number, fuseau: string): Date {
  const vise = Date.UTC(a, m - 1, j, h, min);
  let t = vise;
  for (let i = 0; i < 2; i++) {
    const l = enLocal(new Date(t), fuseau);
    t += vise - Date.UTC(l.a, l.m - 1, l.j, l.h, l.min);
  }
  return new Date(t);
}

export interface Creneau {
  pad: string;
  jour: number;
  rangee: number;
  date: Date;
}

/** Créneaux allumés entre deux dates, dans l'ordre. */
export function creneaux(c: Pick<Cadence, 'heures' | 'pads'>, fuseau: string, depuis: Date, jours: number): Creneau[] {
  const debut = enLocal(depuis, fuseau);
  const liste: Creneau[] = [];
  for (let k = 0; k <= jours; k++) {
    const midi = new Date(Date.UTC(debut.a, debut.m - 1, debut.j + k, 12));
    const jour = ((midi.getUTCDay() + 6) % 7) + 1;
    for (const pad of c.pads) {
      const [j, r] = pad.split('-').map(Number) as [number, number];
      if (j !== jour) continue;
      const [h, min] = c.heures[r]!.split(':').map(Number) as [number, number];
      const date = versUtc(midi.getUTCFullYear(), midi.getUTCMonth() + 1, midi.getUTCDate(), h, min, fuseau);
      if (date > depuis && date.getTime() <= depuis.getTime() + jours * 86_400_000) liste.push({ pad, jour, rangee: r, date });
    }
  }
  return liste.sort((x, y) => x.date.getTime() - y.date.getTime());
}

/** Lundi à minuit de la semaine locale qui contient `date`. */
export function debutSemaine(date: Date, fuseau: string): Date {
  const l = enLocal(date, fuseau);
  return versUtc(l.a, l.m, l.j - (l.jour - 1), 0, 0, fuseau);
}

/** Case de la grille où tombe une date : la rangée la plus proche de l'heure locale. */
export function caseDe(date: Date, c: Pick<Cadence, 'heures'>, fuseau: string): string {
  const l = enLocal(date, fuseau);
  const minutes = l.h * 60 + l.min;
  let r = 0;
  let ecart = Infinity;
  c.heures.forEach((x, i) => {
    const [h, min] = x.split(':').map(Number) as [number, number];
    const e = Math.abs(h * 60 + min - minutes);
    if (e < ecart) [r, ecart] = [i, e];
  });
  return `${l.jour}-${r}`;
}
