/* État de démonstration.
   Les actions (envoyer au client, planifier, mettre à jour la fiche) sont SIMULÉES :
   elles marquent la priorité comme traitée dans ce navigateur, rien n'est envoyé.
   Chaque confirmation le dit, et propose d'annuler. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

const KEY = "patrimia-v4-demo";

type Toast = { id: number; text: string; undo?: () => void };

interface Store {
  handled: Set<string>;
  handle: (id: string, text: string) => void;
  restore: (id: string) => void;
  reset: () => void;
  toast: Toast | null;
  notify: (text: string, undo?: () => void) => void;
  dismissToast: () => void;
  moreOpen: boolean;
  setMoreOpen: (v: boolean) => void;
}

const Ctx = createContext<Store | null>(null);

function loadHandled(): Set<string> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return new Set(Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [handled, setHandled] = useState<Set<string>>(loadHandled);
  const [toast, setToast] = useState<Toast | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify([...handled]));
    } catch {
      /* stockage indisponible (navigation privée) : la démo reste utilisable */
    }
  }, [handled]);

  const notify = useCallback((text: string, undo?: () => void) => {
    seq.current += 1;
    setToast({ id: seq.current, text, undo });
  }, []);

  const restore = useCallback((id: string) => {
    setHandled((h) => {
      const n = new Set(h);
      n.delete(id);
      return n;
    });
  }, []);

  const handle = useCallback(
    (id: string, text: string) => {
      setHandled((h) => new Set(h).add(id));
      notify(text, () => restore(id));
    },
    [notify, restore],
  );

  const reset = useCallback(() => {
    setHandled(new Set());
    notify("Démo réinitialisée");
  }, [notify]);

  const value = useMemo(
    () => ({ handled, handle, restore, reset, toast, notify, dismissToast: () => setToast(null), moreOpen, setMoreOpen }),
    [handled, handle, restore, reset, toast, notify, moreOpen],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore hors de StoreProvider");
  return s;
}
