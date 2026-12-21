/* Courbe d'aire, l'élément central de l'interface.
   Un seul trait d'or de 2 px, un dégradé qui s'efface vers le bas, une grille
   presque invisible. Survol ou glissé du doigt : réticule fin + étiquette.
   Un bouton bascule vers un tableau des valeurs (clavier, lecteurs d'écran, ou
   simple vérification). SVG maison : aucune bibliothèque de graphiques à charger. */
import { useId, useMemo, useState, type PointerEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Table, ChartLine } from "@phosphor-icons/react";
import type { Point } from "../../lib/series";
import { eurShort, eur, fmonth, fmonthYear } from "../../lib/format";
import { EASE } from "../../lib/motion";
import { monotonePath, niceTicks, tickDigits } from "../../lib/scale";
import { useSize } from "../../lib/useSize";
import { cx } from "../ui/primitives";

const M = { top: 10, right: 64, bottom: 28 };

export function AreaTrend({
  data,
  height = 240,
  label,
  className,
  color = "var(--color-gold)",
  fill,
}: {
  data: Point[];
  height?: number;
  /** occuper toute la hauteur disponible (le parent doit en avoir une) */
  fill?: boolean;
  label: string;
  className?: string;
  color?: string;
}) {
  const [table, setTable] = useState(false);
  return (
    <div className={cx("relative", fill && "h-full", className)}>
      <button
        type="button"
        onClick={() => setTable((t) => !t)}
        className="absolute -top-11 right-0 z-10 inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12px] text-ink-3 transition-colors hover:bg-white/[0.05] hover:text-ink-2"
      >
        {table ? <ChartLine size={14} aria-hidden="true" /> : <Table size={14} aria-hidden="true" />}
        {table ? "Graphique" : "Tableau"}
      </button>
      {table ? <Values data={data} label={label} height={height} fill={fill} /> : <Plot data={data} label={label} height={height} fill={fill} color={color} />}
    </div>
  );
}

function Values({ data, label, height, fill }: { data: Point[]; label: string; height: number; fill?: boolean }) {
  return (
    // Zone défilante : atteignable au clavier, donc nommée.
    <div tabIndex={0} role="region" aria-label={label} className={cx("overflow-auto rounded-2xl hairline", fill && "absolute inset-0")} style={fill ? undefined : { maxHeight: height }}>
      <table className="w-full text-left text-[13px]">
        <caption className="sr-only">{label}</caption>
        <thead className="sticky top-0 bg-surface-2 text-[11px] tracking-wider text-ink-3 uppercase">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-medium">Mois</th>
            <th scope="col" className="px-4 py-2.5 text-right font-medium">Valeur</th>
          </tr>
        </thead>
        <tbody>
          {[...data].reverse().map((d) => (
            <tr key={d.t} className="border-t border-white/[0.05]">
              <th scope="row" className="px-4 py-2 font-normal text-ink-2 first-letter:uppercase">{fmonthYear(d.t)}</th>
              <td className="num px-4 py-2 text-right text-ink">{eur(d.v)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Plot({ data, label, height, fill, color }: { data: Point[]; label: string; height: number; fill?: boolean; color: string }) {
  const gid = "g" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const reduce = useReducedMotion();
  const [ref, { w, h }] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const g = useMemo(() => {
    if (!w || !h) return null;
    const vs = data.map((d) => d.v);
    // Échelle resserrée autour des valeurs : la pente se lit, sur des graduations rondes.
    const { ticks, step } = niceTicks(Math.min(...vs), Math.max(...vs));
    const lo = ticks[0];
    const hi = ticks[ticks.length - 1];
    const pw = Math.max(1, w - M.right);
    const bottom = h - M.bottom;
    const x = (i: number) => (data.length > 1 ? (i / (data.length - 1)) * pw : pw);
    const y = (v: number) => bottom - ((v - lo) / (hi - lo)) * (bottom - M.top);
    const pts = data.map((d, i) => [x(i), y(d.v)] as const);
    const line = monotonePath(pts);
    const last = data.length - 1;
    // Libellés réguliers ancrés sur le dernier mois, jamais plus serrés que 44 px.
    const every = [1, 2, 3, 4, 6, 12].find((k) => (pw / Math.max(1, last)) * k >= 44) ?? 12;
    return { pts, line, area: `${line}L${pw} ${bottom}L0 ${bottom}Z`, ticks, digits: tickDigits(step), y, pw, bottom, every, last };
  }, [data, w, h]);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!g) return;
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setHover(px > g.pw + 12 ? null : Math.max(0, Math.min(g.last, Math.round((px / g.pw) * g.last))));
  };
  const at = g && hover !== null && hover <= g.last ? hover : null;

  return (
    <div
      ref={ref}
      role="img"
      aria-label={`${label}. De ${eur(data[0].v)} à ${eur(data[data.length - 1].v)}.`}
      className={cx("touch-pan-y", fill ? "absolute inset-0" : "relative")}
      style={fill ? undefined : { height }}
      onPointerMove={move}
      onPointerDown={move}
      onPointerLeave={() => setHover(null)}
    >
      {g && (
        <svg width={w} height={h} className="absolute inset-0 overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.3} />
              <stop offset="70%" stopColor={color} stopOpacity={0.04} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          {g.ticks.map((t) => (
            <g key={t}>
              <line x1={0} x2={g.pw} y1={g.y(t)} y2={g.y(t)} stroke="rgb(255 255 255 / 0.045)" />
              <text x={g.pw + 8} y={g.y(t)} dy="0.35em" fill="var(--color-ink-3)" fontSize={11} className="num">
                {eurShort(t, g.digits)}
              </text>
            </g>
          ))}
          {data.map((d, i) =>
            (g.last - i) % g.every === 0 ? (
              // Premier et dernier libellés alignés sur les bords : rien n'est coupé.
              <text key={d.t} x={g.pts[i][0]} y={h - 6} fill="var(--color-ink-3)" fontSize={11} textAnchor={i === 0 ? "start" : i === g.last ? "end" : "middle"}>
                {fmonth(d.t)}
              </text>
            ) : null,
          )}
          {/* La clé suit la période : la courbe se retrace quand on en change, pas quand on redimensionne. */}
          <motion.path key={"a" + data.length} d={g.area} fill={`url(#${gid})`} initial={{ opacity: reduce ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.9, delay: reduce ? 0 : 0.35, ease: EASE }} />
          <motion.path
            key={"l" + data.length}
            d={g.line}
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: reduce ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: reduce ? 0 : 1.3, ease: EASE }}
          />
          {at !== null && (
            <>
              <line x1={g.pts[at][0]} x2={g.pts[at][0]} y1={M.top} y2={g.bottom} stroke="rgb(255 255 255 / 0.2)" />
              <circle cx={g.pts[at][0]} cy={g.pts[at][1]} r={6} fill={color} stroke="var(--color-surface)" strokeWidth={3} />
            </>
          )}
        </svg>
      )}
      {g && at !== null && (
        <div
          className="pointer-events-none absolute top-0 left-0 z-10 rounded-2xl bg-[#1d1d1f]/95 px-3.5 py-2.5 whitespace-nowrap shadow-[0_18px_40px_-18px_rgb(0_0_0/0.9),inset_0_0_0_1px_rgb(255_255_255/0.08)]"
          // L'étiquette passe de l'autre côté du réticule dans la moitié droite : elle ne sort jamais du cadre.
          style={{ transform: `translate(${g.pts[at][0]}px, ${Math.max(0, Math.min(g.bottom - 60, g.pts[at][1] - 26))}px) translateX(${g.pts[at][0] > g.pw / 2 ? "calc(-100% - 14px)" : "14px"})` }}
        >
          <p className="text-[11px] tracking-wide text-ink-3 first-letter:uppercase">{fmonthYear(data[at].t)}</p>
          <p className="num mt-0.5 text-[15px] font-medium text-ink">{eur(data[at].v)}</p>
        </div>
      )}
    </div>
  );
}
