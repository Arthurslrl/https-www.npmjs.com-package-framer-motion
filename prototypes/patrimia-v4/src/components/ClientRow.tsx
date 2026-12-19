/* Ligne client "premium" : nom, grand patrimoine net, mini-courbe, un seul statut.
   Sur mobile elle devient une carte à deux lignes ; sur ordinateur une rangée
   haute (80 px) où chaque colonne a de l'air. */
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
      className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-[18px] px-3 py-4 transition-colors duration-300 hover:bg-white/[0.025] sm:px-4 md:grid-cols-[auto_minmax(0,1.5fr)_112px_minmax(120px,0.8fr)_150px_20px] md:py-5"
    >
      <Avatar initials={c.initiales} size={44} tone={STATUTS[c.statut].tone} className="row-span-2 md:row-span-1" />

      <div className="min-w-0">
        <p className="truncate text-[16px] tracking-[-0.01em] text-ink">{c.nom}</p>
        <p className="mt-0.5 truncate text-[13px] text-ink-3">
          {c.age} ans · {c.ville}
        </p>
      </div>

      {trend ? <Sparkline values={last12} width={104} height={30} className="hidden md:block" /> : <span className="hidden text-[12px] text-ink-3 md:block">Crédit en cours</span>}

      <div className="text-right">
        <p className="num text-[18px] tracking-[-0.02em] text-ink md:text-[20px]">{eurShort(c.net)}</p>
        {trend && <Delta value={d} className="hidden text-[12px] md:inline-flex" />}
      </div>

      <div className="col-start-2 flex items-center md:col-start-auto">
        <StatusPill statut={c.statut} compact />
      </div>
      <div className="col-start-3 flex justify-end md:hidden">
        {trend && <Sparkline values={last12} width={72} height={22} />}
      </div>

      <CaretRight size={16} className="hidden text-ink-3 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-1 group-hover:text-ink-2 md:block" aria-hidden="true" />
    </a>
  );
}
