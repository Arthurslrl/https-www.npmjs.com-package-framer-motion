/* Boutons en pilule. Le bouton principal porte son icône dans un second cercle
   ("bouton dans le bouton") qui glisse légèrement au survol : une tension
   discrète qui invite au clic sans effet de manche. */
import type { ComponentType, MouseEventHandler, ReactNode } from "react";
import type { IconProps } from "@phosphor-icons/react";
import { cx } from "./primitives";

type Variant = "primary" | "quiet" | "ghost";

const base =
  "group relative inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap select-none " +
  "transition-[background-color,box-shadow,color,transform] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-[0.97] " +
  "disabled:pointer-events-none disabled:opacity-40";

const variants: Record<Variant, string> = {
  primary: "bg-gold text-on-gold hover:bg-[#d4b57c] shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]",
  quiet: "text-ink hairline bg-white/[0.02] hover:bg-white/[0.06]",
  ghost: "text-ink-2 hover:text-ink hover:bg-white/[0.04]",
};

export function Button({
  children,
  variant = "quiet",
  size = "md",
  icon: Icon,
  onClick,
  href,
  className,
  type = "button",
  ...aria
}: {
  children: ReactNode;
  variant?: Variant;
  size?: "sm" | "md";
  icon?: ComponentType<IconProps>;
  onClick?: MouseEventHandler<HTMLElement>;
  href?: string;
  className?: string;
  type?: "button" | "submit";
  "aria-label"?: string;
  "aria-describedby"?: string;
}) {
  const sz = size === "sm" ? "h-9 text-[13px] " + (Icon ? "pl-3.5 pr-1" : "px-3.5") : "h-11 text-[14px] " + (Icon ? "pl-5 pr-1.5" : "px-5");
  const ring = size === "sm" ? "size-7" : "size-8";
  const iconWrap = Icon ? (
    <span
      aria-hidden="true"
      className={cx(
        "grid place-items-center rounded-full transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:-translate-y-px group-hover:scale-105",
        ring,
        variant === "primary" ? "bg-on-gold/10" : "bg-white/[0.06]",
      )}
    >
      <Icon size={size === "sm" ? 14 : 15} weight="regular" />
    </span>
  ) : null;
  const cls = cx(base, variants[variant], sz, className);
  if (href)
    return (
      <a href={href} className={cls} onClick={onClick} {...aria}>
        {children}
        {iconWrap}
      </a>
    );
  return (
    <button type={type} className={cls} onClick={onClick} {...aria}>
      {children}
      {iconWrap}
    </button>
  );
}

export function IconButton({ label, icon: Icon, onClick, className, href }: { label: string; icon: ComponentType<IconProps>; onClick?: MouseEventHandler<HTMLElement>; className?: string; href?: string }) {
  const cls = cx(
    "inline-grid size-10 shrink-0 place-items-center rounded-full text-ink-2 hairline bg-white/[0.02] transition-colors duration-300 hover:bg-white/[0.06] hover:text-ink active:scale-[0.96]",
    className,
  );
  if (href)
    return (
      <a href={href} className={cls} aria-label={label} title={label}>
        <Icon size={18} weight="light" aria-hidden="true" />
      </a>
    );
  return (
    <button type="button" className={cls} aria-label={label} title={label} onClick={onClick}>
      <Icon size={18} weight="light" aria-hidden="true" />
    </button>
  );
}
