/* Feuille (dialog natif : piège du focus, Échap et retour du focus gérés par le
   navigateur) et toast de confirmation. Le flou n'est appliqué qu'à ces calques fixes. */
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "@phosphor-icons/react";
import { EASE } from "../../lib/motion";
import { useStore } from "../../lib/store";

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) setMounted(true);
  }, [open]);
  useEffect(() => {
    const d = ref.current;
    if (mounted && open && d && !d.open) d.showModal();
  }, [mounted, open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-transparent"
      style={{ display: mounted ? "block" : "none" }}
    >
      <AnimatePresence
        onExitComplete={() => {
          ref.current?.close();
          setMounted(false);
        }}
      >
        {open && (
          <motion.div key="scrim" className="absolute inset-0 bg-black/55 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: EASE }} onClick={onClose} />
        )}
        {open && (
          <motion.div
            key="panel"
            className="absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-[28px] bg-[#111112]/95 px-6 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] shadow-[inset_0_1px_0_rgb(255_255_255/0.07)] sm:inset-y-3 sm:right-3 sm:left-auto sm:max-h-none sm:w-[420px] sm:rounded-[28px] sm:px-8 sm:pt-8"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <div aria-hidden="true" className="mx-auto mb-5 h-1 w-10 rounded-full bg-white/15 sm:hidden" />
            <div className="mb-6 flex items-center justify-between">
              <h2 className="opsz-20 text-[20px] font-medium tracking-[-0.01em]">{title}</h2>
              <button type="button" onClick={onClose} aria-label="Fermer" className="grid size-10 place-items-center rounded-full text-ink-2 hairline hover:bg-white/[0.06] hover:text-ink">
                <X size={18} weight="light" aria-hidden="true" />
              </button>
            </div>
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </dialog>
  );
}

export function Toast() {
  const { toast, dismissToast } = useStore();
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(dismissToast, 5200);
    return () => clearTimeout(t);
  }, [toast, dismissToast]);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(84px+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 lg:bottom-8 lg:pl-[248px]">
      <AnimatePresence mode="popLayout">
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="pointer-events-auto flex max-w-[460px] items-center gap-3 rounded-full bg-[#1d1d1f]/90 py-2 pr-2 pl-5 text-[13.5px] text-ink shadow-[0_24px_60px_-24px_rgb(0_0_0/0.9),inset_0_0_0_1px_rgb(255_255_255/0.08)] backdrop-blur-xl"
          >
            <span className="min-w-0">{toast.text}</span>
            {toast.undo && (
              <button
                type="button"
                onClick={() => {
                  toast.undo?.();
                  dismissToast();
                }}
                className="h-8 shrink-0 rounded-full px-3.5 text-[13px] font-medium text-gold hover:bg-white/[0.06]"
              >
                Annuler
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
