/* Historiques simulés.
   La démo ne possède que des valeurs du jour (issues des 24 foyers fictifs de la v3).
   Pour dessiner des courbes, on génère des historiques plausibles, reproductibles
   (même graine, même courbe) et qui se terminent EXACTEMENT sur la valeur actuelle.
   Chaque graphique qui les utilise affiche la mention « Historique simulé ». */

export type Point = { t: string; v: number };

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** Mois AAAA-MM-01, du plus ancien au plus récent, se terminant sur le mois de `today`. */
export function months(today: string, count: number): string[] {
  const [y, m] = today.split("-").map(Number);
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1);
    out.push(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-01");
  }
  return out;
}

/* Un "marché" commun à tous les foyers, pour que les courbes individuelles
   respirent ensemble (même trou d'air, même reprise), comme dans la réalité. */
const MARKET_SEED = 20261219;
function marketShocks(n: number): number[] {
  const r = rng(MARKET_SEED);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    let s = (r() - 0.5) * 0.026;
    // Deux trous d'air : un repli marqué il y a neuf mois (rattrapé en trois mois)
    // et un plus léger il y a dix-huit mois.
    if (i === n - 9) s -= 0.036;
    if (i === n - 8) s -= 0.014;
    if (i === n - 6 || i === n - 5) s += 0.017;
    if (i === n - 18) s -= 0.02;
    out.push(s);
  }
  return out;
}

type Opts = {
  /** rendement annuel moyen attendu (hors apports) */
  drift?: number;
  /** sensibilité au marché commun (0 = livret, 1 = marché) */
  beta?: number;
  /** bruit propre au foyer */
  noise?: number;
  /** apports nets mensuels moyens, en part de la valeur finale */
  flow?: number;
};

/**
 * Construit une série mensuelle qui finit sur `end`.
 * On calcule d'abord une trajectoire relative (base 1 il y a `count` mois),
 * puis on la met à l'échelle pour que le dernier point vaille exactement `end`.
 */
export function simulate(key: string, end: number, today: string, count = 24, o: Opts = {}): Point[] {
  const { drift = 0.05, beta = 0.6, noise = 0.006, flow = 0.002 } = o;
  const r = rng(hash(key));
  const mk = marketShocks(count);
  const rel: number[] = [1];
  for (let i = 1; i < count; i++) {
    const step = drift / 12 + beta * mk[i] + (r() - 0.5) * 2 * noise + flow;
    rel.push(rel[i - 1] * (1 + step));
  }
  const k = end / rel[count - 1];
  return months(today, count).map((t, i) => ({ t, v: Math.round(rel[i] * k) }));
}

const PROFIL: Record<string, Opts> = {
  Prudent: { drift: 0.028, beta: 0.3, noise: 0.004, flow: 0.0008 },
  "Équilibré": { drift: 0.045, beta: 0.6, noise: 0.006, flow: 0.0015 },
  Dynamique: { drift: 0.065, beta: 0.95, noise: 0.009, flow: 0.002 },
};

/** Patrimoine net d'un foyer, 24 mois. Les foyers au net négatif restent plats (crédit en cours). */
export function clientSeries(id: string, net: number, profil: string, today: string, count = 24): Point[] {
  if (net <= 0) return months(today, count).map((t, i) => ({ t, v: Math.round(net * (1 + (count - 1 - i) * 0.012)) }));
  return simulate("client-" + id, net, today, count, PROFIL[profil] ?? PROFIL["Équilibré"]);
}

/** Encours conseillés du cabinet : marché + collecte régulière. */
export function aumSeries(end: number, today: string, count = 24): Point[] {
  return simulate("cabinet-encours", end, today, count, { drift: 0.05, beta: 0.75, noise: 0.004, flow: 0.004 });
}

/** Patrimoine net total suivi. Plus lent : l'immobilier pèse lourd. */
export function netSeries(end: number, today: string, count = 24): Point[] {
  return simulate("cabinet-net", end, today, count, { drift: 0.035, beta: 0.35, noise: 0.003, flow: 0.0025 });
}

export const change = (s: Point[], back = 12) => {
  const a = s[Math.max(0, s.length - 1 - back)].v;
  const b = s[s.length - 1].v;
  return a === 0 ? 0 : (b - a) / Math.abs(a);
};
