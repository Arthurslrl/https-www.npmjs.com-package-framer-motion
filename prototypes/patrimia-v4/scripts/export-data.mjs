/* Exporte un instantané des données de la v3 (24 foyers fictifs) en JSON pour la v4.
   Le moteur de la v3 (règles de conformité, signaux) est exécuté tel quel dans une sandbox Node,
   pour que les deux versions affichent exactement les mêmes chiffres. Rien ici n'est réel. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const v3 = path.resolve(here, "../../patrimia-v3/js");
const store = {};
const ctx = {
  console,
  localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v), removeItem: (k) => delete store[k] },
  document: { createElement: () => ({ getContext: () => null }) },
  navigator: { platform: "node" },
  location: { hash: "" },
  setTimeout, clearTimeout,
};
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ["data.js", "data-plus.js", "core.js", "intel.js"]) {
  vm.runInContext(fs.readFileSync(path.join(v3, f), "utf8"), ctx, { filename: f });
}
ctx.P.load();
const P = ctx.P, PD = ctx.PD, S = P.S;

const statusOf = { bad: "regulariser", warn: "renouveler", wait: "client", ok: "ajour" };
const famOf = (t) => (PD.actifTypes[t] || PD.actifTypes.liq).famille;

const clients = P.scoped().map((c) => {
  const cs = P.clientState(c);
  const rdv = S.rdv[c.id] && S.rdv[c.id].date >= P.TODAY ? S.rdv[c.id] : null;
  const events = [];
  const kindOf = (a) => /^Opération|^Patrimoine|^Placement/.test(a) ? "operation" : /Mail|Relance|Campagne/.test(a) ? "mail" : /Signature|classé|Document|Pièce|Collecte/i.test(a) ? "conformite" : "note";
  S.journal.filter((j) => j.cid === c.id && !/^(Appel noté|Rendez-vous noté|Note ajoutée)$/.test(j.action))
    .forEach((j) => events.push({ date: j.t.slice(0, 10), kind: kindOf(j.action), title: j.action.replace(/^Opération : (.)/, (m, x) => "Opération " + x), detail: j.detail || "" }));
  c.mails.forEach((m) => events.push({ date: m.date, kind: "mail", title: "Mail reçu", detail: m.objet }));
  S.notes.filter((n) => n.cid === c.id).forEach((n) => events.push({ date: n.date, kind: n.type === "Rendez-vous" ? "rdv" : n.type === "Appel" ? "appel" : "note", title: n.type, detail: n.texte }));
  if (c.dernierRdv && !events.some((e) => e.kind === "rdv" && e.date === c.dernierRdv)) events.push({ date: c.dernierRdv, kind: "rdv", title: "Rendez-vous", detail: "Bilan avec " + P.consName(c.conseiller) });
  // Signatures de documents : regroupées par date, pour une frise lisible.
  const byDate = {};
  cs.ds.forEach((d) => { if (d.date && d.key !== "cni" && d.date < P.TODAY) (byDate[d.date] = byDate[d.date] || []).push(d.court); });
  Object.entries(byDate).forEach(([date, list]) => {
    if (!events.some((e) => e.date === date && e.kind === "conformite")) events.push({ date, kind: "conformite", title: list.length > 1 ? list.length + " documents signés" : "Document signé", detail: list.join(", ") });
  });
  if (c.depuis) events.push({ date: c.depuis, kind: "entree", title: "Entrée en relation", detail: "Avec " + P.consName(c.conseiller) });
  events.sort((a, b) => (a.date < b.date ? 1 : -1));
  return {
    id: c.id,
    nom: P.fullName(c),
    prenom: c.prenom,
    initiales: P.initials(c),
    age: P.age(c),
    situation: P.situationLine(c),
    profession: c.profession,
    ville: c.ville,
    conseiller: c.conseiller,
    clientDepuis: c.depuis || null,
    net: P.actifNet(c),
    brut: P.brut(c),
    encours: P.encours(c),
    liquidites: P.liquidites(c),
    revenus: c.revenus || 0,
    profil: c.profil || "",
    familles: P.familles(c).map((f) => ({ famille: f.k, montant: f.m })),
    actifs: c.actifs.map((a) => ({ type: a.type, libelle: a.libelle, etab: a.etab || "", montant: a.montant, famille: famOf(a.type) })),
    statut: statusOf[cs.st],
    statutTexte: cs.txt,
    docs: cs.ds.filter((d) => d.st !== "none").map((d) => ({ key: d.key, label: d.court, statut: d.st === "none" ? "nonrequis" : statusOf[d.st], texte: d.txt, date: d.date, expiration: d.exp, joursRestants: d.left })),
    dernierContact: P.dernierContact(c),
    prochainRdv: rdv ? { date: rdv.date, objet: rdv.objet } : null,
    enfants: c.enfants || 0,
    situationFamiliale: c.situation || "",
    evenements: events.slice(0, 16),
  };
});

const KIND = { echeance: "echeance", risque: "risque", opportunite: "opportunite", evenement: "evenement" };
const signaux = P.signals.all().map((s) => ({
  id: s.id, clientId: s.cid || null, type: KIND[s.kind], horizon: s.h, titre: s.title, detail: s.detail,
  echeance: s.due || null, action: s.act ? s.act.label : null, pourquoi: s.why || [],
}));

const ops = S.ops.map((o) => ({ id: o.id, clientId: o.cid, type: P.OP_TYPES[o.type] || o.type, libelle: o.libelle, montant: o.montant, etape: o.etape, etapeLabel: P.ETAPES[o.etape], echeance: o.echeance }));
const echeances = P.echeances(12).map((x) => ({ clientId: x.c.id, doc: x.d.court, docKey: x.d.key, statut: statusOf[x.d.st] || x.d.st, date: x.date, enRetard: x.overdue }));

const snapshot = {
  genereLe: P.TODAY,
  aujourdhui: P.TODAY,
  cabinet: { nom: PD.cabinet.nom, ville: PD.cabinet.ville || "" },
  utilisateur: { prenom: PD.utilisateur.prenom, nom: PD.utilisateur.nom, role: PD.utilisateur.role, initiales: PD.utilisateur.ini },
  conseillers: PD.conseillers.map((a) => ({ id: a.id, nom: a.prenom + " " + a.nom, initiales: a.ini || (a.prenom[0] + a.nom[0]) })),
  documents: PD.docTypes.map((d) => ({ key: d.key, label: d.court, labelLong: d.label, validiteMois: d.mois })),
  clients, signaux, operations: ops, echeances,
};
const out = path.resolve(here, "../src/data/snapshot.json");
fs.writeFileSync(out, JSON.stringify(snapshot, null, 1));
const tot = (k) => clients.reduce((s, c) => s + c[k], 0);
console.log("clients", clients.length, "net", tot("net"), "encours", tot("encours"), "signaux", signaux.length, "ops", ops.length, "echeances", echeances.length, "->", path.relative(process.cwd(), out), fs.statSync(out).size, "octets");
