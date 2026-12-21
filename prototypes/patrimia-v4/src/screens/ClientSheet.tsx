/* Fiche client.
   Le héros dit tout en une ligne de regard : qui, combien, dans quel sens ça va.
   Puis deux colonnes : à gauche ce qui demande une action et le fil du dossier,
   à droite la composition du patrimoine et l'état des pièces. */
import { AnimatePresence, motion } from "framer-motion";
import { useState, type ComponentType } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Briefcase,
  BuildingApartment,
  Buildings,
  ChartBar,
  ChartLineUp,
  CheckCircle,
  Coins,
  CreditCard,
  Handshake,
  House,
  PiggyBank,
  Receipt,
  Sparkle,
  Umbrella,
  type IconProps,
} from "@phosphor-icons/react";
import { actionLabel, change12, clientById, conseillerName, docValidityDays, FAMILLES, historyOf, signalsOf, STATUTS, TODAY, type Client } from "../data/model";
import { eur, eurParts, eurShort, fdate, pct, relative } from "../lib/format";
import { href } from "../lib/router";
import { useStore } from "../lib/store";
import { useAssistant } from "../lib/assistant/useAssistant";
import { EASE, Reveal } from "../lib/motion";
import { SectionHead } from "../components/layout/Shell";
import { Avatar, BigMoney, Card, Delta, Eyebrow, SimTag, StatusPill, STATUT_ICON } from "../components/ui/primitives";
import { Button } from "../components/ui/Button";
import { Segmented } from "../components/ui/Segmented";
import { AreaTrend } from "../components/charts/AreaTrend";
import { Donut } from "../components/charts/Mini";
import { Timeline } from "../components/Timeline";
import { DocStrip } from "../components/DocStrip";
import { signalLine, signalMeta } from "../components/PriorityCard";
import { NotFound } from "./NotFound";

const ASSET_ICON: Record<string, ComponentType<IconProps>> = {
  rp: House,
  locatif: BuildingApartment,
  scpi: Buildings,
  av: Umbrella,
  per: PiggyBank,
  pea: ChartLineUp,
  cto: ChartBar,
  ees: Handshake,
  liq: Coins,
  pro: Briefcase,
  credit: CreditCard,
  conso: Receipt,
};

export function ClientSheet({ id }: { id: string }) {
  const c = clientById(id);
  if (!c) return <NotFound />;
  return <Sheet c={c} />;
}

function Sheet({ c }: { c: Client }) {
  const { handled, handle } = useStore();
  const { openAssistant } = useAssistant();
  const [range, setRange] = useState<"12" | "24">("24");
  const [activeFam, setActiveFam] = useState<string | null>(null);

  const hist = historyOf(c);
  const series = range === "12" ? hist.slice(-13) : hist;
  const d12 = change12(hist);
  const sigs = signalsOf(c.id).filter((s) => !handled.has(s.id));
  const fams = FAMILLES.map((f) => ({ key: f.key, label: f.key, color: f.color, value: c.familles.find((x) => x.famille === f.key)?.montant ?? 0 }));
  const brutPos = fams.reduce((a, f) => a + f.value, 0);
  // Les crédits sont stockés en montants négatifs : on affiche leur valeur absolue.
  const passif = Math.abs(c.actifs.filter((a) => a.famille === "Passif").reduce((a, x) => a + x.montant, 0));
  const assets = c.actifs.filter((a) => a.famille !== "Passif").sort((a, b) => b.montant - a.montant);
  const topAssets = assets.slice(0, 5);
  const maxAsset = topAssets[0]?.montant || 1;
  const docsOk = c.docs.filter((d) => d.statut === "ajour").length;

  return (
    <div className="flex flex-col gap-10 lg:gap-14">
      <a href={href.clients} className="group -mb-4 inline-flex w-fit items-center gap-2 rounded-full py-1 pr-3 text-[13px] text-ink-3 hover:text-ink lg:-mb-6">
        <ArrowLeft size={14} className="transition-transform duration-500 group-hover:-translate-x-0.5" aria-hidden="true" />
        Clients
      </a>

      {/* ---------- Héros ---------- */}
      <Card coreClassName="grid grid-cols-1 gap-10 p-6 sm:p-8 @4xl/page:grid-cols-12 @4xl/page:gap-8 lg:p-10">
        <div className="flex flex-col @4xl/page:col-span-5">
          <div className="flex items-center gap-4">
            <Avatar initials={c.initiales} size={60} tone={STATUTS[c.statut].tone} />
            <StatusPill statut={c.statut} />
            {/* Sur mobile, le bouton « Demander » de l'en-tête fait la même chose. */}
            <span className="ml-auto hidden lg:block">
              <Button size="sm" variant="quiet" icon={Sparkle} aria-label={"Demander à ORBE à propos de " + c.nom} onClick={() => openAssistant({ foyerId: c.id })}>
                Demander
              </Button>
            </span>
          </div>
          <h1 id="page-title" tabIndex={-1} className="mt-7 opsz-32 text-[34px] leading-[1.05] font-light tracking-[-0.035em] text-ink outline-none sm:text-[42px]">
            {c.nom}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
            {c.age} ans · {c.situationFamiliale}
            {c.enfants > 0 ? `, ${c.enfants} ${c.enfants > 1 ? "enfants" : "enfant"}` : ""}
            <br />
            {c.profession} · {c.ville}
          </p>

          <div className="mt-10">
            <Eyebrow>Patrimoine net</Eyebrow>
            <div className="mt-4">
              <BigMoney parts={eurParts(c.net)} size="2xl" />
            </div>
            {c.net > 0 && (
              <div className="mt-3">
                <Delta value={d12} label="sur 1 an" />
              </div>
            )}
          </div>

          {/* L'espace au-dessus du filet est garanti, même quand la colonne est pleine. */}
          <div className="mt-auto pt-10">
          <dl className="grid grid-cols-3 gap-4 border-t border-white/[0.06] pt-6">
            {[
              ["Encours", eurShort(c.encours)],
              ["Liquidités", eurShort(c.liquidites)],
              ["Suivi depuis", c.clientDepuis ? c.clientDepuis.slice(0, 4) : "Inconnu"],
            ].map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-[12px] text-ink-3">{k}</dt>
                <dd className="num mt-1 truncate text-[16px] text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          </div>
        </div>

        <div className="flex min-h-[300px] flex-col @4xl/page:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <Eyebrow as="h2">Évolution</Eyebrow>
              <SimTag />
            </div>
            <Segmented
              size="sm"
              label="Période"
              value={range}
              onChange={setRange}
              options={[
                { key: "12", label: "1 an" },
                { key: "24", label: "2 ans" },
              ]}
            />
          </div>
          <div className="relative min-h-[260px] flex-1 pt-14">
            <AreaTrend data={series} height={260} fill label={"Évolution du patrimoine net de " + c.nom + ", historique simulé"} />
          </div>
          <p className="mt-4 text-[13px] text-ink-3">Suivi par {conseillerName(c.conseiller)}</p>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-12 @4xl/page:grid-cols-12 @4xl/page:gap-5">
        {/* ---------- Colonne action ---------- */}
        <div className="flex flex-col gap-12 @4xl/page:col-span-7">
          <section aria-labelledby="att-title">
            <SectionHead id="att-title" title="Ce qui demande ton attention" sub={sigs.length ? undefined : "Rien à signaler."} />
            {sigs.length === 0 ? (
              <Card coreClassName="flex items-center gap-4 p-6">
                <CheckCircle size={26} weight="light" className="text-ok" aria-hidden="true" />
                <p className="text-[15px] text-ink-2">Dossier complet, aucune action en attente.</p>
              </Card>
            ) : (
              <Card coreClassName="px-2 py-2 sm:px-3">
              <ul className="flex flex-col">
                <AnimatePresence initial={false}>
                  {sigs.map((s) => {
                    const m = signalMeta(s);
                    const Icon = m.icon;
                    const line = signalLine(s);
                    const act = actionLabel(s);
                    return (
                      <motion.li
                        key={s.id}
                        layout
                        exit={{ opacity: 0, transition: { duration: 0.3, ease: EASE } }}
                        className="border-t border-white/[0.045] first:border-t-0"
                      >
                        <div className="flex items-start gap-4 px-3 py-5 sm:items-center sm:px-4">
                          <span className="grid size-11 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in oklab, ${m.tone} 12%, transparent)` }}>
                            <Icon size={18} style={{ color: m.tone }} aria-hidden="true" />
                          </span>
                          <div className="flex min-w-0 flex-1 flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <p className="text-[12px] text-ink-3">{m.label}</p>
                            <p className="mt-0.5 text-[16px] text-ink">{line.title}</p>
                            {line.sub && <p className="mt-1 text-[13px] leading-relaxed text-ink-3">{line.sub}</p>}
                          </div>
                          <Button size="sm" icon={ArrowUpRight} onClick={() => handle(s.id, act + " : action simulée pour " + c.prenom)}>
                            {act}
                          </Button>
                          </div>
                        </div>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
              </Card>
            )}
          </section>

          <section aria-labelledby="tl-title">
            <SectionHead id="tl-title" title="Fil du dossier" />
            <Reveal>
              <Card coreClassName="p-6 sm:p-8">
                <Timeline events={c.evenements} upcoming={c.prochainRdv} limit={7} />
              </Card>
            </Reveal>
          </section>
        </div>

        {/* ---------- Colonne patrimoine ---------- */}
        <div className="flex flex-col gap-4 @4xl/page:col-span-5 @4xl/page:gap-5 @4xl/page:pt-[52px]">
          <section aria-labelledby="alloc-title">
            <Reveal>
              <Card coreClassName="p-6 sm:p-7">
                <Eyebrow as="h2" id="alloc-title">Répartition</Eyebrow>
                <div className="mt-6 flex flex-col items-center gap-8 sm:flex-row @4xl/page:flex-col">
                  <Donut
                    slices={fams}
                    size={176}
                    thickness={12}
                    active={activeFam}
                    onActive={setActiveFam}
                    label={"Répartition du patrimoine brut : " + fams.filter((f) => f.value > 0).map((f) => f.label + " " + pct(f.value / brutPos, 0)).join(", ")}
                    center={(a) => (
                      <div>
                        <p className="text-[11px] tracking-wide text-ink-3">{a ? a.label : "Actifs"}</p>
                        <p className="num mt-1 opsz-20 text-[20px] font-light tracking-[-0.02em] text-ink">{eurShort(a ? a.value : brutPos)}</p>
                        {a && <p className="num text-[12px] text-ink-3">{pct(a.value / brutPos, 0)}</p>}
                      </div>
                    )}
                  />
                  <ul className="flex w-full min-w-0 flex-col gap-1">
                    {fams.map((f) => (
                      <li key={f.key}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveFam(f.key)}
                          onMouseLeave={() => setActiveFam(null)}
                          onFocus={() => setActiveFam(f.key)}
                          onBlur={() => setActiveFam(null)}
                          disabled={f.value <= 0}
                          className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-white/[0.03] disabled:opacity-40"
                        >
                          <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: f.color }} aria-hidden="true" />
                          <span className="flex-1 text-[14px] text-ink-2">{f.label}</span>
                          <span className="num text-[14px] text-ink">{eurShort(f.value)}</span>
                          <span className="num w-10 text-right text-[12px] text-ink-3">{pct(brutPos ? f.value / brutPos : 0, 0)}</span>
                        </button>
                      </li>
                    ))}
                    {passif > 0 && (
                      <li className="mt-1 flex items-center gap-3 border-t border-white/[0.06] px-2 pt-3">
                        <span className="size-2.5 shrink-0 rounded-[3px] bg-white/15" aria-hidden="true" />
                        <span className="flex-1 text-[14px] text-ink-2">Dettes</span>
                        <span className="num text-[14px] text-ink">−{eurShort(passif)}</span>
                        <span className="w-10" />
                      </li>
                    )}
                  </ul>
                </div>

                <div className="mt-8 border-t border-white/[0.06] pt-6">
                  <Eyebrow as="h3">Principaux actifs</Eyebrow>
                  <ul className="mt-4 flex flex-col gap-4">
                    {topAssets.map((a, i) => {
                      const Icon = ASSET_ICON[a.type] ?? Coins;
                      return (
                        <li key={a.libelle + i} className="flex items-center gap-3.5">
                          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/[0.035] text-ink-2">
                            <Icon size={16} aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-3">
                              <span className="min-w-0 text-[14px] leading-snug text-ink">{a.libelle}</span>
                              <span className="num shrink-0 text-[14px] text-ink" title={eur(a.montant)}>
                                {eurShort(a.montant)}
                              </span>
                            </div>
                            <div className="mt-2 h-1 rounded-full bg-white/[0.04]">
                              <div className="h-full rounded-full opacity-80" style={{ width: (a.montant / maxAsset) * 100 + "%", background: FAMILLES.find((f) => f.key === a.famille)?.color }} />
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  {assets.length > topAssets.length && <p className="mt-4 text-[12.5px] text-ink-3">et {assets.length - topAssets.length} autres lignes</p>}
                </div>
              </Card>
            </Reveal>
          </section>

          <section aria-labelledby="docs-title">
            <Reveal delay={0.06}>
              <Card coreClassName="p-6 sm:p-7">
                <div className="flex items-baseline justify-between">
                  <Eyebrow as="h2" id="docs-title">Pièces du dossier</Eyebrow>
                  <span className="num text-[13px] text-ink-2">
                    {docsOk} sur {c.docs.length} à jour
                  </span>
                </div>
                <DocStrip docs={c.docs} className="mt-5" height={8} />
                <ul className="mt-6 flex flex-col">
                  {[...c.docs]
                    .sort((a, b) => STATUTS[a.statut].rank - STATUTS[b.statut].rank)
                    .map((d) => {
                      const I = STATUT_ICON[d.statut];
                      const used = d.joursRestants === null ? 1 : Math.min(1, Math.max(0, 1 - d.joursRestants / docValidityDays(d.key)));
                      return (
                        <li key={d.key} className="grid grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-x-3 border-t border-white/[0.045] py-3 first:border-t-0">
                          <I size={15} weight="bold" style={{ color: STATUTS[d.statut].tone }} aria-hidden="true" />
                          <div className="min-w-0">
                            <p className="text-[14px] leading-snug text-ink">{d.label}</p>
                            <div className="mt-1.5 h-[3px] w-full max-w-[160px] rounded-full bg-white/[0.05]" aria-hidden="true">
                              <div className="h-full rounded-full" style={{ width: used * 100 + "%", background: STATUTS[d.statut].tone, opacity: d.statut === "ajour" ? 0.55 : 0.9 }} />
                            </div>
                          </div>
                          <span className="text-right text-[12.5px] text-ink-3">
                            <span className="sr-only">{STATUTS[d.statut].label}, </span>
                            {d.expiration ? (d.expiration < TODAY ? "expirée " : "expire ") + (d.expiration < TODAY ? relative(d.expiration, TODAY) : fdate(d.expiration, TODAY)) : d.texte}
                          </span>
                        </li>
                      );
                    })}
                </ul>
              </Card>
            </Reveal>
          </section>
        </div>
      </div>
    </div>
  );
}
