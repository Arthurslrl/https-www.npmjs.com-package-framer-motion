/* Courbe d'aire, l'élément central de l'interface.
   Un seul trait d'or de 2 px, un dégradé qui s'efface vers le bas, une grille
   presque invisible. Survol : réticule fin + étiquette. Un bouton bascule vers
   un tableau des valeurs (lecteurs d'écran, ou simple vérification). */
import { useId, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type XAxisTickContentProps } from "recharts";
import { useReducedMotion } from "framer-motion";
import { Table, ChartLine } from "@phosphor-icons/react";
import type { Point } from "../../lib/series";
import { eurShort, eur, fmonth, fmonthYear } from "../../lib/format";
import { cx } from "../ui/primitives";

type TipProps = { active?: boolean; payload?: readonly { value?: unknown; payload?: Point }[] };

function Tip({ active, payload }: TipProps) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  return (
    <div className="rounded-2xl bg-[#1d1d1f]/95 px-3.5 py-2.5 shadow-[0_18px_40px_-18px_rgb(0_0_0/0.9),inset_0_0_0_1px_rgb(255_255_255/0.08)] backdrop-blur">
      <p className="text-[11px] tracking-wide text-ink-3 capitalize">{fmonthYear(p.t)}</p>
      <p className="num mt-0.5 text-[15px] font-medium text-ink">{eur(p.v)}</p>
    </div>
  );
}

export function AreaTrend({
  data,
  height = 240,
  label,
  showAxis = true,
  className,
  color = "var(--color-gold)",
  fill,
}: {
  data: Point[];
  height?: number;
  /** occuper toute la hauteur disponible (le parent doit en avoir une) */
  fill?: boolean;
  label: string;
  showAxis?: boolean;
  className?: string;
  color?: string;
}) {
  const gid = "g" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const reduce = useReducedMotion();
  const [table, setTable] = useState(false);

  // Domaine resserré autour des valeurs : la pente se lit, sans exagérer.
  const domain = useMemo(() => {
    const vs = data.map((d) => d.v);
    const min = Math.min(...vs);
    const max = Math.max(...vs);
    const pad = (max - min) * 0.18 || Math.abs(max) * 0.05 || 1;
    return [min - pad, max + pad * 0.6] as [number, number];
  }, [data]);

  // Graduations régulières, ancrées sur le dernier mois : 1 sur 1, 2 ou 4 selon la période.
  const ticks = useMemo(() => {
    const step = data.length <= 7 ? 1 : data.length <= 13 ? 2 : 4;
    return data.filter((_, i) => (data.length - 1 - i) % step === 0).map((d) => d.t);
  }, [data]);

  return (
    <div className={cx("relative", fill && "h-full", className)}>
      <button
        type="button"
        onClick={() => setTable((t) => !t)}
        aria-pressed={table}
        className="absolute -top-11 right-0 z-10 inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12px] text-ink-3 transition-colors hover:bg-white/[0.05] hover:text-ink-2"
      >
        {table ? <ChartLine size={14} aria-hidden="true" /> : <Table size={14} aria-hidden="true" />}
        {table ? "Graphique" : "Tableau"}
      </button>

      {table ? (
        <div className="overflow-auto rounded-2xl hairline" style={fill ? { height: "100%" } : { maxHeight: height }}>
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
                  <td className="px-4 py-2 text-ink-2 capitalize">{fmonthYear(d.t)}</td>
                  <td className="num px-4 py-2 text-right text-ink">{eur(d.v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div role="img" aria-label={label + ". Dernière valeur " + eur(data[data.length - 1].v) + "."} style={{ height: fill ? "100%" : height }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.3} />
                  <stop offset="70%" stopColor={color} stopOpacity={0.04} />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="rgb(255 255 255 / 0.045)" />
              <XAxis
                dataKey="t"
                hide={!showAxis}
                axisLine={false}
                tickLine={false}
                tick={(t: XAxisTickContentProps) => (
                  // Premier et dernier libellés alignés sur les bords : rien n'est coupé.
                  <text x={t.x} y={t.y} dy={10} fill="var(--color-ink-3)" fontSize={11} textAnchor={t.index === 0 ? "start" : t.index === ticks.length - 1 ? "end" : "middle"}>
                    {fmonth(String(t.payload.value))}
                  </text>
                )}
                ticks={ticks}
                interval={0}
                height={28}
              />
              <YAxis
                hide={!showAxis}
                orientation="right"
                domain={domain}
                tickFormatter={(v: number) => eurShort(v, 1)}
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--color-ink-3)", fontSize: 11 }}
                width={64}
                tickCount={4}
              />
              <Tooltip content={(p) => <Tip active={p.active} payload={p.payload as TipProps["payload"]} />} cursor={{ stroke: "rgb(255 255 255 / 0.2)", strokeWidth: 1 }} isAnimationActive={false} />
              <Area
                type="monotone"
                dataKey="v"
                stroke={color}
                strokeWidth={2}
                fill={`url(#${gid})`}
                activeDot={{ r: 4.5, fill: color, stroke: "var(--color-surface)", strokeWidth: 3 }}
                isAnimationActive={!reduce}
                animationDuration={1400}
                animationEasing="ease-out"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
