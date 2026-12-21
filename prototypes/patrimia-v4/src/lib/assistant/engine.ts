/* Moteur de l'assistant.
   La boucle « question → outils → réponse » tourne dans le navigateur, là où
   sont les données. Deux fournisseurs :
   - Claude, quand la page est ouverte dans un artefact claude.ai (capacité « sample ») ;
   - sinon le serveur du site (/api/chat, fonction Netlify reliée à Mistral AI).
   Le serveur fixe le modèle, les consignes et la liste des outils : le navigateur
   n'envoie que la conversation et les résultats des outils. */
import { buildSystemPrompt, LIMITS, TOOLS, type AssistantContext, type ChatErrorCode, type ChatResponse, type WireMessage } from "./spec";
import { runTool, toolActivity } from "./tools";

export interface Turn {
  role: "user" | "assistant";
  text: string;
}

export interface AskOptions {
  context: AssistantContext;
  handled: Set<string>;
  signal: AbortSignal;
  onActivity: (label: string) => void;
  onText?: (text: string) => void;
}

export type ErrorCode = ChatErrorCode | "unavailable" | "network" | "aborted" | "not_granted" | "too_long" | "unknown";

export class AssistantError extends Error {
  code: ErrorCode;
  constructor(code: ErrorCode, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

/* ---------- Choix du fournisseur ---------- */

export type Provider =
  | { kind: "claude"; label: string; ready: true }
  | { kind: "server"; label: string; ready: boolean; reason?: "not_configured" | "unavailable" };

type SampleTool = { name: string; description: string; inputSchema?: unknown; execute: (input: unknown) => unknown };
type SampleFn = ((
  input: string | { role: "user" | "assistant"; content: string }[],
  opts?: { onText?: (e: { text: string; delta: string }) => void; signal?: AbortSignal; tools?: SampleTool[]; modelTier?: string; cache?: boolean },
) => Promise<{ text: string; truncated?: boolean }>) & { json?: unknown };

let claudePromise: Promise<SampleFn | null> | null = null;
function claudeSample(): Promise<SampleFn | null> {
  if (!claudePromise) {
    claudePromise = (async () => {
      const w = window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } };
      if (!w.claude?.use) return null;
      try {
        // La réponse peut tarder si aucune vue ne répond : au-delà de 8 s, on passe au serveur.
        const s = await Promise.race([w.claude.use("sample"), new Promise((r) => setTimeout(() => r(null), 8000))]);
        return typeof s === "function" ? (s as SampleFn) : null;
      } catch {
        return null;
      }
    })();
  }
  return claudePromise;
}

/* Adresse absolue : l'application est servie sous /app/, la fonction Netlify à la racine. */
const API = "/api/chat";

let providerPromise: Promise<Provider> | null = null;
/** Détecte le fournisseur disponible (mis en cache ; `refresh` pour revérifier). */
export function detectProvider(refresh = false): Promise<Provider> {
  if (refresh || !providerPromise) {
    providerPromise = (async (): Promise<Provider> => {
      if (await claudeSample()) return { kind: "claude", label: "Claude", ready: true };
      if (location.protocol === "file:") return { kind: "server", label: "Mistral AI", ready: false, reason: "unavailable" };
      try {
        const r = await fetch(API, { method: "GET", headers: { accept: "application/json" }, cache: "no-store" });
        const ct = r.headers.get("content-type") ?? "";
        if (!r.ok || !ct.includes("json")) return { kind: "server", label: "Mistral AI", ready: false, reason: "unavailable" };
        const j = (await r.json()) as { configured?: boolean; provider?: string };
        return { kind: "server", label: j.provider || "Mistral AI", ready: !!j.configured, reason: j.configured ? undefined : "not_configured" };
      } catch {
        return { kind: "server", label: "Mistral AI", ready: false, reason: "unavailable" };
      }
    })();
  }
  return providerPromise;
}

/* ---------- Point d'entrée ---------- */

export async function ask(history: Turn[], question: string, opts: AskOptions): Promise<{ text: string; provider: string }> {
  const q = question.trim();
  if (!q) throw new AssistantError("bad_request");
  if (q.length > LIMITS.maxQuestion) throw new AssistantError("too_long");
  const provider = await detectProvider();
  if (provider.kind === "claude") {
    const sample = await claudeSample();
    if (sample) return { text: await askClaude(sample, history, q, opts), provider: provider.label };
  }
  if (!provider.ready) throw new AssistantError(provider.reason ?? "unavailable");
  return { text: await askServer(history, q, opts), provider: provider.label };
}

/* ---------- Historique : les derniers échanges qui tiennent dans les limites ---------- */

function recentHistory(history: Turn[], budgetChars: number, maxMessages: number): Turn[] {
  const out: Turn[] = [];
  let size = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    const t = history[i];
    const text = t.text.slice(0, t.role === "user" ? LIMITS.maxQuestion : LIMITS.maxContent);
    if (size + text.length > budgetChars || out.length >= maxMessages) break;
    size += text.length;
    out.unshift({ role: t.role, text });
  }
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}

/* ---------- Serveur du site (Mistral AI) ---------- */

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new AssistantError("aborted"));
    });
  });

async function postChat(body: unknown, signal: AbortSignal): Promise<ChatResponse> {
  for (let attempt = 0; ; attempt++) {
    let r: Response;
    try {
      r = await fetch(API, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(body), signal });
    } catch {
      if (signal.aborted) throw new AssistantError("aborted");
      throw new AssistantError("network");
    }
    if (r.ok) {
      const j = (await r.json().catch(() => null)) as ChatResponse | null;
      if (!j || typeof j.content !== "string" || !Array.isArray(j.tool_calls)) throw new AssistantError("upstream");
      return j;
    }
    const err = (await r.json().catch(() => null)) as { error?: { code?: ErrorCode } } | null;
    const code: ErrorCode = err?.error?.code ?? (r.status === 404 ? "unavailable" : r.status === 429 ? "rate_limited" : "upstream");
    // Limite de débit du service gratuit : on patiente un peu, deux fois au plus.
    if (code === "rate_limited" && attempt < 2) {
      const ra = Number(r.headers.get("retry-after"));
      await sleep(Math.min(8000, (Number.isFinite(ra) && ra > 0 ? ra * 1000 : 1500) * (attempt + 1)), signal);
      continue;
    }
    throw new AssistantError(code);
  }
}

async function askServer(history: Turn[], q: string, opts: AskOptions): Promise<string> {
  const past = recentHistory(history, 24000, 12).map<WireMessage>((t) => (t.role === "user" ? { role: "user", content: t.text } : { role: "assistant", content: t.text }));
  const msgs: WireMessage[] = [...past, { role: "user", content: q }];
  const size = () => msgs.reduce((n, m) => n + m.content.length + 200, 0);

  for (let step = 0; step <= LIMITS.maxSteps; step++) {
    const final = step === LIMITS.maxSteps || msgs.length > LIMITS.maxMessages - 9 || size() > LIMITS.maxPayload - 20000;
    const res = await postChat({ messages: msgs, context: opts.context, final }, opts.signal);
    if (!res.tool_calls.length || final) {
      const text = res.content.trim();
      if (!text) throw new AssistantError("upstream");
      return text;
    }
    const calls = res.tool_calls.slice(0, 8);
    msgs.push({ role: "assistant", content: res.content, tool_calls: calls });
    for (const tc of calls) {
      opts.onActivity(toolActivity(tc.name, tc.arguments));
      msgs.push({ role: "tool", tool_call_id: tc.id, name: tc.name, content: runTool(tc.name, tc.arguments, { handled: opts.handled }) });
    }
  }
  throw new AssistantError("upstream");
}

/* ---------- Claude dans un artefact ---------- */

async function askClaude(sample: SampleFn, history: Turn[], q: string, opts: AskOptions): Promise<string> {
  const past = recentHistory(history, 40000, 16);
  const turns = [...past, { role: "user" as const, text: q }];
  // « sample » n'a pas de consignes système : elles ouvrent le premier message.
  const input = turns.map((t, i) => ({
    role: t.role,
    content: i === 0 ? `${buildSystemPrompt(opts.context)}\n\n---\n\n${t.text}` : t.text,
  }));
  const tools: SampleTool[] = TOOLS.map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: t.parameters,
    execute: (args: unknown) => {
      opts.onActivity(toolActivity(t.name, args));
      return JSON.parse(runTool(t.name, args, { handled: opts.handled }));
    },
  }));
  try {
    const r = await sample(input, {
      tools,
      modelTier: "default",
      cache: false,
      signal: opts.signal,
      onText: ({ text }) => {
        if (text && !/^Thinking(\.\.\.|…)$/.test(text.trim())) opts.onText?.(text);
      },
    });
    const text = (r.text ?? "").trim();
    if (!text) throw new AssistantError("upstream");
    return text;
  } catch (e) {
    if (e instanceof AssistantError) throw e;
    if (opts.signal.aborted) throw new AssistantError("aborted");
    const code = (e as { code?: string })?.code;
    if (code === "rate_limited") throw new AssistantError("rate_limited");
    if (code && ["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"].includes(code)) throw new AssistantError("not_granted");
    throw new AssistantError("upstream");
  }
}

/** Message d'erreur à afficher, en français simple. */
export function errorText(code: ErrorCode): string {
  switch (code) {
    case "not_configured":
      return "L'assistant n'est pas encore activé sur ce site : la clé Mistral AI n'est pas renseignée dans Netlify.";
    case "unavailable":
      return "L'assistant a besoin du serveur du site. Il n'est pas joignable depuis cette version.";
    case "bad_key":
      return "La clé Mistral AI enregistrée dans Netlify est refusée. Vérifie-la ou crée-en une nouvelle.";
    case "rate_limited":
      return "L'assistant est très sollicité. Réessaie dans une minute.";
    case "network":
      return "Connexion impossible. Vérifie ta connexion puis réessaie.";
    case "not_granted":
      return "L'accès à Claude n'a pas été autorisé dans cette vue.";
    case "too_long":
      return `Ta question est trop longue (${LIMITS.maxQuestion} caractères au plus).`;
    case "forbidden":
      return "Cette demande a été refusée par le serveur. Recharge la page puis réessaie.";
    case "bad_request":
      return "La demande n'a pas pu être traitée. Lance une nouvelle conversation.";
    case "aborted":
      return "Réponse interrompue.";
    default:
      return "L'assistant n'a pas pu répondre. Réessaie dans un instant.";
  }
}
