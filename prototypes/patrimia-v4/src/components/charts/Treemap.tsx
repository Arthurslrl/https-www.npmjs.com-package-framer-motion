/* Répartition des foyers en "carte" : chaque tuile a la surface de son patrimoine net
   et la teinte de son statut de conformité. Un gros foyer en retard saute aux yeux.
   Algorithme "squarified" (Bruls, Huizing, van Wijk) : des tuiles proches du carré,
   donc des surfaces comparables à l'œil. Chaque tuile est un vrai lien, au clavier aussi. */
import { motion } from "framer-motion";
import { useLayoutEffect, useRef, useState } from "react";
import { STATUTS, type Client } from "../../data/model";
import { eurShort } from "../../lib/format";
import { href } from "../../lib/router";
import { EASE } from "../../lib/motion";
import { STATUT_ICON } from "../ui/primitives";

type Rect = { x: number; y: number; w: number; h: number };

function worst(row: number[], side: number): number {
  const s = row.reduce((a, b) => a + b, 0);
  const max = Math.max(...row);
  const min = Math.min(...row);
  return Math.max((side * side * max) / (s * s), (s * s) / (side * side * min));
}

export function squarify(values: number[], box: Rect): Rect[] {
  const total = values.reduce((a, b) => a + b, 0) || 1;
  const areas = values.map((v) => (v / total) * box.w * box.h);
  const out: Rect[] = [];
  let { x, y, w, h } = box;
  let i = 0;
  while (i < areas.length) {
    const side = Math.min(w, h);
    const row = [areas[i]];
    let j = i + 1;
    while (j < areas.length && worst([...row, areas[j]], side) <= worst(row, side)) row.push(areas[j++]);
    const rowArea = row.reduce((a, b) => a + b, 0);
    if (w >= h) {
      const cw = rowArea / h;
      let cy = y;
      for (const a of row) {
        out.push({ x, y: cy, w: cw, h: a / cw });
        cy += a / cw;
      }
      x += cw;
      w -= cw;
    } else {
      const rh = rowArea / w;
      let cx = x;
      for (const a of row) {
        out.push({ x: cx, y, w: a / rh, h: rh });
        cx += a / rh;
      }
      y += rh;
      h -= rh;
    }
    i = j;
  }
  return out;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    setW(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

export function ClientTreemap({ items, height }: { items: Client[]; height: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const list = items.filter((c) => c.net > 0).sort((a, b) => b.net - a.net);
  const rects = width ? squarify(list.map((c) => c.net), { x: 0, y: 0, w: width, h: height }) : [];
  const G = 3; // demi-espacement entre tuiles
  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      <ul aria-label="Foyers, surface proportionnelle au patrimoine net" className="contents">
        {rects.map((r, i) => {
          const c = list[i];
          const m = STATUTS[c.statut];
          const Icon = STATUT_ICON[c.statut];
          const big = r.w > 118 && r.h > 74;
          const mid = !big && r.w > 70 && r.h > 44;
          return (
            <motion.li
              key={c.id}
              className="absolute"
              style={{ left: r.x + G, top: r.y + G, width: Math.max(0, r.w - G * 2), height: Math.max(0, r.h - G * 2) }}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, ease: EASE, delay: Math.min(0.5, i * 0.025) }}
            >
              <a
                href={href.client(c.id)}
                title={`${c.nom} · ${eurShort(c.net)} · ${m.label}`}
                className="group flex h-full w-full flex-col justify-between overflow-hidden rounded-[14px] p-3 transition-[background-color] duration-500"
                style={{
                  background: `color-mix(in oklab, ${m.tone} ${c.statut === "ajour" ? 9 : 14}%, #161617)`,
                  boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${m.tone} 24%, transparent), inset 0 1px 0 rgb(255 255 255 / 0.04)`,
                }}
              >
                {/* Nom complet lu par les lecteurs d'écran ; le texte visible (initiales
                    sur les petites tuiles) est masqué pour éviter une double lecture. */}
                <span className="sr-only">{`${c.nom}, ${eurShort(c.net)}, ${m.label}`}</span>
                <span aria-hidden="true" className="flex items-start justify-between gap-2">
                  {big && <span className="truncate text-[13.5px] text-ink">{c.nom}</span>}
                  {mid && <span className="truncate text-[12px] text-ink">{c.initiales}</span>}
                  {(big || mid) && <Icon size={13} weight="bold" style={{ color: m.tone }} className="shrink-0" aria-hidden="true" />}
                </span>
                {(big || mid) && <span aria-hidden="true" className={big ? "num text-[18px] font-light tracking-[-0.02em] text-ink" : "num text-[12.5px] text-ink"}>{eurShort(c.net)}</span>}
              </a>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
