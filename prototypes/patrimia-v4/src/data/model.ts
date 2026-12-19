/* Modèle de données et sélecteurs.
   snapshot.json est exporté depuis le moteur de la v3 (npm run data) : mêmes
   24 foyers fictifs, mêmes règles de conformité, mêmes signaux. Rien n'est réel. */
import raw from "./snapshot.json";
import { daysBetween } from "../lib/format";
import { clientSeries, aumSeries, netSeries, change, type Point } from "../lib/series";

export type StatutKey = "regulariser" | "renouveler" | "client" | "ajour";
export type Famille = "Immobilier" | "Financier" | "Liquidités" | "Professionnel";
export type SignalType = "echeance" | "risque" | "opportunite" | "evenement";
export type Horizon = "retard" | "semaine" | "mois" | "tard" | "examiner";
export type EventKind = "conformite" | "operation" | "mail" | "rdv" | "appel" | "note" | "entree";

export interface Doc {
  key: string;
  label: string;
  statut: StatutKey;
  texte: string;
  date: string | null;
  expiration: string | null;
  joursRestants: number | null;
}
export interface Actif {
  type: string;
  libelle: string;
  etab: string;
  montant: number;
  famille: Famille | "Passif";
}
export interface Evenement {
  date: string;
  kind: EventKind;
  title: string;
  detail: string;
}
export interface Client {
  id: string;
  nom: string;
  prenom: string;
  initiales: string;
  age: number;
  situation: string;
  profession: string;
  ville: string;
  conseiller: string;
  clientDepuis: string | null;
  net: number;
  brut: number;
  encours: number;
  liquidites: number;
  revenus: number;
  profil: string;
  familles: { famille: Famille; montant: number }[];
  actifs: Actif[];
  statut: StatutKey;
  statutTexte: string;
  docs: Doc[];
  dernierContact: string | null;
  prochainRdv: { date: string; objet: string } | null;
  enfants: number;
  situationFamiliale: string;
  evenements: Evenement[];
}
export interface Signal {
  id: string;
  clientId: string | null;
  type: SignalType;
  horizon: Horizon;
  titre: string;
  detail: string;
  echeance: string | null;
  action: string | null;
  pourquoi: string[];
}
export interface Operation {
  id: string;
  clientId: string;
  type: string;
  libelle: string;
  montant: number;
  etape: number;
  etapeLabel: string;
  echeance: string;
}
export interface Echeance {
  clientId: string;
  doc: string;
  docKey: string;
  statut: StatutKey;
  date: string | null;
  enRetard: boolean;
}

interface Snapshot {
  aujourdhui: string;
  cabinet: { nom: string; ville: string };
  utilisateur: { prenom: string; nom: string; role: string; initiales: string };
  conseillers: { id: string; nom: string; initiales: string }[];
  documents: { key: string; label: string; labelLong: string; validiteMois: number }[];
  clients: Client[];
  signaux: Signal[];
  operations: Operation[];
  echeances: Echeance[];
}

const data = raw as unknown as Snapshot;

export const TODAY = data.aujourdhui;
export const cabinet = data.cabinet;
export const utilisateur = data.utilisateur;
export const conseillers = data.conseillers;
export const documents = data.documents;
export const clients = data.clients;
export const signaux = data.signaux;
export const operations = data.operations;
export const echeances = data.echeances;

const byId = new Map(clients.map((c) => [c.id, c]));
export const clientById = (id: string | null | undefined) => (id ? byId.get(id) : undefined);
export const conseillerName = (id: string) => conseillers.find((a) => a.id === id)?.nom ?? "";

/* ---------- Statuts ---------- */

export const STATUTS: Record<StatutKey, { label: string; short: string; tone: string; rank: number }> = {
  regulariser: { label: "À régulariser", short: "À régulariser", tone: "var(--color-crit)", rank: 0 },
  renouveler: { label: "À renouveler", short: "À renouveler", tone: "var(--color-warn)", rank: 1 },
  client: { label: "Chez le client", short: "Chez le client", tone: "var(--color-wait)", rank: 2 },
  ajour: { label: "À jour", short: "À jour", tone: "var(--color-ok)", rank: 3 },
};
export const STATUT_ORDER: StatutKey[] = ["regulariser", "renouveler", "client", "ajour"];

/* ---------- Familles d'actifs ---------- */

export const FAMILLES: { key: Famille; color: string }[] = [
  { key: "Immobilier", color: "var(--color-c1)" },
  { key: "Financier", color: "var(--color-c2)" },
  { key: "Liquidités", color: "var(--color-c3)" },
  { key: "Professionnel", color: "var(--color-c4)" },
];
export const ASSET_LABEL: Record<string, string> = {
  rp: "Résidence principale",
  locatif: "Immobilier locatif",
  scpi: "SCPI",
  av: "Assurance-vie",
  per: "PER",
  pea: "PEA",
  cto: "Compte-titres",
  ees: "Épargne salariale",
  liq: "Liquidités",
  pro: "Parts de société",
  credit: "Crédits",
  conso: "Crédits à la consommation",
};

export const familleColor = (f: string) => FAMILLES.find((x) => x.key === f)?.color ?? "var(--color-ink-3)";

/* ---------- Totaux cabinet ---------- */

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const totals = {
  foyers: clients.length,
  net: sum(clients.map((c) => c.net)),
  brut: sum(clients.map((c) => c.brut)),
  encours: sum(clients.map((c) => c.encours)),
  liquidites: sum(clients.map((c) => c.liquidites)),
};

export const statutCounts = STATUT_ORDER.map((k) => ({ key: k, n: clients.filter((c) => c.statut === k).length }));

/** Pièces requises à jour / pièces requises, tous foyers confondus. */
export const compliance = (() => {
  const all = clients.flatMap((c) => c.docs);
  const ok = all.filter((d) => d.statut === "ajour").length;
  return { ok, total: all.length, rate: all.length ? ok / all.length : 1 };
})();

export const familleTotals = FAMILLES.map((f) => ({
  ...f,
  montant: sum(clients.map((c) => c.familles.find((x) => x.famille === f.key)?.montant ?? 0)),
}));

/* ---------- Historiques simulés (voir lib/series.ts) ---------- */

export const aumHistory: Point[] = aumSeries(totals.encours, TODAY, 24);
export const netHistory: Point[] = netSeries(totals.net, TODAY, 24);
const seriesCache = new Map<string, Point[]>();
export function historyOf(c: Client): Point[] {
  let s = seriesCache.get(c.id);
  if (!s) {
    s = clientSeries(c.id, c.net, c.profil, TODAY, 24);
    seriesCache.set(c.id, s);
  }
  return s;
}
export const change12 = (s: Point[]) => change(s, 12);

/* ---------- Signaux ---------- */

export const signalsOf = (cid: string) => signaux.filter((s) => s.clientId === cid);

/** Les signaux "informations nouvelles dans les mails" sont des événements de vie :
    on en tire un titre court ("Départ à la retraite") et le reste en détail. */
export const isLifeEvent = (s: Signal) => s.type === "evenement" && s.titre.startsWith("Informations nouvelles");
export function lifeEventTitle(s: Signal): { title: string; rest: string } {
  const parts = s.detail.replace(/\.$/, "").split(/,\s*/);
  let first = parts.shift() ?? s.titre;
  // "Cession du cabinet dentaire pour 420 000 €" : le montant passe en détail, le titre reste court.
  const pour = first.match(/^(.*?) pour (.*)$/);
  if (pour) {
    first = pour[1];
    parts.unshift(pour[2]);
  }
  const rest = parts.join(", ");
  return { title: first.charAt(0).toUpperCase() + first.slice(1), rest: rest ? rest.charAt(0).toUpperCase() + rest.slice(1) + "." : "" };
}
export const lifeEvents = signaux.filter(isLifeEvent).sort((a, b) => (clientById(b.clientId)?.net ?? 0) - (clientById(a.clientId)?.net ?? 0));

/** Libellé d'action affiché dans la v4 (les actions y sont simulées). */
export function actionLabel(s: Signal): string {
  if (isLifeEvent(s)) return "Mettre à jour la fiche";
  return s.action ?? "Marquer comme traité";
}

/** Titre court d'un signal, sans jargon. */
export function signalTitle(s: Signal): string {
  if (isLifeEvent(s)) return lifeEventTitle(s).title;
  return s.titre;
}

/* ---------- Segments de la liste clients (mêmes règles que la v3) ---------- */

export type Segment = "all" | "action" | "opportunite" | "contact";
export const SEGMENTS: { key: Segment; label: string }[] = [
  { key: "all", label: "Tous" },
  { key: "action", label: "Action requise" },
  { key: "opportunite", label: "Opportunité" },
  { key: "contact", label: "Sans contact" },
];
export function inSegment(c: Client, seg: Segment): boolean {
  if (seg === "all") return true;
  const sigs = signalsOf(c.id);
  if (seg === "action") return sigs.some((s) => s.horizon === "retard" || s.horizon === "semaine");
  if (seg === "opportunite") return sigs.some((s) => s.type === "opportunite");
  return !!c.dernierContact && daysBetween(c.dernierContact, TODAY) >= 365;
}
export const segmentCounts = Object.fromEntries(SEGMENTS.map((s) => [s.key, clients.filter((c) => inSegment(c, s.key)).length])) as Record<Segment, number>;

/* ---------- Priorités du jour ----------
   Au plus cinq cartes. On alterne les catégories (dossier en retard, événement de vie,
   bilan dépassé, rendez-vous à préparer) pour que l'écran raconte la journée,
   pas seulement la pile de retards. Quand une carte est traitée, la suivante prend sa place. */
const byNet = (a: Signal, b: Signal) => (clientById(b.clientId)?.net ?? 0) - (clientById(a.clientId)?.net ?? 0);
const lateDocs = signaux.filter((s) => s.type === "echeance" && s.horizon === "retard").sort(byNet);
const lateReviews = signaux.filter((s) => s.type === "evenement" && s.horizon === "retard").sort(byNet);
const meetings = signaux.filter((s) => s.type === "evenement" && s.titre.startsWith("Rendez-vous")).sort((a, b) => (a.echeance ?? "").localeCompare(b.echeance ?? ""));
const weekDocs = signaux.filter((s) => s.type === "echeance" && s.horizon === "semaine" && s.clientId).sort(byNet);

function interleave<T>(...lists: T[][]): T[] {
  const out: T[] = [];
  const max = Math.max(...lists.map((l) => l.length));
  for (let i = 0; i < max; i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}
export const priorityQueue: Signal[] = interleave(lateDocs, lifeEvents, lateReviews, meetings, weekDocs);

/* ---------- Agenda ---------- */

export const agenda = clients
  .filter((c) => c.prochainRdv)
  .map((c) => ({ client: c, date: c.prochainRdv!.date, objet: c.prochainRdv!.objet }))
  .sort((a, b) => a.date.localeCompare(b.date));

/* ---------- Échéances (pour Conformité) ---------- */

export const docValidityDays = (key: string) => {
  const m = documents.find((d) => d.key === key)?.validiteMois ?? 24;
  return m > 0 ? Math.round(m * 30.44) : 3650;
};
