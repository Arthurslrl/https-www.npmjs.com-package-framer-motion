/* Patrimoine (vue consolidée, volontairement légère).
   La courbe du patrimoine net suivi, sa composition par grande famille, le poids
   de chaque support, et la concentration par établissement et par foyer. */
import { useState } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import { ASSET_LABEL, clients, familleColor, familleTotals, netHistory, totals, change12 } from "../data/model";
import { eurParts, eurShort, pct } from "../lib/format";
import { href } from "../lib/router";
import { Reveal } from "../lib/motion";
import { PageHead } from "../components/layout/Shell";
import { BigMoney, Card, Delta, Eyebrow, SimTag } from "../components/ui/primitives";
import { AreaTrend } from "../components/charts/AreaTrend";
import { Donut } from "../components/charts/Mini";

const allAssets = clients.flatMap((c) => c.actifs.map((a) => ({ ...a, cid: c.id })));
const dettes = Math.abs(allAssets.filter((a) => a.famille === "Passif").reduce((s, a) => s + a.montant, 0));
const actifs = allAssets.filter((a) => a.famille !== "Passif");
const brut = actifs.reduce((s, a) => s + a.montant, 0);

const byType = Object.entries(
  actifs.reduce<Record<string, { m: number; f: string }>>((acc, a) => {
    acc[a.type] = acc[a.type] ?? { m: 0, f: a.famille };
    acc[a.type].m += a.montant;
    return acc;
  }, {}),
)
  .map(([type, v]) => ({ type, label: ASSET_LABEL[type] ?? type, montant: v.m, famille: v.f }))
  .sort((a, b) => b.montant - a.montant);

const financier = actifs.filter((a) => a.famille === "Financier");
const finTotal = financier.reduce((s, a) => s + a.montant, 0);
const byEtab = Object.entries(
  financier.reduce<Record<string, number>>((acc, a) => {
    if (a.etab) acc[a.etab] = (acc[a.etab] ?? 0) + a.montant;
    return acc;
  }, {}),
)
  .map(([etab, m]) => ({ etab, m }))
  .sort((a, b) => b.m - a.m)
  .slice(0, 6);

const topFoyers = [...clients].sort((a, b) => b.net - a.net).slice(0, 5);
const top3Share = topFoyers.slice(0, 3).reduce((s, c) => s + c.net, 0) / totals.net;

export function Wealth() {
  const [active, setActive] = useState<string | null>(null);
  const slices = familleTotals.map((f) => ({ key: f.key, label: f.key, value: f.montant, color: f.color }));
  const maxType = byType[0]?.montant || 1;

  return (
    <div className="flex flex-col gap-10 lg:gap-14">
      <PageHead eyebrow="Vue consolidée" title="Patrimoine">
        <p>
          <span className="num text-ink">{eurShort(brut)}</span> d'actifs pour <span className="num text-ink">{eurShort(dettes)}</span> de dettes, sur {totals.foyers} foyers.
        </p>
      </PageHead>

      <div className="grid grid-cols-1 gap-4 @4xl/page:grid-cols-12 lg:gap-5">
        <Reveal className="@4xl/page:col-span-7">
          <Card className="h-full" coreClassName="flex h-full flex-col p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <Eyebrow as="h2">Patrimoine net suivi</Eyebrow>
              <SimTag />
            </div>
            <div className="mt-5">
              <BigMoney parts={eurParts(totals.net)} size="xl" />
            </div>
            <div className="mt-3">
              <Delta value={change12(netHistory)} label="sur 1 an" />
            </div>
            <div className="relative min-h-[220px] flex-1 pt-14">
              <AreaTrend data={netHistory} height={220} fill label="Évolution du patrimoine net suivi sur deux ans, historique simulé" />
            </div>
          </Card>
        </Reveal>

        <Reveal className="@4xl/page:col-span-5" delay={0.06}>
          <Card className="h-full" coreClassName="flex h-full flex-col p-6 sm:p-8">
            <Eyebrow as="h2">Composition des actifs</Eyebrow>
            <div className="@container mt-8 flex flex-1 flex-col items-center justify-center gap-8">
              <Donut
                slices={slices}
                size={208}
                thickness={14}
                active={active}
                onActive={setActive}
                label={"Composition des actifs : " + slices.map((s) => s.label + " " + pct(s.value / brut, 0)).join(", ")}
                center={(a) => (
                  <div>
                    <p className="text-[11px] tracking-wide text-ink-3">{a ? a.label : "Actifs"}</p>
                    <p className="num mt-1 opsz-20 text-[22px] font-light tracking-[-0.02em] text-ink">{eurShort(a ? a.value : brut)}</p>
                    {a && <p className="num text-[12px] text-ink-3">{pct(a.value / brut, 0)}</p>}
                  </div>
                )}
              />
              <ul className="grid w-full grid-cols-1 gap-x-6 gap-y-1 @sm:grid-cols-2">
                {slices.map((s) => (
                  <li key={s.key}>
                    <button
                      type="button"
                      onMouseEnter={() => setActive(s.key)}
                      onMouseLeave={() => setActive(null)}
                      onFocus={() => setActive(s.key)}
                      onBlur={() => setActive(null)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left hover:bg-white/[0.03]"
                    >
                      <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-[13.5px] text-ink-2">{s.label}</span>
                      <span className="num text-[13px] text-ink">{pct(s.value / brut, 0)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        </Reveal>
      </div>

      {/* Deux cartes de même hauteur, puis une carte pleine largeur : aucun vide en bas de colonne. */}
      <div className="grid grid-cols-1 gap-4 @4xl/page:grid-cols-12 lg:gap-5">
        <Reveal className="@4xl/page:col-span-7">
          <Card className="h-full" coreClassName="h-full p-6 sm:p-8">
            <Eyebrow as="h2">Par support</Eyebrow>
            <ul className="mt-6 flex flex-col gap-4">
              {byType.map((t) => (
                <li key={t.type} className="grid grid-cols-[134px_minmax(0,1fr)_62px] items-center gap-3 sm:grid-cols-[140px_minmax(0,1fr)_72px] sm:gap-4">
                  <span className="truncate text-[13.5px] text-ink-2">{t.label}</span>
                  <span className="h-2 rounded-full bg-white/[0.035]">
                    <span className="block h-full rounded-full" style={{ width: (t.montant / maxType) * 100 + "%", background: familleColor(t.famille) }} />
                  </span>
                  <span className="num text-right text-[13.5px] text-ink">{eurShort(t.montant)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </Reveal>

        <Reveal delay={0.06} className="@4xl/page:col-span-5">
          <Card className="h-full" coreClassName="flex h-full flex-col p-6 sm:p-8">
            <Eyebrow as="h2">Établissements</Eyebrow>
            <p className="mt-4 text-[15.5px] leading-relaxed text-ink-2">
              <span className="text-ink">{byEtab[0]?.etab}</span> porte <span className="num text-ink">{pct(byEtab[0] ? byEtab[0].m / finTotal : 0, 0)}</span> des avoirs financiers.
            </p>
            <ul className="mt-6 flex flex-1 flex-col justify-between gap-3">
              {byEtab.map((e) => (
                <li key={e.etab} className="grid grid-cols-[minmax(0,1.6fr)_minmax(24px,1fr)_40px] items-center gap-3">
                  <span className="min-w-0 text-[13.5px] leading-snug text-ink-2">{e.etab}</span>
                  <span className="h-1.5 rounded-full bg-white/[0.035]">
                    <span className="block h-full rounded-full bg-c2" style={{ width: (e.m / byEtab[0].m) * 100 + "%" }} />
                  </span>
                  <span className="num text-right text-[12.5px] text-ink-3">{pct(e.m / finTotal, 0)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </Reveal>

        <Reveal delay={0.1} className="@4xl/page:col-span-12">
          <Card coreClassName="grid grid-cols-1 gap-5 p-6 sm:p-8 @4xl/page:grid-cols-12 @4xl/page:gap-8">
            <div className="@4xl/page:col-span-4">
              <Eyebrow as="h2">Concentration</Eyebrow>
              <p className="mt-4 text-[15.5px] leading-relaxed text-ink-2">
                Les trois premiers foyers pèsent <span className="num text-ink">{pct(top3Share, 0)}</span> du patrimoine suivi.
              </p>
            </div>
            <ul className="flex flex-col @4xl/page:col-span-8">
              {topFoyers.map((c) => (
                <li key={c.id}>
                  <a href={href.client(c.id)} className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/[0.03] @2xl/page:gap-4">
                    <span className="min-w-0 flex-1 text-[14px] leading-snug text-ink @2xl/page:w-[160px] @2xl/page:flex-none">{c.nom}</span>
                    <span className="hidden h-2 flex-1 rounded-full bg-white/[0.035] @2xl/page:block" aria-hidden="true">
                      <span className="block h-full rounded-full bg-white/30" style={{ width: (c.net / topFoyers[0].net) * 100 + "%" }} />
                    </span>
                    <span className="num text-right text-[13.5px] text-ink-2 @2xl/page:w-[72px]">{eurShort(c.net)}</span>
                    <ArrowUpRight size={14} className="shrink-0 text-ink-3 transition-transform duration-500 group-hover:translate-x-0.5 group-hover:-translate-y-px" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </Card>
        </Reveal>
      </div>
    </div>
  );
}
