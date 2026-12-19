/* Carte KPI : un chiffre, un visuel qui le raconte, une ligne de contexte au plus.
   Le visuel est obligatoire : un KPI sans forme n'est qu'un nombre de plus. */
import type { ReactNode } from "react";
import { Card, cx } from "./ui/primitives";

export function KpiCard({ eyebrow, value, visual, foot, className, href }: { eyebrow: string; value: ReactNode; visual?: ReactNode; foot?: ReactNode; className?: string; href?: string }) {
  const body = (
    <div className="flex h-full flex-col gap-5 p-5 sm:p-6">
      <p className="eyebrow">{eyebrow}</p>
      {/* Le visuel passe sous le chiffre si la carte est trop étroite : jamais de chevauchement. */}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="shrink-0">{value}</div>
        {visual}
      </div>
      {foot && <div className="mt-auto text-[13px] text-ink-3">{foot}</div>}
    </div>
  );
  return (
    <Card className={cx("h-full", className)} coreClassName={href ? "transition-colors duration-500 hover:bg-[#18181a]" : undefined}>
      {href ? (
        <a href={href} className="block h-full rounded-[var(--radius-core)]">
          {body}
        </a>
      ) : (
        body
      )}
    </Card>
  );
}
