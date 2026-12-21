/* Coque de l'application.
   Ordinateur (≥ 1024 px) : barre latérale fine et aérée, contenu en grille "bento".
   Mobile : en-tête minimal qui défile avec la page, navigation à 6 onglets en bas,
   en verre dépoli (seul élément flouté, car fixe). */
import { motion } from "framer-motion";
import type { ComponentType, ReactNode } from "react";
import { ChartPieSlice, DotsThreeCircle, Lightbulb, ShieldCheck, Sparkle, SunHorizon, UsersThree, type IconProps } from "@phosphor-icons/react";
import { href } from "../../lib/router";
import { EASE } from "../../lib/motion";
import { cabinet, utilisateur } from "../../data/model";
import { Avatar, cx } from "../ui/primitives";
import { useStore } from "../../lib/store";
import { shortcutLabel, useAssistant } from "../../lib/assistant/useAssistant";
import { SparkBadge } from "../assistant/AssistantPanel";
import orbeLogo from "../../assets/brand/orbe-logo.svg";
import orbeSymbol from "../../assets/brand/orbe-symbol.svg";

type NavItem = { key: string; label: string; short?: string; icon: ComponentType<IconProps>; href?: string };

export const NAV: NavItem[] = [
  { key: "today", label: "Aujourd'hui", icon: SunHorizon, href: href.today },
  { key: "clients", label: "Clients", icon: UsersThree, href: href.clients },
  { key: "wealth", label: "Patrimoine", icon: ChartPieSlice, href: href.wealth },
  { key: "compliance", label: "Conformité", icon: ShieldCheck, href: href.compliance },
  { key: "insights", label: "Insights", icon: Lightbulb, href: href.insights },
  { key: "more", label: "Plus", icon: DotsThreeCircle },
];

/** Marque ORBE : fichiers SVG du pack de marque, affichés tels quels (ratio d'origine, sans filtre ni effet).
    Logo complet dans la barre latérale, symbole seul dans l'en-tête mobile. */
export function Logo({ compact }: { compact?: boolean }) {
  return (
    <a href={href.today} className="inline-flex shrink-0 items-center rounded-lg" aria-label="ORBE, accueil">
      {compact ? (
        <img src={orbeSymbol} alt="" width={32} height={32} className="size-8" draggable={false} />
      ) : (
        <img src={orbeLogo} alt="" width={120} height={36} className="h-9 w-auto" draggable={false} />
      )}
    </a>
  );
}

/** Accès à l'assistant dans la barre latérale : visible sans être criard. */
function AskButton() {
  const { openAssistant } = useAssistant();
  return (
    <button
      type="button"
      onClick={() => openAssistant()}
      aria-haspopup="dialog"
      aria-keyshortcuts="Control+K Meta+K"
      className="group flex w-full items-center gap-3 rounded-2xl bg-white/[0.02] py-2.5 pr-3 pl-2.5 text-left shadow-[inset_0_0_0_1px_rgb(201_168_108/0.16)] transition-[background-color,box-shadow] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-white/[0.045] hover:shadow-[inset_0_0_0_1px_rgb(201_168_108/0.34)]"
    >
      <SparkBadge size={34} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] text-ink">Demander à <span translate="no">ORBE</span></span>
        <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-ink-3">
          Assistant IA
          <kbd className="rounded-[5px] px-1 font-sans text-[10.5px] leading-4 text-ink-3 hairline">{shortcutLabel()}</kbd>
        </span>
      </span>
    </button>
  );
}

export function Sidebar({ active, lateDot }: { active: string; lateDot: boolean }) {
  const { setMoreOpen } = useStore();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col px-5 py-7 lg:flex" aria-label="Navigation principale">
      <div className="px-2">
        <Logo />
      </div>
      <nav className="mt-12" aria-label="Sections">
        <p className="eyebrow mb-3 px-3">Cabinet</p>
        <ul className="flex flex-col gap-1">
          {NAV.map((it) => {
            const on = it.key === active;
            const Icon = it.icon;
            const inner = (
              <>
                {on && <motion.span layoutId="side-pill" className="absolute inset-0 rounded-2xl bg-white/[0.045] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]" transition={{ duration: 0.55, ease: EASE }} />}
                <Icon size={20} weight={on ? "regular" : "light"} className={cx("relative transition-colors", on ? "text-gold" : "text-ink-3 group-hover:text-ink-2")} aria-hidden="true" />
                <span className={cx("relative text-[14px] transition-colors", on ? "text-ink" : "text-ink-2 group-hover:text-ink")}>{it.label}</span>
                {it.key === "today" && lateDot && <span className="relative ml-auto size-1.5 rounded-full bg-gold" aria-hidden="true" />}
              </>
            );
            const cls = "group relative flex h-11 w-full items-center gap-3.5 rounded-2xl px-3 text-left";
            return (
              <li key={it.key}>
                {it.href ? (
                  <a href={it.href} className={cls} aria-current={on ? "page" : undefined}>
                    {inner}
                  </a>
                ) : (
                  <button type="button" className={cls} onClick={() => setMoreOpen(true)} aria-haspopup="dialog">
                    {inner}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-8">
        <AskButton />
      </div>

      <div className="mt-auto">
        <div className="flex items-center gap-3 rounded-2xl px-3 py-3 hairline bg-white/[0.015]">
          <Avatar initials={utilisateur.initiales} size={36} />
          <div className="min-w-0">
            <p className="truncate text-[13.5px] text-ink">
              {utilisateur.prenom} {utilisateur.nom}
            </p>
            <p className="truncate text-[12px] text-ink-3">{cabinet.nom}</p>
          </div>
        </div>
        <p className="mt-4 px-3 text-[11.5px] leading-relaxed text-ink-3">Démonstration, données fictives.</p>
      </div>
    </aside>
  );
}

export function BottomNav({ active, lateDot }: { active: string; lateDot: boolean }) {
  const { setMoreOpen } = useStore();
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.06] bg-[#0c0c0d]/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 lg:hidden"
    >
      {/* Sous 380 px, six colonnes égales coupent les mots longs : chaque onglet prend alors la largeur de son libellé. */}
      <ul className="mx-auto grid h-[68px] max-w-[560px] grid-cols-6 px-1 max-[379px]:flex max-[379px]:[&>li]:flex-auto">
        {NAV.map((it) => {
          const on = it.key === active;
          const Icon = it.icon;
          const inner = (
            <>
              {on && <motion.span layoutId="tab-line" className="absolute top-0 h-[2px] w-6 rounded-full bg-gold" transition={{ duration: 0.5, ease: EASE }} />}
              <span className="relative">
                <Icon size={23} weight={on ? "regular" : "light"} className={on ? "text-gold" : "text-ink-3"} aria-hidden="true" />
                {it.key === "today" && lateDot && <span className="absolute -top-0.5 -right-1 size-1.5 rounded-full bg-gold" aria-hidden="true" />}
              </span>
              <span className={cx("max-w-full truncate text-[10.5px] tracking-[0.01em]", on ? "text-ink" : "text-ink-3")}>{it.label}</span>
            </>
          );
          const cls = "relative flex h-full w-full flex-col items-center justify-center gap-1 px-0.5 active:opacity-70";
          return (
            <li key={it.key} className="min-w-0">
              {it.href ? (
                <a href={it.href} className={cls} aria-current={on ? "page" : undefined}>
                  {inner}
                </a>
              ) : (
                <button type="button" className={cls} onClick={() => setMoreOpen(true)} aria-haspopup="dialog">
                  {inner}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function MobileHeader() {
  const { openAssistant } = useAssistant();
  return (
    <header className="flex items-center justify-between px-5 pt-[max(1.25rem,env(safe-area-inset-top))] lg:hidden">
      <Logo compact />
      <span className="flex items-center gap-2.5 text-[12px] text-ink-3">
        <button
          type="button"
          onClick={() => openAssistant()}
          aria-haspopup="dialog"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-white/[0.03] pr-4 pl-3 text-[13.5px] text-ink shadow-[inset_0_0_0_1px_rgb(201_168_108/0.22)] active:scale-[0.97]"
        >
          <Sparkle size={16} weight="fill" className="text-gold" aria-hidden="true" />
          Demander
        </button>
        <Avatar initials={utilisateur.initiales} size={34} />
      </span>
    </header>
  );
}

/** En-tête de page : sur-titre, grand titre, phrase de synthèse. */
export function PageHead({ eyebrow, title, children, aside }: { eyebrow?: ReactNode; title: ReactNode; children?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-4 first-letter:uppercase">{eyebrow}</p>}
        <h1 id="page-title" tabIndex={-1} className="opsz-32 text-[34px] leading-[1.05] font-light tracking-[-0.035em] text-ink outline-none sm:text-[44px]">
          {title}
        </h1>
        {children && <div className="mt-4 max-w-[44rem] text-pretty text-[15.5px] leading-relaxed text-ink-2 sm:text-[17px]">{children}</div>}
      </div>
      {aside && <div className="shrink-0">{aside}</div>}
    </header>
  );
}

/** Titre de section, sobre : sur-titre + lien éventuel à droite. */
export function SectionHead({ title, id, action, sub }: { title: string; id?: string; action?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div>
        <h2 id={id} className="opsz-20 text-[19px] font-normal tracking-[-0.015em] text-ink sm:text-[21px]">
          {title}
        </h2>
        {sub && <p className="mt-1 text-[13.5px] text-ink-3">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
