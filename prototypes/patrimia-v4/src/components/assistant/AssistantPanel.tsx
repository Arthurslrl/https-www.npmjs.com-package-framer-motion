/* « Demander à ORBE » : l'assistant IA du cabinet.
   Panneau latéral sur ordinateur, feuille presque plein écran sur mobile.
   Dialog natif (piège du focus, Échap, retour du focus gérés par le navigateur).
   Pendant la réponse, on montre ce que l'assistant consulte : on sait d'où
   viennent les chiffres. */
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp, ArrowUpRight, Check, CopySimple, NotePencil, Sparkle, Stop, WarningCircle, X } from "@phosphor-icons/react";
import { EASE } from "../../lib/motion";
import { utilisateur } from "../../data/model";
import { LIMITS } from "../../lib/assistant/spec";
import { errorText, type ErrorCode, type Provider } from "../../lib/assistant/engine";
import { useAssistant, type Foyer, type Msg } from "../../lib/assistant/useAssistant";
import { cx } from "../ui/primitives";
import { Markdown, plainText } from "./Markdown";

/** Pastille de l'assistant : une étincelle or dans un écrin sombre. */
export function SparkBadge({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx("inline-grid shrink-0 place-items-center rounded-[30%] bg-[linear-gradient(160deg,#2a2620,#141312)] shadow-[inset_0_0_0_1px_rgb(201_168_108/0.32),inset_0_1px_0_rgb(255_255_255/0.08)]", className)}
      style={{ width: size, height: size }}
    >
      <Sparkle size={Math.round(size * 0.46)} weight="fill" className="text-gold" />
    </span>
  );
}

function suggestionsFor(foyer: Foyer | null): string[] {
  if (foyer)
    return [
      `Résume le dossier de ${foyer.prenom} avant notre prochain rendez-vous`,
      `Rédige le mail de relance des pièces à demander à ${foyer.prenom}`,
      `Quels points d'attention sur son patrimoine\u00a0?`,
    ];
  return [
    "Qui dois-je relancer en priorité cette semaine\u00a0?",
    "Quelles pièces expirent d'ici fin janvier\u00a0?",
    "Quels foyers ont beaucoup de liquidités dormantes\u00a0?",
    "Prépare mes rendez-vous des deux prochaines semaines",
  ];
}

function StatusLine({ p }: { p: Provider | null }) {
  if (!p) return <>Connexion…</>;
  if (p.ready)
    return (
      <>
        Avec {p.label}
        <span className="max-sm:hidden"> · données du cabinet</span>
      </>
    );
  return <>{p.reason === "not_configured" ? "Pas encore activé" : "Indisponible ici"}</>;
}

const RETRYABLE = new Set<ErrorCode>(["rate_limited", "network", "upstream", "aborted", "unknown", "bad_request"]);

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Presse-papiers bloqué (page intégrée) : méthode de secours.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

export function AssistantPanel() {
  const a = useAssistant();
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const [mounted, setMounted] = useState(a.open);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    if (a.open) setMounted(true);
  }, [a.open]);
  useEffect(() => {
    const d = ref.current;
    if (!(mounted && a.open && d)) return;
    if (!d.open) d.showModal();
    // Le clavier s'ouvre seul sur ordinateur ; sur téléphone, on laisse voir les suggestions.
    const fine = window.matchMedia("(pointer: fine)").matches;
    requestAnimationFrame(() => (fine ? input.current : d.querySelector<HTMLElement>("[data-autofocus]"))?.focus({ preventScroll: true }));
  }, [mounted, a.open]);

  // Défilement : on suit la réponse tant que l'utilisateur n'est pas remonté lire.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [a.messages, mounted]);

  const autosize = () => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 160) + "px";
  };
  useLayoutEffect(autosize, [draft]);

  const ready = !!a.provider?.ready;
  const submit = (text = draft) => {
    if (!text.trim() || a.busy || !ready) return;
    stick.current = true;
    a.send(text);
    setDraft("");
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  const last = a.messages[a.messages.length - 1];
  const live = a.busy ? "ORBE prépare sa réponse." : last?.state === "error" ? errorText(last.error ?? "unknown") : last?.state === "done" && last.role === "assistant" ? "Réponse d'ORBE reçue." : "";

  return (
    <dialog
      ref={ref}
      aria-labelledby="ai-title"
      onCancel={(e) => {
        e.preventDefault();
        a.close();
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
        {a.open && (
          <motion.div key="scrim" className="absolute inset-0 bg-black/55 backdrop-blur-md" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45, ease: EASE }} onClick={a.close} />
        )}
        {a.open && (
          <motion.div
            key="panel"
            className="absolute inset-x-0 bottom-0 flex h-[92dvh] flex-col overflow-hidden rounded-t-[28px] bg-[#111112]/95 shadow-[inset_0_1px_0_rgb(255_255_255/0.07)] sm:inset-y-3 sm:right-3 sm:left-auto sm:h-auto sm:w-[460px] sm:rounded-[28px]"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            {/* En-tête */}
            <div className="shrink-0 px-5 pt-3 pb-4 sm:px-7 sm:pt-6">
              <div aria-hidden="true" className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15 sm:hidden" />
              <div className="flex items-center gap-3">
                <SparkBadge size={38} />
                <div className="min-w-0 flex-1">
                  <h2 id="ai-title" className="truncate text-[17px] font-medium tracking-[-0.01em] text-ink">
                    Demander à <span translate="no">ORBE</span>
                  </h2>
                  <p className="truncate text-[12.5px] text-ink-3">
                    <StatusLine p={a.provider} />
                  </p>
                </div>
                {a.messages.length > 0 && (
                  <button type="button" onClick={a.reset} aria-label="Nouvelle conversation" title="Nouvelle conversation" className="grid size-10 shrink-0 place-items-center rounded-full text-ink-2 hairline transition-colors hover:bg-white/[0.06] hover:text-ink">
                    <NotePencil size={18} weight="light" aria-hidden="true" />
                  </button>
                )}
                <button type="button" onClick={a.close} aria-label="Fermer" data-autofocus className="grid size-10 shrink-0 place-items-center rounded-full text-ink-2 hairline transition-colors hover:bg-white/[0.06] hover:text-ink">
                  <X size={18} weight="light" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Conversation */}
            <div
              ref={scroller}
              onScroll={(e) => {
                const el = e.currentTarget;
                stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
              }}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-white/[0.05] px-5 py-6 sm:px-7"
            >
              {a.messages.length === 0 ? (
                <Empty foyer={a.foyer} provider={a.provider} onPick={(q) => submit(q)} />
              ) : (
                <ol aria-label="Conversation" className="flex flex-col gap-7">
                  {a.messages.map((m) => (m.role === "user" ? <UserMsg key={m.id} m={m} /> : <AssistantMsg key={m.id} m={m} onLink={a.close} onRetry={m === last ? a.retry : undefined} />))}
                </ol>
              )}
            </div>

            {/* Saisie */}
            <div className="shrink-0 border-t border-white/[0.05] px-4 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-5">
              {a.foyer && (
                <div className="mb-2.5 flex items-center gap-2 px-1">
                  <span className="text-[12px] text-ink-3">À propos de</span>
                  <span className="inline-flex h-7 max-w-[70%] items-center gap-1 rounded-full bg-white/[0.04] pr-1 pl-3 text-[12.5px] text-ink-2 hairline">
                    <span className="truncate">{a.foyer.nom}</span>
                    <button type="button" onClick={a.clearFoyer} aria-label={`Ne plus cibler ${a.foyer.nom}`} className="grid size-6 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-white/[0.08] hover:text-ink">
                      <X size={12} weight="bold" aria-hidden="true" />
                    </button>
                  </span>
                </div>
              )}
              <form onSubmit={onSubmit} className="flex items-end gap-2 rounded-[22px] bg-white/[0.035] p-1.5 pl-4 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)] transition-shadow duration-300 focus-within:shadow-[inset_0_0_0_1px_rgb(201_168_108/0.55)]">
                <label htmlFor="ai-input" className="sr-only">
                  Ta question à <span translate="no">ORBE</span>
                </label>
                <textarea
                  id="ai-input"
                  name="question"
                  autoComplete="off"
                  ref={input}
                  rows={1}
                  maxLength={LIMITS.maxQuestion}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder={ready || !a.provider ? "Pose ta question…" : "Assistant indisponible"}
                  disabled={!!a.provider && !ready}
                  className="max-h-40 min-h-10 flex-1 resize-none bg-transparent py-2 text-[16px] leading-6 text-ink outline-none placeholder:text-ink-3 disabled:opacity-60 pointer-fine:text-[15px]"
                />
                {a.busy ? (
                  <button type="button" onClick={a.stop} aria-label="Arrêter la réponse" className="grid size-10 shrink-0 place-items-center rounded-full bg-white/[0.08] text-ink transition-colors hover:bg-white/[0.12]">
                    <Stop size={15} weight="fill" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!draft.trim() || !ready}
                    aria-label="Envoyer"
                    className="grid size-10 shrink-0 place-items-center rounded-full bg-gold text-on-gold shadow-[inset_0_1px_0_rgb(255_255_255/0.25)] transition-[opacity,transform] duration-300 active:scale-95 disabled:opacity-30"
                  >
                    <ArrowUp size={17} weight="bold" aria-hidden="true" />
                  </button>
                )}
              </form>
              <p className="mt-2.5 px-1 text-[11.5px] leading-snug text-ink-3">
                L'IA peut se tromper : vérifie avant d'agir.{a.provider?.ready ? ` Les données consultées sont transmises à ${a.provider.kind === "claude" ? "Anthropic (Claude)" : a.provider.label}.` : ""}
              </p>
            </div>
            <p role="status" aria-live="polite" className="sr-only">
              {live}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </dialog>
  );
}

function Empty({ foyer, provider, onPick }: { foyer: Foyer | null; provider: Provider | null; onPick: (q: string) => void }) {
  const off = provider && !provider.ready;
  return (
    <div className="flex min-h-full flex-col justify-end">
      <p className="opsz-32 text-[28px] leading-tight font-light tracking-[-0.03em] text-ink">Bonjour {utilisateur.prenom}.</p>
      <p className="mt-2 max-w-[34ch] text-[14.5px] leading-relaxed text-ink-2">
        {foyer ? `Une question sur ${foyer.prenom}\u00a0? ` : ""}Je réponds à partir des données du cabinet : foyers, pièces, échéances, rendez-vous.
      </p>
      {off ? (
        <div className="mt-6 flex items-start gap-3 rounded-2xl bg-white/[0.025] px-4 py-3.5 text-[13.5px] leading-relaxed text-ink-2 hairline">
          <WarningCircle size={18} weight="regular" className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
          <p>{errorText(provider.reason ?? "unavailable")}</p>
        </div>
      ) : (
        <ul className="mt-6 flex flex-col gap-2" aria-label="Suggestions">
          {suggestionsFor(foyer).map((q) => (
            <li key={q}>
              <button
                type="button"
                disabled={!provider}
                onClick={() => onPick(q)}
                className="group flex w-full items-center gap-3 rounded-2xl bg-white/[0.02] px-4 py-3 text-left text-[14px] leading-snug text-ink-2 hairline transition-colors duration-300 hover:bg-white/[0.05] hover:text-ink disabled:opacity-50"
              >
                <span className="flex-1 text-balance">{q}</span>
                <ArrowUpRight size={14} className="shrink-0 text-ink-3 transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:-translate-y-px group-hover:text-gold" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function UserMsg({ m }: { m: Msg }) {
  return (
    <li className="flex justify-end">
      <p className="max-w-[86%] rounded-[20px] rounded-br-md bg-surface-3 px-4 py-2.5 text-[14.5px] leading-relaxed whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">
        <span className="sr-only">Ta question : </span>
        {m.text}
      </p>
    </li>
  );
}

function AssistantMsg({ m, onLink, onRetry }: { m: Msg; onLink: () => void; onRetry?: () => void }) {
  const [copied, setCopied] = useState(false);
  const pending = m.state === "pending";
  return (
    <li className="flex gap-3">
      <SparkBadge size={28} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <span className="sr-only">Réponse d'ORBE : </span>
        {m.steps.length > 0 && (pending ? <Steps steps={m.steps} /> : <p className="mb-2 text-[12px] leading-snug text-ink-3">Consulté : {m.steps.join(" · ")}</p>)}
        {m.text ? <Markdown text={m.text} onLink={onLink} /> : pending ? <Thinking /> : null}
        {m.state === "stopped" && <p className="mt-2 text-[12px] text-ink-3">Réponse interrompue.</p>}
        {m.state === "error" && (
          <div className="flex items-start gap-3 rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed text-ink-2" style={{ background: "color-mix(in oklab, var(--color-crit) 8%, transparent)", boxShadow: "inset 0 0 0 1px color-mix(in oklab, var(--color-crit) 20%, transparent)" }}>
            <WarningCircle size={18} className="mt-0.5 shrink-0 text-crit" aria-hidden="true" />
            <div>
              <p>{errorText(m.error ?? "unknown")}</p>
              {onRetry && RETRYABLE.has(m.error ?? "unknown") && (
                <button type="button" onClick={onRetry} className="mt-1.5 -ml-2 h-8 rounded-full px-2 text-[13px] font-medium text-gold hover:bg-white/[0.05]">
                  Réessayer
                </button>
              )}
            </div>
          </div>
        )}
        {(m.state === "done" || m.state === "stopped") && m.text && (
          <div className="mt-2 -ml-2 flex">
            <button
              type="button"
              onClick={async () => {
                if (await copy(plainText(m.text))) {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1600);
                }
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] text-ink-3 transition-colors hover:bg-white/[0.05] hover:text-ink"
            >
              {copied ? <Check size={14} aria-hidden="true" /> : <CopySimple size={14} aria-hidden="true" />}
              <span aria-live="polite">{copied ? "Copié" : "Copier"}</span>
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

function Steps({ steps }: { steps: string[] }) {
  return (
    <ul className="mb-3 flex flex-col gap-1.5" aria-label="Données consultées">
      {steps.map((s, i) => {
        const current = i === steps.length - 1;
        return (
          <motion.li key={s} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }} className="flex items-center gap-2 text-[12.5px] text-ink-3">
            {current ? <Dot /> : <Check size={12} weight="bold" className="text-ok" aria-hidden="true" />}
            <span className={current ? "text-ink-2" : undefined}>{s}</span>
          </motion.li>
        );
      })}
    </ul>
  );
}

/* Les pulsations s'arrêtent pour qui a demandé moins d'animations. */
function Dot() {
  const still = useReducedMotion();
  if (still) return <span aria-hidden="true" className="size-1.5 rounded-full bg-gold" />;
  return <motion.span aria-hidden="true" className="size-1.5 rounded-full bg-gold" animate={{ opacity: [0.35, 1, 0.35] }} transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }} />;
}

function Thinking() {
  const still = useReducedMotion();
  return (
    <p className="flex h-7 items-center gap-2 text-[13px] text-ink-3">
      <span className="flex gap-1" aria-hidden="true">
        {[0, 1, 2].map((i) =>
          still ? (
            <span key={i} className="size-1 rounded-full bg-ink-2" />
          ) : (
            <motion.span key={i} className="size-1 rounded-full bg-ink-2" animate={{ opacity: [0.25, 1, 0.25] }} transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.16, ease: "easeInOut" }} />
          ),
        )}
      </span>
      <span translate="no">ORBE</span> réfléchit…
    </p>
  );
}
