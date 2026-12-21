/* /api/chat : relais entre l'assistant du site et Mistral AI.

   - La clé reste ici, côté serveur (variable d'environnement MISTRAL_API_KEY dans Netlify),
     jamais dans le navigateur.
   - Le modèle, les consignes et la liste des outils sont fixés ici : le navigateur
     n'envoie que la conversation et les résultats des outils, vérifiés avant envoi.
   - Une requête = un seul appel court au modèle (les fonctions Netlify sont coupées
     au bout de 10 secondes) ; la boucle des outils tourne dans le navigateur.

   GET  /api/chat → { configured, provider } pour savoir si l'assistant est activé.
   POST /api/chat → { content, tool_calls, provider, model } ou { error: { code, message } }. */
import {
  buildSystemPrompt,
  LIMITS,
  sanitizeContext,
  TOOL_NAMES,
  TOOLS,
  validateMessages,
  type ChatErrorCode,
  type ChatResponse,
  type WireMessage,
  type WireToolCall,
} from "../../src/lib/assistant/spec.ts";

declare const process: { env: Record<string, string | undefined> };

const MISTRAL_URL = "https://api.mistral.ai/v1/chat/completions";
const PROVIDER = "Mistral AI";
const UPSTREAM_TIMEOUT_MS = 9000;

const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" };
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { ...headers, ...extra } });
const fail = (code: ChatErrorCode, message: string, status: number, extra: Record<string, string> = {}) => json({ error: { code, message } }, status, extra);

/** Même origine que le site, ou une origine listée dans ALLOWED_ORIGINS (séparées par des virgules). */
function originAllowed(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // requête du même site sans en-tête Origin (rare) ou outil serveur
  try {
    const o = new URL(origin);
    const self = new URL(req.url);
    const host = req.headers.get("x-forwarded-host") ?? self.host;
    if (o.host === host || o.host === self.host) return true;
  } catch {
    return false;
  }
  const extra = (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean);
  return extra.includes(origin.replace(/\/$/, ""));
}

function toMistral(m: WireMessage) {
  if (m.role === "user") return { role: "user", content: m.content };
  if (m.role === "tool") return { role: "tool", name: m.name, tool_call_id: m.tool_call_id, content: m.content };
  return {
    role: "assistant",
    content: m.content ?? "",
    ...(m.tool_calls?.length ? { tool_calls: m.tool_calls.map((t) => ({ id: t.id, type: "function", function: { name: t.name, arguments: t.arguments } })) } : {}),
  };
}

/** Le contenu peut être une chaîne ou une liste de morceaux (texte, réflexion…) : on garde le texte. */
function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content))
    return content
      .map((c) => (c && typeof c === "object" && (c as { type?: string }).type === "text" ? String((c as { text?: unknown }).text ?? "") : ""))
      .join("");
  return "";
}

function toolCallsOf(raw: unknown): WireToolCall[] {
  if (!Array.isArray(raw)) return [];
  const out: WireToolCall[] = [];
  raw.forEach((t, i) => {
    const fn = t?.function;
    const name = typeof fn?.name === "string" ? fn.name : "";
    if (!TOOL_NAMES.has(name)) return;
    const args = typeof fn.arguments === "string" ? fn.arguments : JSON.stringify(fn.arguments ?? {});
    const id = typeof t.id === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(t.id) ? t.id : `call${Date.now().toString(36)}${i}`.slice(0, 32);
    out.push({ id, name, arguments: args.slice(0, 2000) });
  });
  return out.slice(0, 8);
}

export default async (req: Request): Promise<Response> => {
  const key = process.env.MISTRAL_API_KEY?.trim();
  const model = process.env.MISTRAL_MODEL?.trim() || "mistral-medium-latest";

  if (req.method === "GET") return json({ ok: true, configured: !!key, provider: PROVIDER });
  if (req.method !== "POST") return fail("bad_request", "Méthode non prise en charge.", 405, { allow: "GET, POST" });
  if (!originAllowed(req)) return fail("forbidden", "Origine non autorisée.", 403);
  if (!key) return fail("not_configured", "La clé MISTRAL_API_KEY n'est pas renseignée.", 503);

  let body: { messages?: unknown; context?: unknown; final?: unknown };
  try {
    const text = await req.text();
    if (text.length > LIMITS.maxPayload) return fail("bad_request", "Requête trop volumineuse.", 413);
    body = JSON.parse(text);
  } catch {
    return fail("bad_request", "Requête illisible.", 400);
  }
  const problem = validateMessages(body?.messages);
  if (problem) return fail("bad_request", problem, 400);

  const messages = body.messages as WireMessage[];
  const context = sanitizeContext(body.context);
  const final = body.final === true;

  const payload = {
    model,
    temperature: 0.2,
    max_tokens: 1400,
    messages: [{ role: "system", content: buildSystemPrompt(context) }, ...messages.map(toMistral)],
    tools: TOOLS.map((t) => ({ type: "function", function: t })),
    tool_choice: final ? "none" : "auto",
    parallel_tool_calls: true,
  };

  let upstream: Response;
  try {
    upstream = await fetch(MISTRAL_URL, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch (e) {
    const timeout = (e as { name?: string })?.name === "TimeoutError";
    return fail("upstream", timeout ? "Mistral AI a mis trop de temps à répondre." : "Mistral AI est injoignable.", 504);
  }

  if (upstream.status === 429) return fail("rate_limited", "Limite de débit atteinte.", 429, { "retry-after": upstream.headers.get("retry-after") ?? "2" });
  if (upstream.status === 401 || upstream.status === 403) return fail("bad_key", "Clé Mistral AI refusée.", 502);
  if (!upstream.ok) {
    // Le détail reste dans les journaux de la fonction, pas dans la réponse.
    console.error("Mistral", upstream.status, (await upstream.text().catch(() => "")).slice(0, 500));
    return fail("upstream", "Mistral AI a renvoyé une erreur.", 502);
  }

  const data = (await upstream.json().catch(() => null)) as { model?: string; choices?: { message?: { content?: unknown; tool_calls?: unknown } }[] } | null;
  const msg = data?.choices?.[0]?.message;
  if (!msg) return fail("upstream", "Réponse de Mistral AI illisible.", 502);

  const out: ChatResponse = {
    content: textOf(msg.content).slice(0, LIMITS.maxContent),
    tool_calls: final ? [] : toolCallsOf(msg.tool_calls),
    provider: PROVIDER,
    model: typeof data?.model === "string" ? data.model : model,
  };
  return json(out);
};

/* Limite de débit appliquée par Netlify, par visiteur (adresse IP) : le quota gratuit de
   Mistral ne peut pas être vidé par un robot. Une question fait 2 à 6 appels, donc 60 par
   minute laissent travailler plusieurs personnes d'un même cabinet. Au-delà : réponse 429,
   que l'assistant sait déjà gérer. */
export const config = { path: "/api/chat", rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] } };
