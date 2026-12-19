/* Petits graphiques en SVG pur : mini-courbe, anneau, barre de statuts, donut.
   Plus légers que Recharts, nets à toutes les tailles, et animés par Framer Motion
   (tracé progressif, uniquement via les propriétés du trait). */
import { motion, useReducedMotion } from "framer-motion";
import { useId, useState, type ReactNode } from "react";
import { EASE } from "../../lib/motion";
import { cx } from "../ui/primitives";

/* ---------- Mini-courbe ---------- */
export function Sparkline({ values, width = 96, height = 32, className, color = "var(--color-gold)" }: { values: number[]; width?: number; height?: number; className?: string; color?: string }) {
  const gid = "s" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const reduce = useReducedMotion();
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pad = 3;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * width, pad + (1 - (v - min) / span) * (height - pad * 2)] as const);
  const line = pts.map(([x, y], i) => (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1)).join(" ");
  const area = line + ` L${width} ${height} L0 ${height} Z`;
  const last = pts[pts.length - 1];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={cx("overflow-visible", className)} aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.22} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} />
      <motion.path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: reduce ? 1 : 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1.1, ease: EASE }}
      />
      <circle cx={last[0]} cy={last[1]} r={2.5} fill={color} />
    </svg>
  );
}

/* ---------- Anneau de progression ---------- */
export function Ring({ value, size = 88, stroke = 6, color = "var(--color-gold)", children, label }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode; label: string }) {
  const reduce = useReducedMotion();
  const r = (size - stroke) / 2;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(255 255 255 / 0.06)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          initial={{ pathLength: reduce ? Math.max(0.001, Math.min(1, value)) : 0 }}
          whileInView={{ pathLength: Math.max(0.001, Math.min(1, value)) }}
          viewport={{ once: true }}
          transition={{ duration: 1.3, ease: EASE }}
        />
      </svg>
      {children && <div className="absolute inset-0 grid place-items-center">{children}</div>}
    </div>
  );
}

/* ---------- Barre empilée (statuts, familles) ----------
   Segments séparés par 2 px de vide, extrémités arrondies. */
export function StackBar({ parts, height = 8, label, className }: { parts: { key: string; value: number; color: string; label: string }[]; height?: number; label: string; className?: string }) {
  const total = parts.reduce((a, p) => a + Math.max(0, p.value), 0) || 1;
  return (
    <div role="img" aria-label={label} className={cx("flex w-full gap-[2px] overflow-hidden rounded-full", className)} style={{ height }}>
      {parts
        .filter((p) => p.value > 0)
        .map((p, i) => (
          <motion.span
            key={p.key}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{ background: p.color, flexBasis: (p.value / total) * 100 + "%", transformOrigin: "left" }}
            initial={{ scaleX: 0, opacity: 0 }}
            whileInView={{ scaleX: 1, opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.08 * i }}
            title={p.label}
          />
        ))}
    </div>
  );
}

/* ---------- Donut ----------
   Arcs dessinés en traits (dasharray) avec 2 px de vide entre segments.
   Survol ou focus d'une ligne de légende : l'arc correspondant s'avive, les
   autres s'estompent, le centre affiche la part. */
export type DonutSlice = { key: string; label: string; value: number; color: string };

export function Donut({
  slices,
  size = 200,
  thickness = 14,
  center,
  active,
  onActive,
  label,
}: {
  slices: DonutSlice[];
  size?: number;
  thickness?: number;
  center?: (activeSlice: DonutSlice | null) => ReactNode;
  active?: string | null;
  onActive?: (k: string | null) => void;
  label: string;
}) {
  const reduce = useReducedMotion();
  const [inner, setInner] = useState<string | null>(null);
  const act = active !== undefined ? active : inner;
  const setAct = onActive ?? setInner;
  const r = (size - thickness) / 2;
  const C = 2 * Math.PI * r;
  const shown = slices.filter((s) => s.value > 0);
  const total = shown.reduce((a, s) => a + s.value, 0) || 1;
  const gap = shown.length > 1 ? 2.5 : 0;
  let acc = 0;
  const activeSlice = shown.find((s) => s.key === act) ?? null;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(255 255 255 / 0.04)" strokeWidth={thickness} />
        {shown.map((s, i) => {
          const len = Math.max(0.5, (s.value / total) * C - gap);
          const off = acc;
          acc += (s.value / total) * C;
          const dim = act && act !== s.key;
          return (
            <motion.circle
              key={s.key}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={act === s.key ? thickness + 3 : thickness}
              strokeDasharray={`${len} ${C - len}`}
              strokeDashoffset={-off}
              initial={{ opacity: reduce ? 1 : 0 }}
              animate={{ opacity: dim ? 0.28 : 1 }}
              transition={{ duration: 0.6, ease: EASE, delay: reduce ? 0 : 0.08 * i }}
              onMouseEnter={() => setAct(s.key)}
              onMouseLeave={() => setAct(null)}
              style={{ transition: "stroke-width .4s cubic-bezier(.32,.72,0,1)" }}
            />
          );
        })}
      </svg>
      {center && <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">{center(activeSlice)}</div>}
    </div>
  );
}
