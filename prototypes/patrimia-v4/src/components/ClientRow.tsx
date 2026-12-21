/* Ligne client "premium" : nom, grand patrimoine net, mini-courbe, un seul statut.
   Place étroite : une carte à deux lignes. Dès 672 px de contenu : une rangée haute
   (80 px). La mini-courbe n'entre qu'à 768 px, pour ne jamais couper un nom. */
import { CaretRight } from "@phosphor-icons/react";
import { change12, historyOf, STATUTS, type Client } from "../data/model";
import { eurShort } from "../lib/format";
import { href } from "../lib/router";
import { Avatar, Delta, StatusPill } from "./ui/primitives";
import { Sparkline } from "./charts/Mini";

export function ClientRow({ c }: { c: Client }) {
  const h = historyOf(c);
  const last12 = h.slice(-12).map((p) => p.v);
  const d = change12(h);
  // Patrimoine net négatif (crédit en cours) : pas de tendance, elle n'aurait pas de sens.
  const trend = c.net > 0;
  return (
    <a
      href={href.client(c.id)}
      className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-[18px] px-2 py-4 transition-colors duration-300 hover:bg-white/[0.025] sm:gap-x-4 sm:px-4 @2xl/page:grid-cols-[auto_minmax(0,1.5fr)_minmax(120px,0.8fr)_150px_20px] @3xl/page:grid-cols-[auto_minmax(0,1.5fr)_112px_minmax(120px,0.8fr)_150px_20px] @2xl/page:py-5"
    >
      <Avatar initials={c.initiales} size={44} tone={STATUTS[c.statut].tone} className="row-span-2 @2xl/page:row-span-1" />

      <div className="min-w-0">
        <p className="line-clamp-2 text-[16px] leading-snug tracking-[-0.01em] text-ink">{c.nom}</p>
        <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-ink-3">
          {c.age} ans · {c.ville}
        </p>
      </div>

      {trend ? <Sparkline values={last12} width={104} height={30} className="hidden @3xl/page:block" /> : <span className="hidden text-[12px] text-ink-3 @3xl/page:block">Crédit en cours</span>}

      <div className="text-right">
        <p className="num opsz-20 text-[18px] tracking-[-0.02em] text-ink @2xl/page:text-[20px]">{eurShort(c.net)}</p>
        {trend && <Delta value={d} className="hidden text-[12px] @2xl/page:inline-flex" />}
      </div>

      <div className="col-start-2 flex items-center @2xl/page:col-start-auto">
        <StatusPill statut={c.statut} compact />
      </div>
      <div className="col-start-3 flex justify-end @2xl/page:hidden">
        {trend && <Sparkline values={last12} width={72} height={22} className="@max-xs/page:hidden" />}
      </div>

      <CaretRight size={16} className="hidden text-ink-3 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-1 group-hover:text-ink-2 @2xl/page:block" aria-hidden="true" />
    </a>
  );
}
