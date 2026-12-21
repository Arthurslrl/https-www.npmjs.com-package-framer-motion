/* Insights.
   Ce que le portefeuille dit quand on le lit en entier, en phrases simples.
   En tête, trois constats chiffrés ; en dessous, chaque signal avec son foyer
   et une action (simulée). Les échéances réglementaires vivent dans Conformité. */
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import { actionLabel, clientById, isLifeEvent, lifeEvents, signaux, STATUTS, type Signal } from "../data/model";
import { eur, eurParts, eurShort, plural } from "../lib/format";
import { href } from "../lib/router";
import { returning } from "../lib/place";
import { useStore } from "../lib/store";
import { EASE, Reveal } from "../lib/motion";
import { PageHead } from "../components/layout/Shell";
import { Avatar, BigMoney, Card, Eyebrow } from "../components/ui/primitives";
import { Segmented } from "../components/ui/Segmented";
import { Button } from "../components/ui/Button";
import { signalLine, signalMeta } from "../components/PriorityCard";

type Filter = "all" | "opportunite" | "risque" | "evenement";

const amountOf = (s: Signal) => Number((s.detail.match(/^([\d\s\u202f]+) €/)?.[1] ?? "0").replace(/\D/g, ""));
const dormant = signaux.filter((s) => s.type === "opportunite" && s.titre.startsWith("Liquidités")).sort((a, b) => amountOf(b) - amountOf(a));
const dormantSum = dormant.reduce((a, s) => a + amountOf(s), 0);
const transmission = signaux.filter((s) => s.titre.startsWith("Transmission"));
const transmissionSum = transmission.reduce((a, s) => a + (clientById(s.clientId)?.net ?? 0), 0);
const clauses = signaux.filter((s) => s.titre.startsWith("Clause bénéficiaire"));
const concentration = signaux.filter((s) => s.titre.startsWith("Concentration"));

const pool = signaux.filter((s) => s.type !== "echeance" && s.clientId);

type Group = { key: string; title: string; sub: string; items: Signal[] };

function groupKey(s: Signal): string {
  if (isLifeEvent(s)) return s.id;
  for (const k of ["Rendez-vous", "Bilan", "Concentration", "Clause", "Liquidités", "Transmission"]) if (s.titre.startsWith(k)) return k;
  return s.id;
}

/** Détail d'une ligne dans un groupe : l'essentiel, sans répéter le titre du groupe. */
function rowDetail(s: Signal): string {
  const situ = s.detail.match(/^Situation : ([^.]+)\. (.*), ([\d\s\u202f]+ €)\.$/);
  if (situ) return situ[1].charAt(0).toUpperCase() + situ[1].slice(1) + " · " + situ[3];
  if (s.titre.startsWith("Concentration")) return s.titre.replace("Concentration chez ", "") + " · " + (s.detail.match(/^(\d+ %)/)?.[1] ?? "");
  if (s.titre.startsWith("Bilan")) return s.detail.replace(/^Dernier rendez-vous le /, "Dernier point le ").replace(/, il y a.*$/, "");
  if (s.titre.startsWith("Rendez-vous")) return s.detail.replace(/\.$/, "");
  return s.detail.replace(/\.$/, "");
}

function groupSignals(list: Signal[]): Group[] {
  const map = new Map<string, Signal[]>();
  for (const s of list) map.set(groupKey(s), [...(map.get(groupKey(s)) ?? []), s]);
  return [...map.entries()].map(([key, items]) => {
    const n = items.length;
    const one = items[0];
    if (n === 1) {
      const line = signalLine(one);
      return { key, title: isLifeEvent(one) ? line.title : one.titre, sub: isLifeEvent(one) ? line.sub : one.detail, items };
    }
    const sum = items.reduce((a, s) => a + amountOf(s), 0);
    const T: Record<string, [string, string]> = {
      Clause: [n + " clauses bénéficiaires à relire", "La situation familiale a changé depuis leur rédaction."],
      Concentration: [n + " foyers trop concentrés", "Plus de 40 % des avoirs financiers chez un seul établissement."],
      Liquidités: [eurShort(sum) + " de liquidités à placer", "Au-delà de l'épargne de précaution habituelle."],
      Transmission: [n + " transmissions à préparer", "Patrimoines importants, aucune donation engagée."],
      Bilan: [n + " bilans annuels dépassés", "Plus de douze mois sans rendez-vous."],
      "Rendez-vous": [n + " rendez-vous cette semaine", "À préparer avec la fiche à jour."],
    };
    const [title, sub] = T[key] ?? [one.titre, ""];
    return { key, title, sub, items };
  });
}

// En revenant d'une fiche, on retrouve son filtre.
const memo: { f: Filter } = { f: "all" };

export function Insights() {
  const { handled, handle } = useStore();
  const [f, setF] = useState<Filter>(() => (returning() ? memo.f : "all"));
  memo.f = f;
  const live = pool.filter((s) => !handled.has(s.id));
  const groups = groupSignals(live.filter((s) => f === "all" || s.type === f));
  const count = (k: Filter) => live.filter((s) => k === "all" || s.type === k).length;
  // Les compteurs du haut suivent ce qui reste à traiter, comme la liste du bas.
  const opp = count("opportunite");
  const rsk = count("risque");
  const life = lifeEvents.filter((s) => !handled.has(s.id)).length;

  return (
    <div className="flex flex-col gap-10 lg:gap-14">
      <PageHead eyebrow="Lecture du portefeuille" title="Insights">
        <p>
          <span className="num text-ink">{opp}</span> {plural(opp, "opportunité", "opportunités")}, <span className="num text-ink">{rsk}</span> {plural(rsk, "risque", "risques")} et{" "}
          <span className="num text-ink">{life}</span> {plural(life, "événement de vie", "événements de vie")} à intégrer.
        </p>
      </PageHead>

      {/* ---------- Constats ---------- */}
      <div className="grid grid-cols-1 gap-4 @4xl/page:grid-cols-12 lg:gap-5">
        <Reveal className="@4xl/page:col-span-7">
          <Card className="h-full" coreClassName="flex h-full flex-col p-6 sm:p-8">
            <Eyebrow as="h2">Liquidités dormantes</Eyebrow>
            <div className="mt-5">
              <BigMoney parts={eurParts(dormantSum)} size="xl" />
            </div>
            <p className="mt-4 max-w-[30rem] text-balance text-[15.5px] leading-relaxed text-ink-2">
              dorment sur des livrets chez {dormant.length} foyers, <span className="whitespace-nowrap">au-delà</span> de six mois de revenus d'épargne de précaution.
            </p>
            <ul className="mt-auto flex flex-col gap-4 pt-10">
              {dormant.map((s) => {
                const c = clientById(s.clientId)!;
                const v = amountOf(s);
                return (
                  <li key={s.id}>
                    <a href={href.client(c.id)} className="group grid grid-cols-[minmax(0,116px)_minmax(0,1fr)_52px] items-center gap-3 sm:grid-cols-[minmax(0,150px)_minmax(0,1fr)_72px] sm:gap-4 rounded-xl">
                      <span className="truncate text-[14px] text-ink group-hover:text-gold">{c.nom}</span>
                      <span className="h-2 rounded-full bg-white/[0.035]">
                        <motion.span
                          className="block h-full rounded-full bg-c3"
                          style={{ width: (v / amountOf(dormant[0])) * 100 + "%", transformOrigin: "left" }}
                          initial={{ scaleX: 0 }}
                          whileInView={{ scaleX: 1 }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.9, ease: EASE }}
                        />
                      </span>
                      <span className="num text-right text-[13.5px] text-ink-2" title={eur(v)}>
                        {eurShort(v)}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </Card>
        </Reveal>

        <div className="flex flex-col gap-4 @4xl/page:col-span-5 lg:gap-5">
          <Reveal delay={0.06}>
            <Card coreClassName="p-6 sm:p-8">
              <Eyebrow as="h2">Transmission</Eyebrow>
              <p className="mt-4 text-[17px] leading-relaxed text-ink-2">
                <span className="num text-ink">{transmission.length}</span> foyers totalisant <span className="num text-ink">{eurShort(transmissionSum)}</span> n'ont pas encore préparé leur transmission.
              </p>
            </Card>
          </Reveal>
          <Reveal delay={0.1}>
            <Card coreClassName="p-6 sm:p-8">
              <Eyebrow as="h2">Contrats</Eyebrow>
              <p className="mt-4 text-[17px] leading-relaxed text-ink-2">
                <span className="num text-ink">{clauses.length}</span> clauses bénéficiaires à relire après un divorce ou un veuvage, et <span className="num text-ink">{concentration.length}</span> foyers trop concentrés chez un seul assureur.
              </p>
            </Card>
          </Reveal>
        </div>
      </div>

      {/* ---------- Signaux, regroupés ----------
          Un même constat chez cinq foyers est UN insight, pas cinq cartes :
          on regroupe par nature, et chaque foyer devient une ligne avec son action. */}
      <section aria-labelledby="sig-title" className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <h2 id="sig-title" className="opsz-20 text-[19px] tracking-[-0.015em] text-ink sm:text-[21px]">
            À traiter
          </h2>
          <div className="-mx-5 overflow-x-auto px-5 scrollbar-none sm:mx-0 sm:px-0">
            <Segmented
              label="Type de signal"
              value={f}
              onChange={setF}
              options={[
                { key: "all", label: "Tout", count: count("all") },
                { key: "opportunite", label: "Opportunités", count: count("opportunite") },
                { key: "risque", label: "Risques", count: count("risque") },
                { key: "evenement", label: "Événements", count: count("evenement") },
              ]}
            />
          </div>
        </div>

        {groups.length === 0 ? (
          <Card coreClassName="p-10 text-center text-[15px] text-ink-2">Tout est traité dans cette catégorie.</Card>
        ) : (
          <div className="columns-1 gap-5 @4xl/page:columns-2">
            <AnimatePresence mode="popLayout" initial={false}>
              {groups.map((g) => {
                const m = signalMeta(g.items[0]);
                const Icon = m.icon;
                return (
                  <motion.div
                    key={g.key}
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, transition: { duration: 0.25, ease: EASE } }}
                    transition={{ duration: 0.5, ease: EASE }}
                    className="mb-5 break-inside-avoid"
                  >
                    <Card as="article" coreClassName="p-6" aria-label={g.title}>
                      <span className="inline-flex items-center gap-2 text-[12px] text-ink-3">
                        <span className="grid size-6 place-items-center rounded-full" style={{ background: `color-mix(in oklab, ${m.tone} 13%, transparent)` }}>
                          <Icon size={13} weight="bold" style={{ color: m.tone }} aria-hidden="true" />
                        </span>
                        {m.label}
                      </span>
                      <h3 className="mt-5 opsz-20 text-[18px] leading-snug tracking-[-0.01em] text-ink">{g.title}</h3>
                      {g.sub && <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{g.sub}</p>}
                      <ul className="mt-5 flex flex-col">
                        <AnimatePresence initial={false}>
                          {g.items.map((s) => {
                            const c = clientById(s.clientId)!;
                            const act = actionLabel(s);
                            return (
                              <motion.li
                                key={s.id}
                                layout
                                exit={{ opacity: 0, transition: { duration: 0.25, ease: EASE } }}
                                className="flex items-center gap-3 border-t border-white/[0.05] py-3"
                              >
                                <Avatar initials={c.initiales} size={30} tone={STATUTS[c.statut].tone} />
                                <a href={href.client(c.id)} className="min-w-0 flex-1 rounded-lg">
                                  <span className="block truncate text-[14px] text-ink hover:text-gold">{c.nom}</span>
                                  {g.items.length > 1 && <span className="block text-[12.5px] leading-snug text-ink-3">{rowDetail(s)}</span>}
                                </a>
                                <Button size="sm" variant="ghost" className="max-sm:pl-1" icon={ArrowUpRight} aria-label={act + " pour " + c.nom} onClick={() => handle(s.id, act + " : action simulée pour " + c.prenom)}>
                                  <span className="hidden sm:inline">{act}</span>
                                </Button>
                              </motion.li>
                            );
                          })}
                        </AnimatePresence>
                      </ul>
                    </Card>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </section>
    </div>
  );
}
