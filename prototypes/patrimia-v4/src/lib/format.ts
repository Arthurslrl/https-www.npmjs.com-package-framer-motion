/* Formats français. Les montants s'affichent toujours avec des espaces fines
   insécables (Intl les fournit), pour que "1 250 500 €" ne se coupe jamais. */

const eurFmt = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const numFmt = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const dec = (d: number) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });

/** 1 250 500 € */
export const eur = (n: number) => eurFmt.format(n);

/** Montant compact pour les gros chiffres : 26,47 M€ · 782 k€ · 950 € */
export function eurShort(n: number, digits = 2): string {
  const a = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  if (a >= 1_000_000) return sign + dec(digits).format(a / 1_000_000) + "\u202fM€";
  if (a >= 10_000) return sign + numFmt.format(Math.round(a / 1000)) + "\u202fk€";
  return sign + numFmt.format(a) + "\u202f€";
}

/** Décompose un montant en partie entière et décimales, pour styliser les centimes de M€. */
export function eurParts(n: number): { main: string; tail: string; unit: string } {
  const a = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  if (a >= 1_000_000) {
    const [i, d] = dec(2).format(a / 1_000_000).split(",");
    return { main: sign + i, tail: "," + d, unit: "M€" };
  }
  if (a >= 10_000) return { main: sign + numFmt.format(Math.round(a / 1000)), tail: "", unit: "k€" };
  return { main: sign + numFmt.format(a), tail: "", unit: "€" };
}

export const num = (n: number) => numFmt.format(n);

/** +4,8 % */
export function pct(n: number, digits = 1, signed = false): string {
  const s = dec(digits).format(Math.abs(n) * 100) + "\u202f%";
  if (!signed) return (n < 0 ? "−" : "") + s;
  return (n > 0 ? "+" : n < 0 ? "−" : "") + s;
}

/* ---------- Dates (chaînes AAAA-MM-JJ, interprétées en heure locale) ---------- */

export const parseDate = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
const DAY = 86_400_000;
export const daysBetween = (a: string, b: string) => Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / DAY);

const dShort = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
const dShortY = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });
const dLong = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const dMonth = new Intl.DateTimeFormat("fr-FR", { month: "short" });
const dMonthY = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });
const dMonthShortY = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "2-digit" });

const clean = (s: string) => s.replace(/\.$/, "");

/** 19 déc. (année ajoutée si différente de l'année de référence) */
export function fdate(s: string | null | undefined, ref?: string): string {
  if (!s) return "";
  const d = parseDate(s);
  if (ref && parseDate(ref).getFullYear() !== d.getFullYear()) return dShortY.format(d);
  return dShort.format(d);
}
/** samedi 19 décembre */
export const flong = (s: string) => dLong.format(parseDate(s));
/** déc */
export const fmonth = (s: string) => clean(dMonth.format(parseDate(s)));
/** décembre 2026 */
export const fmonthYear = (s: string) => dMonthY.format(parseDate(s));
/** déc. 26 */
export const fmonthShortYear = (s: string) => dMonthShortY.format(parseDate(s));

/** "dans 3 jours", "il y a 2 mois", "aujourd'hui" */
export function relative(s: string, today: string): string {
  const n = daysBetween(today, s);
  if (n === 0) return "aujourd'hui";
  if (n === 1) return "demain";
  if (n === -1) return "hier";
  const a = Math.abs(n);
  let txt: string;
  if (a < 31) txt = a + " jours";
  else if (a < 365) txt = Math.round(a / 30.4) + " mois";
  else {
    const y = Math.round((a / 365) * 10) / 10;
    txt = (Number.isInteger(y) ? y : dec(1).format(y)) + (y < 2 ? " an" : " ans");
  }
  return n > 0 ? "dans " + txt : "il y a " + txt;
}

export const plural = (n: number, one: string, many: string) => (Math.abs(n) > 1 ? many : one);
