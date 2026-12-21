/* Clients.
   Deux lectures du même portefeuille :
   - Liste : des rangées hautes, un nom, un grand chiffre, une mini-courbe, un statut.
   - Répartition : la carte des foyers (surface = patrimoine, teinte = statut),
     et à côté, le poids de chaque statut et des tranches de patrimoine.
   Les filtres sont les mêmes que dans la v3 (Tous, Action requise, Opportunité, Sans contact). */
import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { CaretDown, ListBullets, MagnifyingGlass, SquaresFour, X } from "@phosphor-icons/react";
import { clients, inSegment, segmentCounts, SEGMENTS, STATUT_ORDER, STATUTS, totals, type Client, type Segment } from "../data/model";
import { eurShort, num, plural } from "../lib/format";
import { EASE, Reveal } from "../lib/motion";
import { PageHead } from "../components/layout/Shell";
import { cx, Card, Eyebrow, STATUT_ICON } from "../components/ui/primitives";
import { Segmented } from "../components/ui/Segmented";
import { ClientRow } from "../components/ClientRow";
import { ClientTreemap } from "../components/charts/Treemap";

type View = "liste" | "repartition";
type Sort = "net" | "nom" | "statut";

// Mémoire de l'écran : en revenant d'une fiche, on retrouve ses filtres.
const memo: { seg: Segment; q: string; view: View; sort: Sort } = { seg: "all", q: "", view: "liste", sort: "net" };

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const TRANCHES = [
  { label: "Moins de 500 k€", test: (n: number) => n < 500_000 },
  { label: "500 k€ à 1 M€", test: (n: number) => n >= 500_000 && n < 1_000_000 },
  { label: "1 à 2 M€", test: (n: number) => n >= 1_000_000 && n < 2_000_000 },
  { label: "Plus de 2 M€", test: (n: number) => n >= 2_000_000 },
];

export function Clients() {
  const [seg, setSeg] = useState<Segment>(memo.seg);
  const [q, setQ] = useState(memo.q);
  const [view, setView] = useState<View>(memo.view);
  const [sort, setSort] = useState<Sort>(memo.sort);
  Object.assign(memo, { seg, q, view, sort });

  const list = useMemo(() => {
    const nq = norm(q.trim());
    const r = clients.filter((c) => inSegment(c, seg) && (!nq || norm(c.nom + " " + c.ville + " " + c.profession).includes(nq)));
    const by: Record<Sort, (a: Client, b: Client) => number> = {
      net: (a, b) => b.net - a.net,
      nom: (a, b) => a.nom.split(" ").slice(-1)[0].localeCompare(b.nom.split(" ").slice(-1)[0], "fr"),
      statut: (a, b) => STATUTS[a.statut].rank - STATUTS[b.statut].rank || b.net - a.net,
    };
    return r.sort(by[sort]);
  }, [seg, q, sort]);

  const sumNet = list.reduce((a, c) => a + c.net, 0);
  const negatives = list.filter((c) => c.net <= 0).length;

  return (
    <div className="flex flex-col gap-10 lg:gap-12">
      <PageHead
        eyebrow="Portefeuille"
        title="Clients"
        aside={
          <Segmented
            label="Affichage"
            iconOnly
            value={view}
            onChange={setView}
            options={[
              { key: "liste", label: "Liste", icon: ListBullets },
              { key: "repartition", label: "Répartition", icon: SquaresFour },
            ]}
          />
        }
      >
        <p>
          <span className="num text-ink">{totals.foyers}</span> foyers, <span className="num text-ink">{eurShort(totals.net)}</span> de patrimoine net dont{" "}
          <span className="num text-ink">{eurShort(totals.encours)}</span> conseillés.
        </p>
      </PageHead>

      {/* ---------- Filtres ---------- */}
      <div className="flex flex-col gap-3 @4xl/page:flex-row @4xl/page:items-center @4xl/page:justify-between">
        <div className="-mx-5 overflow-x-auto px-5 scrollbar-none sm:mx-0 sm:px-0">
          <Segmented label="Filtrer les foyers" value={seg} onChange={setSeg} options={SEGMENTS.map((s) => ({ ...s, count: segmentCounts[s.key] }))} />
        </div>
        <div className="flex items-center gap-2">
          <label className="relative flex h-11 min-w-0 flex-1 items-center rounded-full bg-white/[0.025] hairline transition-shadow focus-within:shadow-[inset_0_0_0_1px_rgb(201_168_108/0.5)] @4xl/page:w-64 @4xl/page:flex-none">
            <MagnifyingGlass size={16} className="absolute left-4 text-ink-3" aria-hidden="true" />
            <span className="sr-only">Rechercher un foyer</span>
            <input
              type="search"
              name="recherche"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Nom, ville, métier…"
              autoComplete="off"
              spellCheck={false}
              className={cx("h-full w-full min-w-0 rounded-full bg-transparent pl-10 text-[16px] text-ink outline-none text-ellipsis placeholder:text-ink-3 pointer-fine:text-[14px]", q ? "pr-10" : "pr-4")}
            />
            {q && (
              <button type="button" onClick={() => setQ("")} aria-label="Effacer la recherche" className="absolute right-1.5 grid size-8 place-items-center rounded-full text-ink-3 hover:bg-white/[0.06] hover:text-ink">
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </label>
          {view === "liste" && (
            <label className="relative flex h-11 shrink-0 items-center rounded-full bg-white/[0.025] hairline transition-shadow focus-within:shadow-[inset_0_0_0_1px_rgb(201_168_108/0.5)] hover:bg-white/[0.045]">
              <span className="sr-only">Trier par</span>
              <select
                name="tri"
                autoComplete="off"
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                className="h-full appearance-none rounded-full bg-transparent pr-9 pl-4 text-[16px] text-ink-2 pointer-fine:text-[14px] outline-none [&>option]:bg-surface-2"
              >
                <option value="net">Patrimoine</option>
                <option value="nom">Nom</option>
                <option value="statut">Statut</option>
              </select>
              <CaretDown size={13} className="pointer-events-none absolute right-3.5 text-ink-3" aria-hidden="true" />
            </label>
          )}
        </div>
      </div>

      <p className="-mt-6 text-[13px] text-ink-3 lg:-mt-8" aria-live="polite">
        <span className="num text-ink-2">{list.length}</span> {plural(list.length, "foyer", "foyers")} · <span className="num text-ink-2">{eurShort(sumNet)}</span>
      </p>

      <AnimatePresence mode="wait" initial={false}>
        {list.length === 0 ? (
          <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Card coreClassName="p-10 text-center">
              <p className="text-[17px] text-ink">Aucun foyer ne correspond.</p>
              <button
                type="button"
                className="mt-4 h-9 rounded-full px-4 text-[13px] text-gold hover:bg-white/[0.04]"
                onClick={() => {
                  setQ("");
                  setSeg("all");
                }}
              >
                Tout afficher
              </button>
            </Card>
          </motion.div>
        ) : view === "liste" ? (
          <motion.div key="liste" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: EASE }}>
            <Card coreClassName="px-2 py-2 sm:px-3">
              <div aria-hidden="true" className="hidden grid-cols-[auto_minmax(0,1.5fr)_minmax(120px,0.8fr)_150px_20px] gap-x-4 px-4 pt-4 pb-2 @2xl/page:grid @3xl/page:grid-cols-[auto_minmax(0,1.5fr)_112px_minmax(120px,0.8fr)_150px_20px]">
                <span className="w-11" />
                <span className="eyebrow">Foyer</span>
                <span className="eyebrow hidden @3xl/page:block">12 mois</span>
                <span className="eyebrow text-right">Patrimoine net</span>
                <span className="eyebrow">Conformité</span>
                <span />
              </div>
              <ul className="flex flex-col">
                {list.map((c, i) => (
                  <motion.li
                    key={c.id}
                    layout="position"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.5, ease: EASE, delay: Math.min(0.4, i * 0.02) }}
                    className="border-t border-white/[0.045] first:border-t-0"
                  >
                    <ClientRow c={c} />
                  </motion.li>
                ))}
              </ul>
            </Card>
            <p className="mt-4 px-1 text-[12px] text-ink-3">Mini-courbes et variations sur 12 mois : historique simulé.</p>
          </motion.div>
        ) : (
          <motion.div key="repartition" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: EASE }} className="grid grid-cols-1 gap-4 @4xl/page:grid-cols-12 lg:gap-5">
            <Card className="@4xl/page:col-span-8" coreClassName="p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-1">
                <Eyebrow as="h2">Surface : patrimoine net · Teinte : statut</Eyebrow>
                <ul className="flex flex-wrap gap-x-4 gap-y-1">
                  {STATUT_ORDER.map((k) => {
                    const I = STATUT_ICON[k];
                    return (
                      <li key={k} className="inline-flex items-center gap-1.5 text-[12px] text-ink-2">
                        <I size={12} weight="bold" style={{ color: STATUTS[k].tone }} aria-hidden="true" />
                        {STATUTS[k].label}
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div className="hidden sm:block">
                <ClientTreemap items={list} height={520} />
              </div>
              <div className="sm:hidden">
                <ClientTreemap items={list} height={440} />
              </div>
              {negatives > 0 && (
                <p className="mt-3 px-1 text-[12px] text-ink-3">
                  {negatives} {plural(negatives, "foyer au patrimoine net négatif n'est pas représenté", "foyers au patrimoine net négatif ne sont pas représentés")}.
                </p>
              )}
            </Card>

            <div className="flex flex-col gap-4 @4xl/page:col-span-4 lg:gap-5">
              <Reveal>
                <Card coreClassName="p-6">
                  <Eyebrow as="h2">Par statut</Eyebrow>
                  <ul className="mt-5 flex flex-col gap-5">
                    {STATUT_ORDER.map((k) => {
                      const cs = list.filter((c) => c.statut === k);
                      const s = cs.reduce((a, c) => a + Math.max(0, c.net), 0);
                      const share = sumNet > 0 ? s / list.reduce((a, c) => a + Math.max(0, c.net), 0) : 0;
                      const I = STATUT_ICON[k];
                      return (
                        <li key={k}>
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="inline-flex items-center gap-2 text-[14px] text-ink">
                              <I size={14} weight="bold" style={{ color: STATUTS[k].tone }} aria-hidden="true" />
                              {STATUTS[k].label}
                            </span>
                            <span className="num text-[13px] text-ink-2">
                              {eurShort(s)} <span className="text-ink-3">· {num(cs.length)}</span>
                            </span>
                          </div>
                          <div className="mt-2.5 h-1.5 rounded-full bg-white/[0.05]">
                            <motion.div
                              className="h-full rounded-full"
                              style={{ background: STATUTS[k].tone, transformOrigin: "left" }}
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: share }}
                              transition={{ duration: 0.9, ease: EASE }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              </Reveal>
              <Reveal delay={0.06}>
                <Card coreClassName="p-6">
                  <Eyebrow as="h2">Par tranche de patrimoine</Eyebrow>
                  <ul className="mt-5 flex flex-col gap-3.5">
                    {TRANCHES.map((t) => {
                      const n = list.filter((c) => t.test(c.net)).length;
                      const max = Math.max(...TRANCHES.map((x) => list.filter((c) => x.test(c.net)).length), 1);
                      return (
                        <li key={t.label} className="grid grid-cols-[112px_minmax(0,1fr)_24px] items-center gap-3">
                          <span className="text-[13px] text-ink-2">{t.label}</span>
                          <span className="h-5 rounded-[5px] bg-white/[0.03]">
                            <motion.span
                              className="block h-full rounded-[5px] bg-gold-deep"
                              style={{ transformOrigin: "left", width: (n / max) * 100 + "%" }}
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: 1 }}
                              transition={{ duration: 0.9, ease: EASE }}
                            />
                          </span>
                          <span className="num text-right text-[13px] text-ink">{n}</span>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              </Reveal>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
