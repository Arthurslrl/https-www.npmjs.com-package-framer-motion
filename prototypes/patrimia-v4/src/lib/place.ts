/* Reprendre sa lecture où on l'avait laissée.
   Une nouvelle page s'ouvre en haut ; un retour (bouton « précédent » du navigateur,
   ou lien « Clients » depuis une fiche) retrouve la position, les filtres et l'élément
   quitté. Le navigateur ne peut pas le faire seul : au moment où il essaie, l'écran
   précédent n'est pas encore affiché. */
import { parse, type Route } from "./router";

export const routeKey = (r: Route) => (r.name === "client" ? "client-" + r.id : r.name);

const places = new Map<string, number>();
let current = routeKey(parse(window.location.hash));
let previous = "";
let previousHash = "";
let currentHash = window.location.hash;
let back = false;
let moved = false;

// Chaque page visitée est marquée dans l'historique : une page déjà marquée est un retour.
const mark = () => {
  try {
    if (!window.history.state?.orbe) window.history.replaceState({ ...window.history.state, orbe: true }, "");
  } catch {
    // Historique en lecture seule (certains cadres) : seul le lien « Clients » restaure la position.
  }
};

mark();
try {
  window.history.scrollRestoration = "manual";
} catch {
  // Sans conséquence : le navigateur garde son comportement habituel.
}

// Actualisation, ou retour depuis un autre site : la position survit dans l'onglet.
const SLOT = "orbe.place";
window.addEventListener("pagehide", () => {
  try {
    window.sessionStorage.setItem(SLOT, JSON.stringify([current, Math.round(window.scrollY)]));
  } catch {
    // Stockage indisponible : la page rouvrira en haut.
  }
});
function reopened(): number {
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (nav?.type !== "reload" && nav?.type !== "back_forward") return 0;
  try {
    const [key, y] = JSON.parse(window.sessionStorage.getItem(SLOT) ?? "[]") as [string?, number?];
    return key === current && typeof y === "number" ? y : 0;
  } catch {
    return 0;
  }
}

window.addEventListener("hashchange", () => {
  const hash = window.location.hash;
  const next = routeKey(parse(hash));
  if (next !== current) {
    places.set(current, window.scrollY);
    back = window.history.state?.orbe === true || (current.startsWith("client-") && next === previous);
    previous = current;
    previousHash = currentHash;
    current = next;
    moved = true;
  }
  currentHash = hash;
  mark();
});

/** Vrai si l'écran affiché est un retour, et non une nouvelle visite. */
export const returning = () => back;

/** Place la page : en haut pour une nouvelle visite, à l'endroit quitté pour un retour. */
export function restorePlace() {
  const top = moved ? (back ? (places.get(current) ?? 0) : 0) : reopened();
  if (moved || top > 0) window.scrollTo({ top, behavior: "instant" });
}

/** Au retour, le lien par lequel on était parti (repère pour le clavier et les lecteurs d'écran). */
export function departureLink(): HTMLElement | null {
  if (!back || !/^#[\w/-]+$/.test(previousHash)) return null;
  return document.querySelector<HTMLElement>(`#main a[href="${previousHash}"]`);
}
