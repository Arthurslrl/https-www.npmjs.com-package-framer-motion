type Rvb = [number, number, number];

export function rvb(hex: string): Rvb {
  const h = hex.replace('#', '');
  const plein = h.length === 3 ? [...h].map((c) => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  const n = Number.parseInt(plein, 16);
  return Number.isNaN(n) ? [0, 0, 0] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function hex([r, v, b]: Rvb): string {
  return '#' + [r, v, b].map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, '0')).join('');
}

export function melanger(a: string, b: string, part: number): string {
  const x = rvb(a);
  const y = rvb(b);
  return hex([x[0] + (y[0] - x[0]) * part, x[1] + (y[1] - x[1]) * part, x[2] + (y[2] - x[2]) * part]);
}

export function voile(couleur: string, opacite: number): string {
  const [r, v, b] = rvb(couleur);
  return `rgba(${r},${v},${b},${opacite})`;
}

export function luminance(couleur: string): number {
  const [r, v, b] = rvb(couleur).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as Rvb;
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}

export function contraste(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** La couleur la plus lisible sur ce fond, en gardant la première qui passe le seuil. */
export function lisible(fond: string, candidates: string[], seuil = 4.5): string {
  const trouvee = candidates.find((c) => contraste(fond, c) >= seuil);
  if (trouvee) return trouvee;
  return [...candidates, '#FFFFFF', '#14131A'].sort((a, b) => contraste(fond, b) - contraste(fond, a))[0]!;
}

/** Éclaircit ou assombrit jusqu'à atteindre le contraste voulu : une marque pâle reste lisible. */
export function ajuster(couleur: string, fond: string, seuil: number): string {
  const vers = luminance(fond) > 0.35 ? '#000000' : '#FFFFFF';
  for (let part = 0; part <= 1; part += 0.08) {
    const essai = melanger(couleur, vers, part);
    if (contraste(essai, fond) >= seuil) return essai;
  }
  return vers;
}

/** Parmi les couleurs de la marque, la première qui ressort sur cette surface. */
export function vive(surface: string, candidates: string[], seuil: number): string {
  return candidates.find((c) => contraste(c, surface) >= seuil) ?? ajuster(candidates[0]!, surface, seuil);
}
