/* Conformité.
   En haut, l'état du cabinet d'un regard (anneau) et la pente des douze prochains
   mois (barres d'échéances, cliquables). En dessous, chaque pièce réglementaire
   en petite barre empilée, puis la liste des échéances avec leur criticité
   et la part de validité déjà consommée. */
import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { CaretRight } from "@phosphor-icons/react";
import { clientById, clients, compliance, docValidityDays, documents, echeances, STATUT_ORDER, STATUTS, TODAY, type Echeance } from "../data/model";
import { daysBetween, fdate, fmonth, fmonthYear, num, pct, plural } from "../lib/format";
import { href } from "../lib/router";
import { returning } from "../lib/place";
import { EASE, Reveal } from "../lib/motion";
import { PageHead, SectionHead } from "../components/layout/Shell";
import { Avatar, Card, Eyebrow, STATUT_ICON, cx } from "../components/ui/primitives";
import { Ring, StackBar } from "../components/charts/Mini";

type Crit = { label: string; tone: string; rank: number };
function criticity(e: Echeance): Crit {
  if (e.enRetard && !e.date) return { label: "Manquante", tone: "var(--color-crit)", rank: 0 };
  if (e.enRetard) return { label: "Expirée", tone: "var(--color-crit)", rank: 0 };
  const d = daysBetween(TODAY, e.date!);
  if (d <= 30) return { label: "Sous 30 jours", tone: "var(--color-warn)", rank: 1 };
  if (d <= 90) return { label: "Sous 3 mois", tone: "var(--color-wait)", rank: 2 };
  return { label: "Plus tard", tone: "var(--color-ink-3)", rank: 3 };
}

// Mois courant et douze suivants (AAAA-MM-01).
const NEXT = (() => {
  const [y, m] = TODAY.split("-").map(Number);
  return Array.from({ length: 13 }, (_, i) => {
    const d = new Date(y, m - 1 + i, 1);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-01";
  });
})();

// En revenant d'une fiche, on retrouve le mois choisi et la liste dépliée.
const memo: { col: string | null; all: boolean } = { col: null, all: false };

export function Compliance() {
  const [col, setCol] = useState<string | null>(() => (returning() ? memo.col : null));
  const [all, setAll] = useState(() => returning() && memo.all);
  Object.assign(memo, { col, all });

  const docCounts = STATUT_ORDER.map((k) => ({ key: k, n: clients.flatMap((c) => c.docs).filter((d) => d.statut === k).length }));
  const overdue = echeances.filter((e) => e.enRetard);
  const cols = [
    { key: "retard", label: "Retard", short: "R", n: overdue.length, overdue: true },
    ...NEXT.map((m) => ({ key: m.slice(0, 7), label: fmonth(m), short: fmonth(m).charAt(0).toUpperCase(), n: echeances.filter((e) => !e.enRetard && e.date?.slice(0, 7) === m.slice(0, 7)).length, overdue: false })),
  ];
  const max = Math.max(...cols.map((c) => c.n), 1);
  const in90 = echeances.filter((e) => !e.enRetard && e.date && daysBetween(TODAY, e.date) <= 90).length;

  const rows = useMemo(() => {
    const r = echeances.filter((e) => (col === null ? true : col === "retard" ? e.enRetard : !e.enRetard && e.date?.slice(0, 7) === col));
    return r.sort((a, b) => criticity(a).rank - criticity(b).rank || (a.date ?? "").localeCompare(b.date ?? ""));
  }, [col]);
  const shown = all ? rows : rows.slice(0, 8);
  const colLabel = col === null ? "Toutes les échéances" : col === "retard" ? "En retard" : fmonthYear(col + "-01");

  return (
    <div className="flex flex-col gap-10 lg:gap-14">
      <PageHead eyebrow="Réglementaire" title="Conformité">
        <p>
          <span className="num text-ink">{pct(compliance.rate, 0)}</span> des pièces requises sont à jour.{" "}
          <span className="num text-ink">{overdue.length}</span> en retard, <span className="num text-ink">{in90}</span> à renouveler dans les trois mois.
        </p>
      </PageHead>

      <div className="grid grid-cols-1 gap-4 @4xl/page:grid-cols-12 lg:gap-5">
        <Reveal className="@4xl/page:col-span-5">
          <Card className="h-full" coreClassName="flex h-full flex-col gap-8 p-6 sm:flex-row sm:items-center sm:p-8 @4xl/page:flex-col @4xl/page:items-start @5xl/page:flex-row @5xl/page:items-center">
            <Ring value={compliance.rate} size={156} stroke={8} label={pct(compliance.rate, 0) + " des pièces requises à jour"}>
              <div className="text-center">
                <p className="display text-[38px] text-ink">{pct(compliance.rate, 0).replace("\u202f%", "")}<span className="text-[18px] text-ink-3">%</span></p>
                <p className="mt-1 text-[11px] text-ink-3">à jour</p>
              </div>
            </Ring>
            <ul className="flex w-full flex-col gap-3">
              {docCounts.map((d) => {
                const I = STATUT_ICON[d.key];
                return (
                  <li key={d.key} className="flex items-center gap-3">
                    <I size={14} weight="bold" style={{ color: STATUTS[d.key].tone }} aria-hidden="true" />
                    <span className="flex-1 text-[14px] text-ink-2">{STATUTS[d.key].label}</span>
                    <span className="num text-[15px] text-ink">{num(d.n)}</span>
                  </li>
                );
              })}
              <li className="mt-1 border-t border-white/[0.06] pt-3 text-[12.5px] text-ink-3">
                <span className="num">{num(compliance.total)}</span> pièces requises sur {clients.length} foyers
              </li>
            </ul>
          </Card>
        </Reveal>

        <Reveal className="@4xl/page:col-span-7" delay={0.06}>
          <Card className="h-full" coreClassName="flex h-full flex-col p-6 sm:p-8">
            <div className="flex items-baseline justify-between gap-3">
              <Eyebrow as="h2">Échéances sur 12 mois</Eyebrow>
              {col !== null && (
                <button type="button" onClick={() => setCol(null)} className="h-8 rounded-full px-3 text-[12.5px] text-gold hover:bg-white/[0.04]">
                  Tout afficher
                </button>
              )}
            </div>
            <div className="@container mt-8 flex flex-1 items-stretch gap-1 sm:gap-1.5" role="group" aria-label="Échéances par mois, un clic filtre la liste">
              {cols.map((c, i) => {
                const on = col === c.key;
                const dim = col !== null && !on;
                return (
                  <button
                    key={c.key}
                    type="button"
                    aria-pressed={on}
                    aria-label={(c.overdue ? "En retard" : fmonthYear(c.key + "-01")) + " : " + c.n + " " + plural(c.n, "échéance", "échéances")}
                    onClick={() => {
                      setCol(on ? null : c.key);
                      setAll(false);
                    }}
                    className={cx("group flex flex-1 flex-col items-center gap-2 rounded-lg pt-2", c.overdue ? "mr-1.5 min-w-[34px] sm:mr-3" : "min-w-0")}
                  >
                    <span className="num text-[11px] text-ink-3 transition-colors group-hover:text-ink">{c.n || ""}</span>
                    <span className="relative min-h-[150px] w-full flex-1">
                      <motion.span
                        className="absolute inset-x-0 bottom-0 mx-auto block max-w-[26px] rounded-t-[5px] rounded-b-[2px] transition-opacity duration-300"
                        style={{
                          height: `max(3px, ${(c.n / max) * 100}%)`,
                          background: c.overdue ? "var(--color-crit)" : on ? "var(--color-gold)" : "var(--color-gold-deep)",
                          opacity: dim ? 0.25 : c.overdue || on ? 1 : 0.7,
                          transformOrigin: "bottom",
                        }}
                        initial={{ scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{ duration: 0.8, ease: EASE, delay: 0.03 * i }}
                      />
                    </span>
                    <span className={cx("text-[10.5px] whitespace-nowrap", on ? "text-ink" : "text-ink-3", c.overdue ? "" : "capitalize")}>
                      <span className="@md:hidden">{c.overdue ? c.label : c.short}</span>
                      <span className="hidden @md:inline">{c.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>
        </Reveal>
      </div>

      <section aria-labelledby="pieces-title">
        <SectionHead id="pieces-title" title="Par pièce" sub="Part des foyers à jour, pièce par pièce" />
        <Reveal>
          <Card coreClassName="grid grid-cols-1 gap-x-12 gap-y-6 p-6 sm:p-8 md:grid-cols-2">
            {documents.map((d) => {
              const ds = clients.flatMap((c) => c.docs.filter((x) => x.key === d.key));
              const ok = ds.filter((x) => x.statut === "ajour").length;
              return (
                <div key={d.key}>
                  <div className="mb-2.5 flex items-baseline justify-between gap-3">
                    <span className="min-w-0 leading-snug text-[14px] text-ink">{d.label}</span>
                    <span className="num shrink-0 text-[13px] text-ink-2">
                      {pct(ds.length ? ok / ds.length : 1, 0)} <span className="text-ink-3">· {ok} sur {ds.length}</span>
                    </span>
                  </div>
                  <StackBar
                    height={6}
                    label={d.labelLong + " : " + STATUT_ORDER.map((k) => ds.filter((x) => x.statut === k).length + " " + STATUTS[k].label.toLowerCase()).join(", ")}
                    parts={[...STATUT_ORDER].reverse().map((k) => ({ key: k, value: ds.filter((x) => x.statut === k).length, color: k === "ajour" ? "rgb(255 255 255 / 0.16)" : STATUTS[k].tone, label: STATUTS[k].label }))}
                  />
                </div>
              );
            })}
          </Card>
        </Reveal>
      </section>

      <section aria-labelledby="ech-title">
        <SectionHead id="ech-title" title={colLabel} sub={rows.length + " " + plural(rows.length, "échéance", "échéances")} />
        <Card coreClassName="px-2 py-2 sm:px-3">
          <ul className="flex flex-col">
            <AnimatePresence initial={false} mode="popLayout">
              {shown.map((e) => {
                const c = clientById(e.clientId)!;
                const k = criticity(e);
                const left = e.date ? daysBetween(TODAY, e.date) : -1;
                const used = !e.date ? 1 : Math.min(1, Math.max(0, 1 - left / docValidityDays(e.docKey)));
                return (
                  <motion.li
                    key={e.clientId + e.docKey}
                    layout="position"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.35, ease: EASE }}
                    className="border-t border-white/[0.045] first:border-t-0"
                  >
                    <a
                      href={href.client(c.id)}
                      className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-[16px] px-3 py-4 transition-colors hover:bg-white/[0.025] md:grid-cols-[auto_minmax(0,1.3fr)_minmax(0,1fr)_96px_132px_16px] sm:px-4"
                    >
                      <Avatar initials={c.initiales} size={38} className="row-span-2 md:row-span-1" />
                      <div className="min-w-0">
                        <p className="truncate text-[15px] text-ink">{c.nom}</p>
                        <p className="truncate text-[13px] text-ink-3">{e.doc}</p>
                      </div>
                      <div className="hidden md:block" aria-hidden="true">
                        <div className="h-1 w-full max-w-[180px] rounded-full bg-white/[0.05]">
                          <div className="h-full rounded-full" style={{ width: used * 100 + "%", background: k.tone, opacity: k.rank === 3 ? 0.5 : 0.9 }} />
                        </div>
                      </div>
                      <span className="num text-right text-[13px] text-ink-2">{e.date ? fdate(e.date, TODAY) : ""}</span>
                      <span className="col-start-2 inline-flex items-center gap-2 text-[12.5px] text-ink-2 md:col-start-auto">
                        <span className="size-1.5 shrink-0 rounded-full" style={{ background: k.tone }} aria-hidden="true" />
                        {k.label}
                      </span>
                      <CaretRight size={14} className="hidden text-ink-3 transition-transform duration-500 group-hover:translate-x-0.5 md:block" aria-hidden="true" />
                    </a>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
          {rows.length > 8 && (
            <div className="border-t border-white/[0.045] p-2">
              <button type="button" onClick={() => setAll((a) => !a)} className="h-10 w-full rounded-2xl text-[13px] text-ink-2 hover:bg-white/[0.03] hover:text-ink">
                {all ? "Réduire" : "Afficher les " + (rows.length - 8) + " autres"}
              </button>
            </div>
          )}
        </Card>
      </section>
    </div>
  );
}
