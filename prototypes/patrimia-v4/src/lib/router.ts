/* Routeur minimal sur le hash (#clients, #client-c07).
   Des ancres simples (lettres, chiffres, tirets) : c'est le seul format que
   l'adresse d'un artefact claude.ai transmet à la page, donc les vues restent
   partageables par lien.
   Pas de dépendance : la démo doit s'ouvrir aussi bien depuis un fichier local
   que depuis Netlify ou un artefact, sans réécriture d'URL côté serveur. */
import { useSyncExternalStore } from "react";

export type Route =
  | { name: "today" }
  | { name: "clients" }
  | { name: "client"; id: string }
  | { name: "wealth" }
  | { name: "compliance" }
  | { name: "insights" }
  | { name: "notfound" };

export function parse(hash: string): Route {
  const raw = hash.replace(/^#/, "");
  // Ancien format (#/clients/c07), gardé pour les liens déjà partagés.
  if (raw.startsWith("/")) {
    const parts = raw.split("/").filter(Boolean);
    if (parts[0] === "clients" && parts[1]) return { name: "client", id: parts[1] };
    return parse("#" + (parts[0] ?? ""));
  }
  if (raw === "" || raw === "aujourdhui") return { name: "today" };
  if (raw.startsWith("client-") && raw.length > 7) return { name: "client", id: raw.slice(7) };
  if (raw === "clients") return { name: "clients" };
  if (raw === "patrimoine") return { name: "wealth" };
  if (raw === "conformite") return { name: "compliance" };
  if (raw === "insights") return { name: "insights" };
  return { name: "notfound" };
}

const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const getHash = () => window.location.hash;

export function useHash(): string {
  return useSyncExternalStore(subscribe, getHash, () => "");
}

export const href = {
  today: "#aujourdhui",
  clients: "#clients",
  client: (id: string) => "#client-" + id,
  wealth: "#patrimoine",
  compliance: "#conformite",
  insights: "#insights",
};

export const navigate = (to: string) => {
  if (window.location.hash !== to) window.location.hash = to;
};

/** Clé de section, pour l'onglet actif de la navigation. */
export function section(r: Route): string {
  if (r.name === "client") return "clients";
  return r.name;
}
