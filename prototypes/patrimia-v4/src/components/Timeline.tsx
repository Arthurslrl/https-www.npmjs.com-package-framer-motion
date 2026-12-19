/* Frise d'événements, légère : un fil, des points, une ligne par événement.
   Le rendez-vous à venir est mis en tête, en or. */
import type { ComponentType } from "react";
import { CalendarBlank, Envelope, FileText, Handshake, Note, Phone, Swap, type IconProps } from "@phosphor-icons/react";
import { TODAY, type EventKind, type Evenement } from "../data/model";
import { fdate } from "../lib/format";
import { cx } from "./ui/primitives";

const KIND: Record<EventKind, { icon: ComponentType<IconProps>; label: string }> = {
  conformite: { icon: FileText, label: "Conformité" },
  operation: { icon: Swap, label: "Opération" },
  mail: { icon: Envelope, label: "Mail" },
  rdv: { icon: CalendarBlank, label: "Rendez-vous" },
  appel: { icon: Phone, label: "Appel" },
  note: { icon: Note, label: "Note" },
  entree: { icon: Handshake, label: "Entrée en relation" },
};

export function Timeline({ events, upcoming, limit = 7 }: { events: Evenement[]; upcoming?: { date: string; objet: string } | null; limit?: number }) {
  const items = events.slice(0, limit);
  return (
    <ol className="relative">
      <span aria-hidden="true" className="absolute top-3 bottom-3 left-[15px] w-px bg-[linear-gradient(180deg,rgb(255_255_255/0.12),rgb(255_255_255/0.03))]" />
      {upcoming && (
        <li className="relative flex gap-4 pb-6">
          <span className="relative z-10 grid size-8 shrink-0 place-items-center rounded-full bg-[#1f1b14] shadow-[inset_0_0_0_1px_rgb(201_168_108/0.4)]">
            <CalendarBlank size={14} className="text-gold" aria-hidden="true" />
          </span>
          <div className="min-w-0 pt-1">
            <p className="text-[12px] text-gold">À venir · {fdate(upcoming.date, TODAY)}</p>
            <p className="mt-0.5 text-[14.5px] text-ink">{upcoming.objet}</p>
          </div>
        </li>
      )}
      {items.map((e, i) => {
        const k = KIND[e.kind] ?? KIND.note;
        const Icon = k.icon;
        return (
          <li key={e.date + e.title + i} className={cx("relative flex gap-4", i < items.length - 1 && "pb-5")}>
            <span className="relative z-10 grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.07)]">
              <Icon size={14} className="text-ink-3" aria-hidden="true" />
            </span>
            <div className="min-w-0 pt-1">
              <p className="num text-[12px] text-ink-3">
                <span className="sr-only">{k.label}, </span>
                {fdate(e.date, TODAY)}
              </p>
              <p className="mt-0.5 text-[14.5px] text-ink">{e.title}</p>
              {e.detail && <p className="mt-0.5 line-clamp-2 text-[13px] leading-relaxed text-ink-3">{e.detail}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
