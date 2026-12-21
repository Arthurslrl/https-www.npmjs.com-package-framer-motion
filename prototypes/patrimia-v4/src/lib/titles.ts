/* Titre de l'onglet, propre à chaque écran : on s'y retrouve entre plusieurs onglets,
   dans l'historique et les favoris. L'accueil garde le titre de app/index.html. */
import { clientById } from "../data/model";
import type { Route } from "./router";

const HOME = document.title;
const NAMES: Record<string, string> = { clients: "Clients", wealth: "Patrimoine", compliance: "Conformité", insights: "Insights" };

export function pageTitle(r: Route): string {
  if (r.name === "today") return HOME;
  const name = r.name === "client" ? clientById(r.id)?.nom : NAMES[r.name];
  return (name ?? "Page introuvable") + " · ORBE";
}
