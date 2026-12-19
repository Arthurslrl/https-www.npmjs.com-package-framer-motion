/* "Code-barres" du dossier : un segment par pièce requise, teinté selon son état.
   On voit d'un coup d'œil qu'un dossier a trois trous, sans lire la liste.
   Le détail reste disponible au survol et pour les lecteurs d'écran. */
import { STATUTS, STATUT_ORDER, type Doc } from "../data/model";
import { cx } from "./ui/primitives";

export function docSummary(docs: Doc[]): string {
  const parts = STATUT_ORDER.map((k) => ({ k, n: docs.filter((d) => d.statut === k).length })).filter((x) => x.n > 0);
  return parts.map((x) => x.n + " " + STATUTS[x.k].label.toLowerCase()).join(", ");
}

export function DocStrip({ docs, className, height = 6 }: { docs: Doc[]; className?: string; height?: number }) {
  const ordered = [...docs].sort((a, b) => STATUTS[a.statut].rank - STATUTS[b.statut].rank);
  return (
    <div role="img" aria-label={"Pièces du dossier : " + docSummary(docs)} className={cx("flex gap-[3px]", className)}>
      {ordered.map((d) => (
        <span
          key={d.key}
          title={d.label + " : " + d.texte}
          className="flex-1 rounded-full"
          style={{
            height,
            background: d.statut === "ajour" ? "rgb(255 255 255 / 0.13)" : STATUTS[d.statut].tone,
            opacity: d.statut === "ajour" ? 1 : 0.9,
          }}
        />
      ))}
    </div>
  );
}
