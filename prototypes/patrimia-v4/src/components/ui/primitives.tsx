/* Primitives visuelles : carte à double cadre, sur-titre, avatar, pastille de statut.
   Elles portent l'essentiel de la "matière" de l'interface ; les écrans ne font
   que les composer. */
import type { ComponentType, ReactNode } from "react";
import { CheckCircle, ClockCountdown, PaperPlaneTilt, WarningCircle, type IconProps } from "@phosphor-icons/react";
import { STATUTS, type StatutKey } from "../../data/model";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** Carte "double cadre" : coque translucide + cœur au rayon concentrique. */
export function Card({ children, className, coreClassName, as: As = "div", ...rest }: {
  children: ReactNode;
  className?: string;
  coreClassName?: string;
  as?: "div" | "section" | "article" | "li";
  "aria-labelledby"?: string;
  "aria-label"?: string;
}) {
  return (
    <As className={cx("bezel", className)} {...rest}>
      <div className={cx("core h-full", coreClassName)}>{children}</div>
    </As>
  );
}

/** Sur-titre. Quand il nomme une carte, le passer en h2 ou h3 : même dessin, mais la page
    garde un plan lisible par les lecteurs d'écran et les moteurs de recherche. */
export function Eyebrow({ children, className, id, as: As = "p" }: { children: ReactNode; className?: string; id?: string; as?: "p" | "h2" | "h3" }) {
  return (
    <As className={cx("eyebrow", className)} id={id}>
      {children}
    </As>
  );
}

/** Petite étiquette "historique simulé" : elle voyage avec le graphique, pas dans une note à part. */
export function SimTag({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] whitespace-nowrap text-ink-3 hairline", className)}>
      <span aria-hidden="true" className="size-1 rounded-full bg-ink-3" />
      Historique simulé
    </span>
  );
}

export function Avatar({ initials, size = 40, tone, className }: { initials: string; size?: number; tone?: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx("relative inline-grid shrink-0 place-items-center rounded-full font-medium text-ink-2 select-none", className)}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.34),
        letterSpacing: "0.02em",
        background: "linear-gradient(160deg, #2a2a2d 0%, #19191b 100%)",
        boxShadow: tone
          ? `inset 0 0 0 1px rgb(255 255 255 / 0.06), 0 0 0 2px var(--color-bg), 0 0 0 3px ${tone}`
          : "inset 0 0 0 1px rgb(255 255 255 / 0.07)",
      }}
    >
      {initials}
    </span>
  );
}

export const STATUT_ICON: Record<StatutKey, ComponentType<IconProps>> = {
  regulariser: WarningCircle,
  renouveler: ClockCountdown,
  client: PaperPlaneTilt,
  ajour: CheckCircle,
};

/** Pastille de statut : icône teintée + libellé. Jamais la couleur seule. */
export function StatusPill({ statut, className, compact }: { statut: StatutKey; className?: string; compact?: boolean }) {
  const m = STATUTS[statut];
  const Icon = STATUT_ICON[statut];
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full font-medium whitespace-nowrap text-ink-2",
        compact ? "h-6 px-2 text-[11.5px]" : "h-7 px-2.5 text-[12px]",
        className,
      )}
      style={{
        background: `color-mix(in oklab, ${m.tone} 10%, transparent)`,
        boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${m.tone} 22%, transparent)`,
      }}
    >
      <Icon weight="bold" size={compact ? 12 : 13} style={{ color: m.tone }} aria-hidden="true" />
      {m.label}
    </span>
  );
}

/** Variation sur la période : flèche + pourcentage, émeraude ou corail. */
export function Delta({ value, label, className }: { value: number; label?: string; className?: string }) {
  const up = value >= 0;
  const txt = (up ? "+" : "−") + new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Math.abs(value) * 100) + "\u202f%";
  return (
    <span className={cx("inline-flex items-center gap-1 num text-[13px] font-medium", className)} style={{ color: up ? "var(--color-ok)" : "var(--color-crit)" }}>
      <svg width="9" height="9" viewBox="0 0 10 10" aria-hidden="true" style={{ transform: up ? "none" : "rotate(180deg)" }}>
        <path d="M5 1.5 8.5 7h-7z" fill="currentColor" />
      </svg>
      <span>{txt}</span>
      {label && <span className="font-normal text-ink-3">{label}</span>}
    </span>
  );
}

/** Montant héros : partie entière lumineuse, décimales et unité en retrait. */
export function BigMoney({ parts, className, size = "xl" }: { parts: { main: string; tail: string; unit: string }; className?: string; size?: "md" | "lg" | "xl" | "2xl" }) {
  const sz = { md: "text-[28px]", lg: "text-[36px]", xl: "text-[44px] sm:text-[52px]", "2xl": "text-[48px] sm:text-[64px]" }[size];
  return (
    <span className={cx("display text-ink", sz, className)}>
      {parts.main}
      {parts.tail && <span className="text-ink-2">{parts.tail}</span>}
      <span className="ml-[0.12em] text-[0.5em] font-normal tracking-normal text-ink-3">{parts.unit}</span>
    </span>
  );
}
