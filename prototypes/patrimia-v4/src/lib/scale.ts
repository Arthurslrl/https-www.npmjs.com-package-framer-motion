/* Outils de tracé, sans dépendance : graduations rondes et courbe monotone. */

/** Graduations rondes et régulières (pas de 1, 2 ou 5 × 10ⁿ) qui encadrent les valeurs. */
export function niceTicks(min: number, max: number, target = 4): { ticks: number[]; step: number } {
  const span = max - min || Math.abs(max) * 0.1 || 1;
  const raw = span / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw * 0.999) ?? 10 * pow;
  const first = Math.floor(min / step + 1e-9);
  const last = Math.ceil(max / step - 1e-9);
  const ticks: number[] = [];
  for (let i = first; i <= Math.max(last, first + 1); i++) ticks.push(i * step);
  return { ticks, step };
}

/** Décimales utiles pour que deux graduations voisines en M€ ne s'arrondissent jamais au même texte. */
export function tickDigits(step: number): number {
  const s = step / 1_000_000;
  for (let d = 0; d < 3; d++) if (Math.abs(s * 10 ** d - Math.round(s * 10 ** d)) < 1e-6) return d;
  return 3;
}

/** Courbe cubique monotone (Fritsch et Carlson) : passe par chaque point, sans jamais dépasser. */
export function monotonePath(pts: readonly (readonly [number, number])[]): string {
  const n = pts.length;
  if (!n) return "";
  const f = (v: number) => v.toFixed(2);
  if (n === 1) return `M${f(pts[0][0])} ${f(pts[0][1])}`;
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  const m = pts.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  let out = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = (pts[i + 1][0] - pts[i][0]) / 3;
    out += `C${f(pts[i][0] + h)} ${f(pts[i][1] + m[i] * h)} ${f(pts[i + 1][0] - h)} ${f(pts[i + 1][1] - m[i + 1] * h)} ${f(pts[i + 1][0])} ${f(pts[i + 1][1])}`;
  }
  return out;
}
