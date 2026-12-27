import { memo, useId } from 'react';

/** Petit nombre stable tiré d'un texte : le même client a toujours la même rosace. */
function empreinte(texte: string): number {
  let h = 2166136261;
  for (const c of texte) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 16777619);
  return h >>> 0;
}

/** Courbe r = rayon + amplitude × sin(n × angle), fermée, centrée en 0. */
function couronne(rayon: number, amplitude: number, n: number): string {
  const points = Math.max(96, n * 14);
  let d = '';
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * Math.PI * 2;
    const r = rayon + amplitude * Math.sin(n * a);
    d += `${i === 0 ? 'M' : 'L'}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}

interface Bague {
  d: string;
  copies: number;
  pas: number;
}

function dessiner(graine: string): Bague[] {
  const h = empreinte(graine);
  const n1 = 7 + (h % 6);
  const n2 = 11 + ((h >>> 4) % 8);
  const c1 = 7;
  const c2 = 5;
  return [
    { d: couronne(41, 7.5, n1), copies: c1, pas: 360 / n1 / c1 },
    { d: couronne(33.5, 3.4, n2), copies: c2, pas: 360 / n2 / c2 },
  ];
}

/** Rosace de billet de banque, gravée d'une seule encre et propre à chaque client. */
export const Rosace = memo(function Rosace({ graine, className = '' }: { graine: string; className?: string }) {
  const id = useId();
  return (
    <svg className={`rosace ${className}`} viewBox="-50 -50 100 100" fill="none" stroke="currentColor" strokeWidth="0.55" aria-hidden="true">
      <defs>
        {dessiner(graine).map((b, i) => (
          <path key={i} id={`${id}${i}`} d={b.d} />
        ))}
      </defs>
      {dessiner(graine).map((b, i) =>
        Array.from({ length: b.copies }, (_, k) => <use key={`${i}-${k}`} href={`#${id}${i}`} transform={`rotate(${(k * b.pas).toFixed(3)})`} />),
      )}
    </svg>
  );
});
