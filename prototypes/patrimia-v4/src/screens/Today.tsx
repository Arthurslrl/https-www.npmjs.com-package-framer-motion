/* Aujourd'hui.
   Lecture en trois temps : une phrase (ce qui compte), une courbe (où en est le
   cabinet), quatre cartes (quoi faire). Tout le reste vit dans les autres écrans.
   Ordinateur : grille bento asymétrique 8/4. Mobile : une colonne, KPI en carrousel. */
import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { ArrowRight, CheckCircle } from "@phosphor-icons/react";
import {
  agenda,
  aumHistory,
  clientById,
  compliance,
  lifeEvents,
  netHistory,
  priorityQueue,
  signaux,
  STATUTS,
  statutCounts,
  TODAY,
  totals,
  utilisateur,
} from "../data/model";
import { eurParts, eurShort, flong, num, pct, plural } from "../lib/format";
import { href } from "../lib/router";
import { useStore } from "../lib/store";
import { EASE, Reveal } from "../lib/motion";
import { PageHead, SectionHead } from "../components/layout/Shell";
import { BigMoney, Card, Delta, Eyebrow, SimTag, STATUT_ICON } from "../components/ui/primitives";
import { Segmented } from "../components/ui/Segmented";
import { Button } from "../components/ui/Button";
import { AreaTrend } from "../components/charts/AreaTrend";
import { Ring, Sparkline, StackBar } from "../components/charts/Mini";
import { KpiCard } from "../components/KpiCard";
import { PriorityCard } from "../components/PriorityCard";
import { change } from "../lib/series";

type Range = "6" | "12" | "24";
const RANGES: { key: Range; label: string }[] = [
  { key: "6", label: "6 mois" },
  { key: "12", label: "1 an" },
  { key: "24", label: "2 ans" },
];

export function Today() {
  const { handled, reset } = useStore();
  const [range, setRange] = useState<Range>("12");

  const late = signaux.filter((s) => s.horizon === "retard" && !handled.has(s.id)).length;
  const life = lifeEvents.filter((s) => !handled.has(s.id)).length;
  const queue = priorityQueue.filter((s) => !handled.has(s.id));
  // Quatre cartes, quatre foyers différents : la journée de plusieurs clients, pas la pile d'un seul.
  const visible = queue.filter((s, i, all) => all.findIndex((x) => x.clientId === s.clientId) === i).slice(0, 4);

  const n = Number(range);
  const series = useMemo(() => aumHistory.slice(-(n + (n < 24 ? 1 : 0))), [n]);
  const delta = change(series, series.length - 1);
  const rangeLabel = RANGES.find((r) => r.key === range)?.label ?? "";

  const dormant = signaux.filter((s) => s.type === "opportunite" && s.titre.startsWith("Liquidités"));
  const dormantSum = dormant.reduce((a, s) => a + Number((s.detail.match(/^([\d\s\u202f]+) €/)?.[1] ?? "0").replace(/\D/g, "")), 0);

  return (
    <div className="flex flex-col gap-12 lg:gap-16">
      <PageHead eyebrow={flong(TODAY)} title={"Bonjour " + utilisateur.prenom}>
        {late + life === 0 ? (
          <p>Rien d'urgent aujourd'hui. Le cabinet est à jour.</p>
        ) : (
          <p>
            <a href={href.compliance} className="inline-block text-ink underline decoration-white/15 underline-offset-[6px] transition-colors hover:decoration-gold">
              <span className="num">{late}</span> {plural(late, "priorité en retard", "priorités en retard")}
            </a>
            <span className="mx-2.5 text-ink-3" aria-hidden="true">·</span>
            <a href={href.insights} className="inline-block text-ink underline decoration-white/15 underline-offset-[6px] transition-colors hover:decoration-gold">
              <span className="num">{life}</span> {plural(life, "événement de vie", "événements de vie")}
            </a>{" "}
            ce mois-ci
          </p>
        )}
      </PageHead>

      {/* ---------- Bento : courbe héros + KPI ---------- */}
      {/* Le bento 8/4 ne s'ouvre qu'à partir de 1280 px : en dessous, la colonne de
          droite serait trop étroite pour respirer, on empile donc courbe puis KPI. */}
      <section aria-labelledby="aum-title" className="grid grid-cols-1 gap-4 lg:gap-5 xl:grid-cols-12">
        <Reveal className="xl:col-span-8">
          <Card className="h-full" coreClassName="flex h-full flex-col p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-5">
              <div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <Eyebrow as="h2" id="aum-title">Encours conseillés</Eyebrow>
                  <SimTag />
                </div>
                <div className="mt-5">
                  <BigMoney parts={eurParts(totals.encours)} size="2xl" />
                </div>
                <div className="mt-3">
                  <Delta value={delta} label={"sur " + rangeLabel} />
                </div>
              </div>
              <Segmented options={RANGES} value={range} onChange={setRange} label="Période de la courbe" size="sm" />
            </div>
            <div className="relative min-h-[240px] flex-1 pt-14">
              <AreaTrend data={series} height={240} fill label={"Évolution des encours conseillés sur " + rangeLabel + ", historique simulé"} />
            </div>
          </Card>
        </Reveal>

        <div className="relative -mx-5 flex min-w-0 snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-1 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:gap-5 xl:col-span-4 xl:grid-cols-1">
          <Reveal delay={0.08} className="w-[78%] shrink-0 snap-start sm:w-auto">
            <KpiCard
              eyebrow="Patrimoine net"
              href={href.wealth}
              value={<BigMoney parts={eurParts(totals.net)} size="md" />}
              visual={<Sparkline values={netHistory.slice(-12).map((p) => p.v)} width={92} height={36} />}
              foot={
                <span>
                  {totals.foyers} foyers · <span className="text-ink-3">courbe simulée</span>
                </span>
              }
            />
          </Reveal>
          <Reveal delay={0.14} className="w-[78%] shrink-0 snap-start sm:w-auto">
            <KpiCard
              eyebrow="Pièces à jour"
              href={href.compliance}
              value={<span className="display text-[28px] text-ink">{pct(compliance.rate, 0)}</span>}
              visual={
                <Ring value={compliance.rate} size={58} stroke={5} label={pct(compliance.rate, 0) + " des pièces requises sont à jour"}>
                  <CheckCircle size={16} className="text-gold" aria-hidden="true" />
                </Ring>
              }
              foot={
                <span className="num">
                  {num(compliance.ok)} sur {num(compliance.total)} pièces requises
                </span>
              }
            />
          </Reveal>
          <Reveal delay={0.2} className="w-[78%] shrink-0 snap-start sm:w-auto">
            <KpiCard
              eyebrow="Foyers par statut"
              href={href.clients}
              value={<span className="display text-[28px] text-ink">{totals.foyers}</span>}
              foot={
                <div className="flex flex-col gap-3">
                  <StackBar
                    label={statutCounts.map((s) => s.n + " " + STATUTS[s.key].label.toLowerCase()).join(", ")}
                    parts={statutCounts.map((s) => ({ key: s.key, value: s.n, color: STATUTS[s.key].tone, label: s.n + " " + STATUTS[s.key].label }))}
                  />
                  <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[12px]">
                    {statutCounts.map((s) => {
                      const I = STATUT_ICON[s.key];
                      return (
                        <li key={s.key} className="inline-flex items-center gap-1 text-ink-3">
                          <I size={12} weight="bold" style={{ color: STATUTS[s.key].tone }} aria-hidden="true" />
                          <span className="num text-ink-2">{s.n}</span>
                          <span className="sr-only">{STATUTS[s.key].label}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              }
            />
          </Reveal>
        </div>
      </section>

      {/* ---------- Priorités + colonne de contexte ---------- */}
      {/* Sur grand écran, les cartes et la colonne de droite partagent la même ligne
          de grille (subgrid) : elles commencent et finissent à la même hauteur. */}
      <div className="grid grid-cols-1 gap-12 xl:grid-cols-12 xl:gap-x-5 xl:gap-y-0">
        <section aria-labelledby="prio-title" className="xl:col-span-8 xl:col-start-1 xl:row-span-2 xl:row-start-1 xl:grid xl:grid-rows-subgrid">
          <SectionHead
            id="prio-title"
            title="Priorités"
            sub={queue.length ? queue.length + " en attente" : undefined}
            action={
              <a href={href.insights} className="group inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] whitespace-nowrap text-ink-2 hover:bg-white/[0.04] hover:text-ink">
                Tout voir
                <ArrowRight size={14} className="transition-transform duration-500 group-hover:translate-x-0.5" aria-hidden="true" />
              </a>
            }
          />
          {visible.length === 0 ? (
            <Card coreClassName="flex flex-col items-start gap-4 p-8">
              <CheckCircle size={28} weight="light" className="text-ok" aria-hidden="true" />
              <p className="text-[17px] text-ink">Tout est traité pour aujourd'hui.</p>
              <Button size="sm" variant="ghost" onClick={reset}>
                Réinitialiser la démo
              </Button>
            </Card>
          ) : (
            <ul className="grid grid-cols-1 content-start gap-4 sm:grid-cols-2 lg:gap-5">
              <AnimatePresence mode="popLayout" initial={false}>
                {visible.map((s, i) => (
                  <motion.li
                    key={s.id}
                    layout
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE, delay: 0.04 * i } }}
                    exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.35, ease: EASE } }}
                    className="h-full"
                  >
                    <PriorityCard s={s} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </section>

        <aside className="grid grid-cols-1 content-start gap-4 md:grid-cols-2 lg:gap-5 xl:col-span-4 xl:col-start-9 xl:row-start-2 xl:grid-cols-1 xl:content-stretch" aria-label="Agenda et repères">
          <Reveal>
            <Card className="h-full" coreClassName="h-full p-6">
              <Eyebrow as="h2">Agenda</Eyebrow>
              <ul className="mt-5 flex flex-col gap-1">
                {agenda.slice(0, 4).map((a) => {
                  const d = new Date(a.date + "T00:00");
                  return (
                    <li key={a.client.id}>
                      <a href={href.client(a.client.id)} className="-mx-2 flex items-center gap-4 rounded-2xl px-2 py-2.5 transition-colors hover:bg-white/[0.03]">
                        <span className="grid w-11 shrink-0 text-center">
                          <span className="num opsz-20 text-[20px] leading-none font-light text-ink">{d.getDate()}</span>
                          <span className="mt-1 text-[10.5px] tracking-[0.12em] text-ink-3 uppercase">{d.toLocaleDateString("fr-FR", { month: "short" }).replace(".", "")}</span>
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[14.5px] text-ink">{a.client.nom}</span>
                          <span className="line-clamp-2 text-[13px] leading-snug text-ink-3">{a.objet}</span>
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </Reveal>
          {dormantSum > 0 && (
            <Reveal delay={0.06}>
              <Card className="h-full" coreClassName="h-full p-6">
                <Eyebrow as="h2">À noter</Eyebrow>
                <p className="mt-4 text-[16px] leading-relaxed text-ink-2">
                  <span className="text-ink">{eurShort(dormantSum)}</span> de liquidités dorment chez{" "}
                  {dormant
                    .map((s) => clientById(s.clientId)?.prenom)
                    .filter(Boolean)
                    .join(", ")
                    .replace(/, ([^,]*)$/, " et $1")}
                  , <span className="whitespace-nowrap">au-delà</span> de leur épargne de précaution.
                </p>
                <a href={href.insights} className="group mt-5 inline-flex items-center gap-1.5 text-[13px] text-gold">
                  Voir les insights
                  <ArrowRight size={14} className="transition-transform duration-500 group-hover:translate-x-0.5" aria-hidden="true" />
                </a>
              </Card>
            </Reveal>
          )}
        </aside>
      </div>
    </div>
  );
}
