/* Outils de l'assistant, exécutés dans le navigateur, là où sont les données.
   Chaque outil renvoie un petit objet JSON : seulement ce qu'il faut pour
   répondre, avec des montants déjà écrits en français pour éviter les erreurs
   de chiffres. Les signaux que l'utilisateur a marqués comme traités sont exclus. */
import {
  agenda,
  cabinet,
  clientById,
  clients,
  compliance,
  conseillerName,
  inSegment,
  operations,
  signaux,
  STATUTS,
  TODAY,
  totals,
  ASSET_LABEL,
  type Client,
  type Signal,
  type StatutKey,
} from "../../data/model";
import { daysBetween } from "../format";
import { LIMITS } from "./spec";

const nf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
/** 1 250 000 € (espaces ordinaires : plus simples à recopier pour le modèle). */
const euro = (n: number) => nf.format(Math.round(n)).replace(/[\u202f\u00a0]/g, " ") + " €";
const pc = (x: number) => Math.round(x * 100) + " %";

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/** Retrouve un foyer par identifiant (c16) ou par nom, même partiel, sans accents. */
export function findClient(q: unknown): Client | undefined {
  if (typeof q !== "string" || !q.trim()) return undefined;
  const byId = clientById(q.trim().toLowerCase());
  if (byId) return byId;
  const n = norm(q).replace(/^(m|mme|mr|monsieur|madame)\.?\s+/, "");
  const exact = clients.find((c) => norm(c.nom) === n);
  if (exact) return exact;
  const words = n.split(/\s+/).filter((w) => w.length > 1);
  const scored = clients
    .map((c) => {
      const hay = norm(c.nom);
      return { c, score: words.filter((w) => hay.includes(w)).length };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored[0]?.c;
}

const ref = (c: Client) => ({ id: c.id, nom: c.nom });

function brief(c: Client) {
  return {
    ...ref(c),
    age: c.age,
    ville: c.ville,
    metier: c.profession,
    patrimoine_net: euro(c.net),
    encours_conseilles: euro(c.encours),
    liquidites: euro(c.liquidites),
    conformite: STATUTS[c.statut].label,
    conseiller: conseillerName(c.conseiller),
    dernier_contact: c.dernierContact ?? "inconnu",
    prochain_rdv: c.prochainRdv ? `${c.prochainRdv.date} (${c.prochainRdv.objet})` : null,
  };
}

function signalOut(s: Signal) {
  const c = clientById(s.clientId);
  return {
    foyer: c ? ref(c) : null,
    type: s.type,
    quand: s.horizon,
    titre: s.titre,
    detail: s.detail,
    echeance: s.echeance,
    action_conseillee: s.action,
    pourquoi: s.pourquoi,
  };
}

type Args = Record<string, unknown>;
type Ctx = { handled: Set<string> };

const liveSignals = (ctx: Ctx) => signaux.filter((s) => !ctx.handled.has(s.id));

function int(v: unknown, def: number, min: number, max: number): number {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : def;
}

const notFound = (q: unknown) => ({
  erreur: `Aucun foyer ne correspond à « ${String(q ?? "").slice(0, 60)} ».`,
  conseil: "Utilise chercher_foyers pour retrouver le bon foyer.",
});

const IMPL: Record<string, (a: Args, ctx: Ctx) => unknown> = {
  synthese_cabinet(_a, ctx) {
    const live = liveSignals(ctx);
    const byType = (t: Signal["type"]) => live.filter((s) => s.type === t).length;
    return {
      cabinet: cabinet.nom,
      date: TODAY,
      foyers: totals.foyers,
      patrimoine_net_total: euro(totals.net),
      encours_conseilles: euro(totals.encours),
      liquidites_totales: euro(totals.liquidites),
      pieces_a_jour: `${compliance.ok} sur ${compliance.total} (${pc(compliance.rate)})`,
      foyers_par_statut: Object.fromEntries((Object.keys(STATUTS) as StatutKey[]).map((k) => [STATUTS[k].label, clients.filter((c) => c.statut === k).length])),
      signaux_ouverts: { echeances: byType("echeance"), risques: byType("risque"), opportunites: byType("opportunite"), evenements: byType("evenement") },
      en_retard: live.filter((s) => s.horizon === "retard").length,
      cette_semaine: live.filter((s) => s.horizon === "semaine").length,
      operations_en_cours: operations.length,
      montant_operations: euro(operations.reduce((t, o) => t + o.montant, 0)),
    };
  },

  chercher_foyers(a) {
    let list = clients.slice();
    if (typeof a.texte === "string" && a.texte.trim()) {
      const words = norm(a.texte).split(/\s+/).filter(Boolean);
      list = list.filter((c) => {
        const hay = norm([c.nom, c.ville, c.profession, c.situation].join(" "));
        return words.every((w) => hay.includes(w));
      });
    }
    if (typeof a.statut === "string" && a.statut in STATUTS) list = list.filter((c) => c.statut === a.statut);
    const seg = { action_requise: "action", opportunite: "opportunite", sans_contact: "contact" } as const;
    if (typeof a.filtre === "string" && a.filtre in seg) list = list.filter((c) => inSegment(c, seg[a.filtre as keyof typeof seg]));
    const tri = typeof a.tri === "string" ? a.tri : "patrimoine";
    list.sort((x, y) => {
      if (tri === "nom") return x.nom.localeCompare(y.nom, "fr");
      if (tri === "liquidites") return y.liquidites - x.liquidites;
      if (tri === "dernier_contact") return (x.dernierContact ?? "").localeCompare(y.dernierContact ?? "");
      return y.net - x.net;
    });
    const limite = int(a.limite, 10, 1, 24);
    return { total: list.length, affiches: Math.min(limite, list.length), foyers: list.slice(0, limite).map(brief) };
  },

  fiche_foyer(a, ctx) {
    const c = findClient(a.foyer);
    if (!c) return notFound(a.foyer);
    const actifs = c.actifs.filter((x) => x.famille !== "Passif").sort((x, y) => y.montant - x.montant);
    const dettes = c.actifs.filter((x) => x.famille === "Passif");
    return {
      ...ref(c),
      lien: `#client-${c.id}`,
      situation: c.situation,
      situation_familiale: c.situationFamiliale,
      enfants: c.enfants,
      metier: c.profession,
      ville: c.ville,
      client_depuis: c.clientDepuis,
      conseiller: conseillerName(c.conseiller),
      revenus_annuels: euro(c.revenus),
      profil_investisseur: c.profil,
      patrimoine_brut: euro(c.brut),
      patrimoine_net: euro(c.net),
      encours_conseilles: euro(c.encours),
      liquidites: euro(c.liquidites),
      part_liquidites: c.brut ? pc(c.liquidites / c.brut) : "0 %",
      repartition: c.familles.filter((f) => f.montant > 0).map((f) => `${f.famille} : ${euro(f.montant)} (${pc(f.montant / (c.brut || 1))})`),
      principaux_actifs: actifs.slice(0, 8).map((x) => `${x.libelle || ASSET_LABEL[x.type] || x.type}${x.etab ? " chez " + x.etab : ""} : ${euro(x.montant)}`),
      dettes: dettes.map((x) => `${x.libelle || ASSET_LABEL[x.type] || x.type} : ${euro(Math.abs(x.montant))}`),
      conformite: STATUTS[c.statut].label,
      pieces: c.docs.map((d) => ({
        piece: d.label,
        etat: d.texte,
        date: d.date,
        expire_le: d.expiration,
        jours_restants: d.joursRestants,
      })),
      signaux: liveSignals(ctx)
        .filter((s) => s.clientId === c.id)
        .map((s) => ({ type: s.type, quand: s.horizon, titre: s.titre, detail: s.detail, echeance: s.echeance, action_conseillee: s.action })),
      dernier_contact: c.dernierContact,
      prochain_rdv: c.prochainRdv,
      derniers_evenements: c.evenements.slice(0, 6).map((e) => `${e.date} · ${e.title} : ${e.detail}`),
    };
  },

  echeances_pieces(a) {
    const jours = int(a.jours, 90, 0, 365);
    const retards = a.retards !== false;
    let pool = clients;
    if (a.foyer !== undefined && a.foyer !== null && a.foyer !== "") {
      const c = findClient(a.foyer);
      if (!c) return notFound(a.foyer);
      pool = [c];
    }
    const rows = pool.flatMap((c) =>
      c.docs
        .filter((d) => {
          const late = d.statut === "regulariser";
          if (late) return retards;
          return d.joursRestants !== null && d.joursRestants >= 0 && d.joursRestants <= jours;
        })
        .map((d) => ({
          foyer: ref(c),
          piece: d.label,
          etat: d.texte,
          expire_le: d.expiration,
          jours_restants: d.joursRestants,
          en_retard: d.statut === "regulariser",
        })),
    );
    rows.sort((x, y) => (x.jours_restants ?? -9999) - (y.jours_restants ?? -9999));
    const list = rows.slice(0, 40);
    return {
      horizon_jours: jours,
      en_retard: rows.filter((r) => r.en_retard).length,
      a_venir: rows.filter((r) => !r.en_retard).length,
      foyers_concernes: new Set(rows.map((r) => r.foyer.id)).size,
      pieces: list,
      tronque: rows.length > list.length,
    };
  },

  signaux(a, ctx) {
    let list = liveSignals(ctx);
    if (typeof a.type === "string") list = list.filter((s) => s.type === a.type);
    if (typeof a.horizon === "string") list = list.filter((s) => s.horizon === a.horizon);
    if (a.foyer !== undefined && a.foyer !== null && a.foyer !== "") {
      const c = findClient(a.foyer);
      if (!c) return notFound(a.foyer);
      list = list.filter((s) => s.clientId === c.id);
    }
    const order = ["retard", "semaine", "mois", "examiner", "tard"];
    list.sort((x, y) => order.indexOf(x.horizon) - order.indexOf(y.horizon) || (clientById(y.clientId)?.net ?? 0) - (clientById(x.clientId)?.net ?? 0));
    return { total: list.length, signaux: list.slice(0, 25).map(signalOut), tronque: list.length > 25 };
  },

  operations_en_cours() {
    return {
      total: operations.length,
      operations: operations.map((o) => {
        const c = clientById(o.clientId);
        return { foyer: c ? ref(c) : null, type: o.type, libelle: o.libelle, montant: euro(o.montant), etape: o.etapeLabel, echeance: o.echeance };
      }),
    };
  },

  agenda(a) {
    const jours = int(a.jours, 30, 1, 365);
    const list = agenda.filter((r) => {
      const d = daysBetween(TODAY, r.date);
      return d >= 0 && d <= jours;
    });
    return { horizon_jours: jours, rendez_vous: list.map((r) => ({ date: r.date, foyer: ref(r.client), objet: r.objet })) };
  },
};

/** Exécute un outil et renvoie son résultat en JSON (jamais d'exception : une erreur devient un résultat). */
export function runTool(name: string, rawArgs: unknown, ctx: Ctx): string {
  const impl = IMPL[name];
  let out: unknown;
  if (!impl) out = { erreur: `Outil inconnu : ${name}` };
  else {
    let args: Args = {};
    if (typeof rawArgs === "string") {
      try {
        const p = rawArgs.trim() ? JSON.parse(rawArgs) : {};
        args = p && typeof p === "object" ? p : {};
      } catch {
        args = {};
      }
    } else if (rawArgs && typeof rawArgs === "object") args = rawArgs as Args;
    try {
      out = impl(args, ctx);
    } catch {
      out = { erreur: "L'outil n'a pas pu lire ces données." };
    }
  }
  let json = JSON.stringify(out);
  if (json.length > LIMITS.maxContent) json = json.slice(0, LIMITS.maxContent - 40) + '…" (résultat tronqué)';
  return json;
}

/** Texte court affiché pendant qu'un outil travaille. */
export function toolActivity(name: string, rawArgs: unknown): string {
  let a: Args = {};
  try {
    a = typeof rawArgs === "string" ? JSON.parse(rawArgs || "{}") : ((rawArgs as Args) ?? {});
  } catch {
    /* arguments illisibles : libellé générique */
  }
  const who = typeof a.foyer === "string" ? findClient(a.foyer)?.nom : undefined;
  switch (name) {
    case "synthese_cabinet":
      return "Vue d'ensemble du cabinet";
    case "chercher_foyers":
      return "Recherche dans les foyers";
    case "fiche_foyer":
      return who ? `Fiche de ${who}` : "Lecture d'une fiche";
    case "echeances_pieces":
      return who ? `Pièces de ${who}` : "Échéances des pièces";
    case "signaux":
      return "Signaux du portefeuille";
    case "operations_en_cours":
      return "Opérations en cours";
    case "agenda":
      return "Agenda des rendez-vous";
    default:
      return "Consultation des données";
  }
}
