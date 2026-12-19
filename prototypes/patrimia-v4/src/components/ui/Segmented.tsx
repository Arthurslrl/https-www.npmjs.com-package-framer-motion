/* Sélecteur segmenté. L'indicateur glisse d'une option à l'autre (layoutId)
   au lieu de clignoter : on suit le geste. Boutons à état aria-pressed. */
import { motion } from "framer-motion";
import { useId, type ComponentType } from "react";
import type { IconProps } from "@phosphor-icons/react";
import { cx } from "./primitives";
import { EASE } from "../../lib/motion";

export type SegOption<K extends string> = { key: K; label: string; count?: number; icon?: ComponentType<IconProps> };

export function Segmented<K extends string>({
  options,
  value,
  onChange,
  label,
  className,
  size = "md",
  iconOnly,
}: {
  options: SegOption<K>[];
  value: K;
  onChange: (k: K) => void;
  label: string;
  className?: string;
  size?: "sm" | "md";
  iconOnly?: boolean;
}) {
  const id = useId();
  return (
    <div role="group" aria-label={label} className={cx("relative inline-flex shrink-0 items-center gap-0.5 rounded-full bg-white/[0.025] p-1 hairline", className)}>
      {options.map((o) => {
        const active = o.key === value;
        const Icon = o.icon;
        return (
          <button
            key={o.key}
            type="button"
            aria-pressed={active}
            aria-label={iconOnly ? o.label : undefined}
            title={iconOnly ? o.label : undefined}
            onClick={() => onChange(o.key)}
            className={cx(
              "relative inline-flex items-center justify-center gap-1.5 rounded-full font-medium whitespace-nowrap transition-colors duration-300",
              // Bouton icône : carré sans marge interne ; sinon pastille texte.
              iconOnly
                ? size === "sm" ? "size-8 text-[12.5px]" : "size-9 text-[13px]"
                : size === "sm" ? "h-8 px-3 text-[12.5px]" : "h-9 px-3.5 text-[13px]",
              active ? "text-ink" : "text-ink-3 hover:text-ink-2",
            )}
          >
            {active && (
              <motion.span
                layoutId={"seg-" + id}
                className="absolute inset-0 rounded-full bg-white/[0.07] shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]"
                transition={{ duration: 0.5, ease: EASE }}
              />
            )}
            {Icon && <Icon size={iconOnly ? 18 : 16} weight={active ? "regular" : "light"} className="relative shrink-0" aria-hidden="true" />}
            {!iconOnly && <span className="relative">{o.label}</span>}
            {o.count !== undefined && !iconOnly && <span className={cx("relative num text-[11.5px]", active ? "text-gold" : "text-ink-3")}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
