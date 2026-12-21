/* Carte de priorité : qui, quoi, une action. Rien d'autre.
   Le type se lit à l'icône teintée, l'état du dossier au code-barres,
   et l'action principale est un seul bouton. Les actions sont simulées. */
import type { ComponentType } from "react";
import { ArrowUpRight, CalendarBlank, CalendarX, Coins, ShieldWarning, Signpost, WarningCircle, type IconProps } from "@phosphor-icons/react";
import { actionLabel, clientById, isLifeEvent, lifeEventTitle, STATUTS, TODAY, type Signal } from "../data/model";
import { relative } from "../lib/format";
import { href } from "../lib/router";
import { useStore } from "../lib/store";
import { Button } from "./ui/Button";
import { Avatar, Card } from "./ui/primitives";
import { DocStrip } from "./DocStrip";

type Meta = { label: string; icon: ComponentType<IconProps>; tone: string };

export function signalMeta(s: Signal): Meta {
  if (isLifeEvent(s)) return { label: "Événement de vie", icon: Signpost, tone: "var(--color-gold)" };
  if (s.type === "echeance") return { label: s.horizon === "retard" ? "Dossier en retard" : "Pièces à renouveler", icon: WarningCircle, tone: s.horizon === "retard" ? "var(--color-crit)" : "var(--color-warn)" };
  if (s.type === "evenement" && s.titre.startsWith("Bilan")) return { label: "Bilan dépassé", icon: CalendarX, tone: "var(--color-warn)" };
  if (s.type === "evenement" && s.titre.startsWith("Rendez-vous")) return { label: "Rendez-vous", icon: CalendarBlank, tone: "var(--color-wait)" };
  if (s.type === "evenement") return { label: "Échéance fiscale", icon: CalendarBlank, tone: "var(--color-wait)" };
  if (s.type === "risque") return { label: "Risque", icon: ShieldWarning, tone: "var(--color-warn)" };
  return { label: "Opportunité", icon: Coins, tone: "var(--color-ok)" };
}

/** Une ligne, pas plus. */
export function signalLine(s: Signal): { title: string; sub: string } {
  if (isLifeEvent(s)) {
    const { title, rest } = lifeEventTitle(s);
    return { title, sub: rest };
  }
  if (s.type === "echeance") {
    const n = (s.detail.match(/Expiré : ([^.]*)/)?.[1] ?? "").split(",").filter(Boolean).length;
    const r = (s.detail.match(/renouveler : ([^.]*)/)?.[1] ?? "").split(",").filter(Boolean).length;
    const bits = [n ? n + (n > 1 ? " pièces expirées" : " pièce expirée") : "", r ? r + " à renouveler" : ""].filter(Boolean);
    return { title: bits.join(", ") || s.titre, sub: s.echeance ? "En retard " + relative(s.echeance, TODAY).replace("il y a ", "depuis ") : "" };
  }
  if (s.titre.startsWith("Bilan")) return { title: "Bilan annuel à planifier", sub: s.detail.replace(/^Dernier rendez-vous le /, "Dernier point le ") };
  if (s.titre.startsWith("Rendez-vous")) return { title: s.detail.split(",")[0], sub: s.echeance ? relative(s.echeance, TODAY).replace(/^d/, "D") : "" };
  return { title: s.titre, sub: s.detail };
}

export function PriorityCard({ s }: { s: Signal }) {
  const { handle } = useStore();
  const c = clientById(s.clientId);
  if (!c) return null;
  const m = signalMeta(s);
  const Icon = m.icon;
  const line = signalLine(s);
  const act = actionLabel(s);
  return (
    <Card as="article" className="h-full" coreClassName="flex h-full flex-col p-5 sm:p-6" aria-label={m.label + ", " + c.nom}>
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-[12px] text-ink-3">
          <span className="grid size-6 place-items-center rounded-full" style={{ background: `color-mix(in oklab, ${m.tone} 13%, transparent)` }}>
            <Icon size={13} weight="bold" style={{ color: m.tone }} aria-hidden="true" />
          </span>
          {m.label}
        </span>
        <a
          href={href.client(c.id)}
          className="-mr-2 grid size-9 place-items-center rounded-full text-ink-3 transition-colors hover:bg-white/[0.05] hover:text-ink"
          aria-label={"Ouvrir la fiche de " + c.nom}
          title="Ouvrir la fiche"
        >
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>

      <div className="mt-6 flex items-center gap-3.5">
        <Avatar initials={c.initiales} size={44} tone={STATUTS[c.statut].tone} />
        <div className="min-w-0">
          <h3 className="truncate text-[17px] font-normal tracking-[-0.01em] text-ink">{c.nom}</h3>
          <p className="mt-0.5 line-clamp-2 text-[14px] leading-snug text-ink-2">{line.title}</p>
        </div>
      </div>

      {s.type === "echeance" ? <DocStrip docs={c.docs} className="mt-5" /> : null}
      {line.sub && <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-ink-3">{line.sub}</p>}

      <div className="mt-auto flex items-center gap-2 pt-6">
        <Button size="sm" variant="quiet" icon={ArrowUpRight} onClick={() => handle(s.id, act + " : action simulée pour " + c.prenom)}>
          {act}
        </Button>
      </div>
    </Card>
  );
}
