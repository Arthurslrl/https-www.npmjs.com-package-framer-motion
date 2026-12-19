/* État de l'assistant : ouverture du panneau, conversation, foyer en contexte.
   La conversation reste en mémoire pendant la navigation, et disparaît au
   rechargement de la page : rien n'est stocké dans le navigateur. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cabinet, clientById, TODAY, utilisateur } from "../../data/model";
import { parse } from "../router";
import { useStore } from "../store";
import { ask, AssistantError, detectProvider, type ErrorCode, type Provider, type Turn } from "./engine";

export interface Msg {
  id: number;
  role: "user" | "assistant";
  text: string;
  state: "pending" | "done" | "error" | "stopped";
  steps: string[];
  error?: ErrorCode;
}

export type Foyer = { id: string; nom: string; prenom: string };

interface AssistantState {
  open: boolean;
  messages: Msg[];
  busy: boolean;
  foyer: Foyer | null;
  provider: Provider | null;
  openAssistant: (o?: { foyerId?: string | null; question?: string }) => void;
  close: () => void;
  send: (text: string) => void;
  retry: () => void;
  stop: () => void;
  reset: () => void;
  clearFoyer: () => void;
}

const Ctx = createContext<AssistantState | null>(null);

function foyerOf(id: string | null | undefined): Foyer | null {
  const c = clientById(id);
  return c ? { id: c.id, nom: c.nom, prenom: c.prenom } : null;
}

/** Les échanges réussis seulement : une question restée sans réponse n'est pas renvoyée. */
function historyOf(messages: Msg[]): Turn[] {
  const out: Turn[] = [];
  for (let i = 0; i < messages.length - 1; i++) {
    const q = messages[i];
    const a = messages[i + 1];
    if (q.role === "user" && a.role === "assistant" && a.text && (a.state === "done" || a.state === "stopped")) {
      out.push({ role: "user", text: q.text }, { role: "assistant", text: a.text });
    }
  }
  return out;
}

export function AssistantProvider({ children }: { children: ReactNode }) {
  const { handled } = useStore();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [foyer, setFoyer] = useState<Foyer | null>(null);
  const [provider, setProvider] = useState<Provider | null>(null);
  const seq = useRef(0);
  const ctrl = useRef<AbortController | null>(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const handledRef = useRef(handled);
  handledRef.current = handled;
  const foyerRef = useRef(foyer);
  foyerRef.current = foyer;

  const busy = messages.some((m) => m.state === "pending");

  const patch = useCallback((id: number, p: Partial<Msg> | ((m: Msg) => Partial<Msg>)) => {
    setMessages((ms) => ms.map((m) => (m.id === id ? { ...m, ...(typeof p === "function" ? p(m) : p) } : m)));
  }, []);

  const send = useCallback(
    (raw: string) => {
      const text = raw.trim();
      if (!text || messagesRef.current.some((m) => m.state === "pending")) return;
      const history = historyOf(messagesRef.current);
      const qid = ++seq.current;
      const aid = ++seq.current;
      setMessages((ms) => [...ms, { id: qid, role: "user", text, state: "done", steps: [] }, { id: aid, role: "assistant", text: "", state: "pending", steps: [] }]);
      const ac = new AbortController();
      ctrl.current = ac;
      const f = foyerRef.current;
      ask(history, text, {
        context: { date: TODAY, cabinet: cabinet.nom, prenom: utilisateur.prenom, role: utilisateur.role, foyerId: f?.id ?? null, foyerNom: f?.nom ?? null },
        handled: handledRef.current,
        signal: ac.signal,
        onActivity: (label) => patch(aid, (m) => ({ steps: m.steps.includes(label) ? m.steps : [...m.steps, label] })),
        onText: (t) => patch(aid, { text: t }),
      })
        .then((r) => patch(aid, { text: r.text, state: "done" }))
        .catch((e) => {
          const code: ErrorCode = e instanceof AssistantError ? e.code : "unknown";
          if (code === "aborted") patch(aid, (m) => ({ state: m.text ? "stopped" : "error", error: m.text ? undefined : "aborted" }));
          else patch(aid, { state: "error", error: code, text: "" });
          if (code === "not_configured" || code === "unavailable" || code === "not_granted") detectProvider(true).then(setProvider);
        })
        .finally(() => {
          if (ctrl.current === ac) ctrl.current = null;
        });
    },
    [patch],
  );

  const stop = useCallback(() => ctrl.current?.abort(), []);

  const retry = useCallback(() => {
    const ms = messagesRef.current;
    const last = ms[ms.length - 1];
    const q = ms[ms.length - 2];
    if (!last || last.role !== "assistant" || last.state !== "error" || !q || q.role !== "user") return;
    setMessages(ms.slice(0, -2));
    messagesRef.current = ms.slice(0, -2);
    send(q.text);
  }, [send]);

  const reset = useCallback(() => {
    ctrl.current?.abort();
    setMessages([]);
    // Nouvelle conversation : on repart du foyer de la page affichée (ou d'aucun).
    const r = parse(window.location.hash);
    const f = r.name === "client" ? foyerOf(r.id) : null;
    foyerRef.current = f;
    setFoyer(f);
  }, []);

  const openAssistant = useCallback(
    (o?: { foyerId?: string | null; question?: string }) => {
      const pick = (f: Foyer | null) => {
        foyerRef.current = f;
        setFoyer(f);
      };
      if (o && "foyerId" in o) pick(foyerOf(o.foyerId));
      else {
        // Ouvert depuis la navigation : le foyer de la page affichée, s'il y en a un.
        const r = parse(window.location.hash);
        if (r.name === "client") pick(foyerOf(r.id));
        else if (!messagesRef.current.length) pick(null);
      }
      setOpen(true);
      detectProvider().then(setProvider);
      if (o?.question) setTimeout(() => send(o.question!), 0);
    },
    [send],
  );

  const close = useCallback(() => setOpen(false), []);
  const clearFoyer = useCallback(() => setFoyer(null), []);

  // Ctrl + K (Cmd + K sur Mac) ouvre ou ferme l'assistant, depuis n'importe quelle page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) setOpen(false);
        else openAssistant();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, openAssistant]);

  useEffect(() => () => ctrl.current?.abort(), []);

  const value = useMemo(
    () => ({ open, messages, busy, foyer, provider, openAssistant, close, send, retry, stop, reset, clearFoyer }),
    [open, messages, busy, foyer, provider, openAssistant, close, send, retry, stop, reset, clearFoyer],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAssistant(): AssistantState {
  const s = useContext(Ctx);
  if (!s) throw new Error("useAssistant hors de AssistantProvider");
  return s;
}

/** Raccourci affiché : ⌘K sur Mac, Ctrl K ailleurs. */
export const shortcutLabel = (): string => {
  const p = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform ?? "";
  return /mac|iphone|ipad/i.test(p) ? "⌘\u00a0K" : "Ctrl\u00a0K";
};
