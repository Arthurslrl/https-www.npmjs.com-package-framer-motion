/* Patrimia v3 - cœur : état, règles de conformité, campagnes, opérations, relation, IA.
   Ce fichier ne dessine rien. Les fonctions qui touchent au navigateur (stockage, canvas)
   sont protégées pour que la logique reste testable hors de la page. */
(function () {
  "use strict";
  const PD = window.PD;
  const P = (window.P = window.P || {});
  const { iso, parse, today, addDays, addMonths, daysBetween } = PD;
  const T = today();
  const TODAY = iso(T);
  const KEY = "patrimia-v3";
  const VERSION = 1;

  /* ================= Formats ================= */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const NF0 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
  const NF1 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const NF2 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const DF2 = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit" });
  const eur = (n) => NF0.format(Math.round(n || 0)) + " €";
  const eurK = (n) => { const a = Math.abs(n || 0); if (a >= 1e6) return NF2.format(n / 1e6) + " M€"; if (a >= 1e4) return NF0.format(Math.round(n / 1000)) + " k€"; return eur(n); };
  const pct = (x) => NF0.format(Math.round((x || 0) * 100)) + " %";
  const pct1 = (x) => NF1.format((x || 0) * 100) + " %";
  const num = (n) => NF0.format(Math.round(n || 0));
  const fdate = (s) => s ? parse(s.slice(0, 10)).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "";
  const fday = (s) => s ? parse(s.slice(0, 10)).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "";
  const flong = (s) => s ? parse(s.slice(0, 10)).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) : "";
  const fshort = (s) => s ? DF2.format(parse(s.slice(0, 10))) : "";
  const fmonth = (s) => s ? parse(s.slice(0, 10)).toLocaleDateString("fr-FR", { month: "short" }).replace(".", "") : "";
  function rel(s) {
    if (!s) return "";
    const d = daysBetween(TODAY, s.slice(0, 10));
    if (d === 0) return "aujourd'hui";
    if (d === 1) return "demain";
    if (d === -1) return "hier";
    const a = Math.abs(d);
    if (a < 45) return d > 0 ? "dans " + a + " j" : "il y a " + a + " j";
    if (a < 730) { const m = Math.round(a / 30.44); return d > 0 ? "dans " + m + " mois" : "il y a " + m + " mois"; }
    const y = Math.round(a / 365.25);
    return d > 0 ? "dans " + y + " ans" : "il y a " + y + " ans";
  }
  const nowStamp = () => { const d = new Date(); return iso(d) + " " + PD.pad(d.getHours()) + ":" + PD.pad(d.getMinutes()); };
  const plural = (n, s, p) => n + " " + (n > 1 ? (p || s + "s") : s);
  const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const uid = (p) => p + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);

  /* ================= Personnes ================= */
  const me = PD.utilisateur.prenom + " " + PD.utilisateur.nom;
  function ageAt(naissance, at) { const b = parse(naissance); const t = at ? parse(at) : T; let a = t.getFullYear() - b.getFullYear(); if (t < new Date(t.getFullYear(), b.getMonth(), b.getDate())) a--; return a; }
  const age = (c) => ageAt(c.naissance);
  const cons = (id) => PD.conseillers.find((a) => a.id === id) || PD.conseillers[0];
  const consName = (id) => { const a = cons(id); return a.prenom + " " + a.nom; };
  const fullName = (c) => c ? c.prenom + " " + c.nom : "";
  const initials = (c) => (c.prenom[0] + c.nom[0]).toUpperCase();

  /* Foyer : conjoint ou partenaire, enfants (prénoms et âges stables, inventés) */
  function foyer(c) {
    const out = [];
    const cj = PD.plus.conjoints[c.id];
    if (cj) {
      const pacs = /^Pacs/.test(c.situation);
      out.push({ role: pacs ? "Partenaire de PACS" : c.civ === "M." ? "Épouse" : "Époux", prenom: cj[0], nom: cj[2] || c.nom, age: ageAt(cj[1]) });
    }
    const idx = Number(c.id.slice(1));
    const ca = age(c);
    let a = Math.max(1, ca - 29 - (idx % 4));
    for (let k = 0; k < c.enfants; k++) {
      out.push({ role: "Enfant", prenom: PD.plus.prenomsEnfants[(idx * 3 + k) % 12], nom: c.nom, age: a });
      a = Math.max(0, a - 2 - ((idx + k) % 3));
    }
    return out;
  }
  const situationLine = (c) => {
    const cj = PD.plus.conjoints[c.id];
    const parts = [age(c) + " ans", cj ? c.situation.replace(/\s*\(.*\)/, "") + (cj ? " à " + cj[0] : "") : c.situation];
    parts.push(c.enfants ? plural(c.enfants, "enfant") : "sans enfant");
    return parts.join(", ");
  };

  /* ================= État ================= */
  const S = {};
  function defaultSettings() {
    const docs = {};
    PD.docTypes.forEach((t) => { docs[t.key] = { mois: t.mois, requis: t.requis, seuil: t.seuil || 150000 }; });
    return {
      docs, alerte: 60, relances: [3, 7, 14], autoRelance: true,
      seuils: { liqMois: 9, liqMin: 50000, concPart: 0.4, concMin: 300000, transNet: 2000000, bilanJours: 365 },
      connexions: { wealthcome: true, harvest: false, outlook: true, gmail: false, dossier: true, yousign: true }
    };
  }
  function between(a, b, i) { return a + ((i * 7 + 3) % (b - a + 1)); }

  function fresh() {
    return {
      v: VERSION, clients: clone(PD.clients), campagnes: [], journal: [], settings: defaultSettings(), scope: "all",
      collected: {}, results: {}, ops: [], notes: [], rdv: {}, sig: {}, seen: {}
    };
  }
  function seed() {
    Object.keys(S).forEach((k) => delete S[k]);
    Object.assign(S, fresh());
    const L = (t, who, action, cid, detail) => S.journal.push({ t, who, action, cid, detail });

    // Campagne de fin d'année déjà en cours (les trois dossiers de démonstration IA restent hors campagne)
    const cand = S.clients.filter((c) => !["c03", "c07", "c12"].includes(c.id) && docsOf(c).some((d) => d.st === "bad")).slice(0, 7);
    const sent = iso(addDays(T, -18));
    const flow = ["classe", "classe", "signe", "signe", "ouvert", "relance", "envoye"];
    const items = cand.map((c, i) => {
      const keys = docsOf(c).filter((d) => d.st === "bad" || d.st === "warn").map((d) => d.key);
      const st = flow[i] || "envoye";
      const it = { cid: c.id, docs: keys, statut: st, envoye: sent, relances: [], ouvert: null, signe: null, classe: null };
      if (st !== "envoye") it.ouvert = iso(addDays(T, -between(10, 16, i)));
      if (st === "relance") { it.relances = [iso(addDays(T, -15)), iso(addDays(T, -11))]; it.ouvert = null; }
      if (st === "envoye") it.relances = [iso(addDays(T, -15)), iso(addDays(T, -11)), iso(addDays(T, -4))];
      if (st === "signe" || st === "classe") it.signe = iso(addDays(T, -between(4, 9, i)));
      if (st === "classe") it.classe = iso(addDays(T, -between(1, 3, i)));
      keys.forEach((k) => {
        const d = c.docs[k];
        if (st === "classe") { d.date = it.classe; if (k === "cni") d.exp = iso(addMonths(T, 118)); delete d.attente; delete d.signe; }
        else if (st === "signe") { d.signe = it.signe; d.attente = "k1"; }
        else d.attente = "k1";
      });
      const m = templateMail(c, keys, "cordial");
      it.objet = m.objet; it.corps = m.corps;
      return it;
    });
    S.campagnes.push({ id: "k1", nom: "Renouvellement de fin d'année", cree: sent, par: me, canal: "Mail et espace client sécurisé", items });
    L(sent + " 09:02", me, "Campagne lancée", null, "Renouvellement de fin d'année : " + items.length + " clients, " + items.reduce((n, x) => n + x.docs.length, 0) + " documents");
    items.forEach((it) => {
      const c = byId(it.cid);
      L(sent + " 09:03", "Patrimia", "Mail envoyé", c.id, "Demande de mise à jour (" + it.docs.length + " documents)");
      it.relances.forEach((r) => L(r + " 08:30", "Patrimia", "Relance automatique", c.id, "Relance par mail"));
      if (it.ouvert) L(it.ouvert + " 18:41", fullName(c), "Espace client consulté", c.id, "Le client a ouvert son lien sécurisé");
      if (it.signe) L(it.signe + " 20:15", fullName(c), "Signature électronique", c.id, it.docs.length + " documents signés");
      if (it.classe) L(it.classe + " 10:05", me, "Documents classés", c.id, "Ajoutés au dossier client, échéances recalculées");
    });

    // Opérations en cours, avec leur historique d'étapes
    PD.plus.operations.forEach((o) => {
      const op = clone(o);
      op.hist = [{ d: op.cree, e: 0 }];
      const span = Math.max(1, daysBetween(op.cree, op.etape === 3 ? op.echeance : TODAY));
      for (let e = 1; e <= op.etape; e++) op.hist.push({ d: iso(addDays(parse(op.cree), Math.round((span * e) / (op.etape + 1)))), e });
      S.ops.push(op);
      const c = byId(op.cid);
      const who = consName(c.conseiller);
      L(op.cree + " 10:30", who, "Opération ouverte", c.id, op.libelle + (op.montant ? " : " + eur(op.montant) : ""));
      op.hist.slice(1).forEach((h) => L(h.d + " 15:10", who, "Opération : " + ETAPES[h.e].toLowerCase(), c.id, op.libelle));
    });

    // Rendez-vous planifiés et notes d'échanges
    Object.keys(PD.plus.prochainsRdv).forEach((cid) => { const r = PD.plus.prochainsRdv[cid]; S.rdv[cid] = { date: r[0], objet: r[1] }; });
    Object.keys(PD.plus.notes).forEach((cid) => PD.plus.notes[cid].forEach((n, i) => {
      const c = byId(cid);
      S.notes.push({ id: "n" + cid + i, cid, date: n[0], type: n[1], texte: n[2], who: consName(c.conseiller) });
      if (n[1] === "Rendez-vous" && n[0] > c.dernierRdv) c.dernierRdv = n[0];
    }));

    L(byId("c01").dernierRdv + " 11:20", "Hélène Marchetti", "Rendez-vous noté", "c01", "Bilan annuel, aucun changement de situation");
    L(iso(addDays(T, -1)) + " 16:48", me, "Règle modifiée", null, "Justificatif de domicile : validité 12 mois");
    S.journal.sort((a, b) => (a.t < b.t ? 1 : -1));
  }
  function load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { d = null; }
    if (d && d.v === VERSION && Array.isArray(d.clients)) { Object.keys(S).forEach((k) => delete S[k]); Object.assign(S, fresh(), d); S.settings = Object.assign(defaultSettings(), d.settings); }
    else seed();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* stockage indisponible : la démo fonctionne quand même, sans mémoire */ } }
  function wipe() { try { localStorage.removeItem(KEY); } catch (e) { /* rien à effacer */ } seed(); }
  function log(action, cid, detail, who) { S.journal.unshift({ t: nowStamp(), who: who || me, action, cid: cid || null, detail: detail || "" }); }

  const byId = (id) => S.clients.find((c) => c.id === id);
  const scoped = () => S.clients.filter((c) => S.scope === "all" || c.conseiller === S.scope);
  const inScope = (cid) => !cid || S.scope === "all" || (byId(cid) || {}).conseiller === S.scope;
  const scopeLabel = () => S.scope === "all" ? "Tout le cabinet" : consName(S.scope);

  /* ================= Patrimoine ================= */
  const AT = (t) => PD.actifTypes[t] || PD.actifTypes.liq;
  const FAM_ORDER = ["Immobilier", "Financier", "Liquidités", "Professionnel"];
  const FIN = ["av", "per", "pea", "cto", "ees", "scpi"];
  const sumOf = (arr) => arr.reduce((s, a) => s + (a.montant || 0), 0);
  const encours = (c) => sumOf(c.actifs.filter((a) => a.gere && a.montant > 0));
  const brut = (c) => sumOf(c.actifs.filter((a) => a.montant > 0));
  const passif = (c) => -sumOf(c.actifs.filter((a) => a.montant < 0));
  const actifNet = (c) => sumOf(c.actifs);
  const liquidites = (c) => sumOf(c.actifs.filter((a) => a.type === "liq" && a.montant > 0));
  function familles(c) {
    const fam = {};
    c.actifs.filter((a) => a.montant > 0).forEach((a) => { const f = AT(a.type).famille; fam[f] = (fam[f] || 0) + a.montant; });
    return FAM_ORDER.filter((f) => fam[f]).map((f) => ({ k: f, m: fam[f] }));
  }
  function dominante(c) {
    const f = familles(c); const b = brut(c);
    if (!f.length || !b) return { k: "Aucun actif", p: 0 };
    const top = f.slice().sort((x, y) => y.m - x.m)[0];
    return { k: top.k, p: top.m / b };
  }
  function parEtab(c) {
    const fin = c.actifs.filter((a) => FIN.includes(a.type) && a.montant > 0 && a.etab);
    const tot = sumOf(fin); const by = {};
    fin.forEach((a) => { by[a.etab] = (by[a.etab] || 0) + a.montant; });
    return { tot, list: Object.keys(by).map((k) => ({ k, m: by[k], p: tot ? by[k] / tot : 0 })).sort((a, b) => b.m - a.m) };
  }

  /* ================= Règles et statuts de conformité ================= */
  const rule = (key) => { const t = PD.docTypes.find((x) => x.key === key); return Object.assign({}, t, S.settings ? S.settings.docs[key] : {}); };
  const isRequired = (c, r) => r.requis === "toujours" || (r.requis === "seuil" && encours(c) >= Number(r.seuil || 0));
  function docStatus(c, key) {
    const r = rule(key);
    const d = c.docs[key] || {};
    const req = isRequired(c, r);
    let exp = null;
    if (d.date) exp = key === "cni" ? d.exp : iso(addMonths(parse(d.date), Number(r.mois) || 24));
    const left = exp ? daysBetween(TODAY, exp) : null;
    const o = { key, label: r.label, court: r.court, req, date: d.date || null, exp, left };
    if (d.signe) return Object.assign(o, { st: "wait", txt: "Signé, à classer", signe: true });
    if (d.attente) return Object.assign(o, { st: "wait", txt: "Chez le client" });
    if (!d.date) return Object.assign(o, req ? { st: "bad", txt: "Manquant" } : { st: "none", txt: "Non requis" });
    if (!req) return Object.assign(o, { st: "none", txt: "Non requis" });
    if (left < 0) return Object.assign(o, { st: "bad", txt: "Expiré" });
    if (left <= S.settings.alerte) return Object.assign(o, { st: "warn", txt: "À renouveler" });
    return Object.assign(o, { st: "ok", txt: "À jour" });
  }
  const docsOf = (c) => PD.docTypes.map((t) => docStatus(c, t.key));
  function clientState(c) {
    const ds = docsOf(c);
    const n = { ok: 0, warn: 0, bad: 0, wait: 0, none: 0 };
    ds.forEach((d) => n[d.st]++);
    const st = n.bad ? "bad" : n.warn ? "warn" : n.wait ? "wait" : "ok";
    const signe = ds.filter((d) => d.signe).length;
    const txt = { bad: plural(n.bad, "à régulariser", "à régulariser"), warn: plural(n.warn, "à renouveler", "à renouveler"), wait: signe ? plural(signe, "signé à classer", "signés à classer") : "Chez le client", ok: "À jour" }[st];
    return { ds, n, st, txt, signe };
  }
  const GEN = ["der", "lm", "recueil", "profil", "esg", "lcb"];

  /* ================= Campagnes et envois ================= */
  function templateMail(c, keys, ton) {
    const a = cons(c.conseiller);
    const lst = keys.map((k) => "- " + rule(k).label).join("\n");
    const hello = ton === "formel" ? "Madame, Monsieur," : "Bonjour " + c.civ + " " + c.nom + ",";
    const bref = ton === "bref";
    const corps = hello + "\n\n" +
      (bref ? "Quelques documents de votre dossier sont à mettre à jour :\n" : "Dans le cadre du suivi réglementaire de votre dossier, " + (keys.length > 1 ? "quelques documents doivent" : "un document doit") + " être mis à jour :\n") + lst + "\n\n" +
      (bref ? "Tout est pré-rempli : vérifiez et signez en ligne en quelques minutes.\n\n" : "Vos informations sont déjà pré-remplies : il vous suffit de les vérifier, d'ajouter si besoin un justificatif, puis de signer en ligne. Comptez environ 5 minutes.\n\n") +
      (ton === "formel" ? "Je vous prie d'agréer, Madame, Monsieur, l'expression de mes salutations distinguées." : bref ? "Merci,\n" : "Je reste à votre disposition pour toute question.\n\nBien cordialement,") + "\n" +
      a.prenom + " " + a.nom + "\n" + PD.cabinet.nom;
    return { objet: "Mise à jour de votre dossier patrimonial", corps };
  }
  function campStats(k) {
    const its = k.items.filter((i) => inScope(i.cid));
    const n = { total: its.length, envoye: 0, ouvert: 0, signe: 0, classe: 0, relance: 0 };
    its.forEach((i) => n[i.statut]++);
    n.attente = n.envoye + n.relance;
    n.docs = its.reduce((s, i) => s + i.docs.length, 0);
    return n;
  }
  function nextRelance(it) {
    if (!["envoye", "ouvert", "relance"].includes(it.statut)) return null;
    if (it.appel) return null;
    const idx = it.relances.length;
    const cad = S.settings.relances;
    if (idx >= cad.length) return "appel";
    return iso(addDays(parse(it.envoye), Number(cad[idx])));
  }
  function openItem(cid) { let o = null; S.campagnes.forEach((k) => k.items.forEach((it) => { if (it.cid === cid && ["envoye", "relance", "ouvert", "signe"].includes(it.statut)) o = { k, it }; })); return o; }
  function individualCampaign() {
    let k = S.campagnes.find((x) => x.id === "k0");
    if (!k) { k = { id: "k0", nom: "Envois à l'unité", cree: TODAY, par: me, canal: "Mail et espace client sécurisé", items: [] }; S.campagnes.push(k); }
    return k;
  }
  function sendOne(cid, keys) {
    const c = byId(cid);
    const k = individualCampaign();
    let it = k.items.find((i) => i.cid === cid && ["envoye", "relance", "ouvert"].includes(i.statut));
    if (!it) { it = Object.assign({ cid, docs: [], statut: "envoye", envoye: TODAY, relances: [], ouvert: null, signe: null, classe: null }, templateMail(c, keys, "cordial")); k.items.push(it); }
    keys.forEach((key) => { if (!it.docs.includes(key)) it.docs.push(key); c.docs[key] = c.docs[key] || {}; c.docs[key].attente = k.id; });
    it.corps = templateMail(c, it.docs, "cordial").corps;
    log("Mail envoyé", cid, "Demande de signature : " + keys.map((x) => rule(x).court).join(", "));
    return it;
  }
  function stamp(c, key) { const d = c.docs[key] = c.docs[key] || {}; d.date = TODAY; if (key === "cni") d.exp = iso(addMonths(T, 120)); delete d.attente; delete d.signe; }
  function classerItem(it) {
    const c = byId(it.cid);
    it.statut = "classe"; it.classe = TODAY;
    it.docs.forEach((key) => stamp(c, key));
    log("Documents classés", c.id, plural(it.docs.length, "document ajouté", "documents ajoutés") + " au dossier, échéances recalculées");
  }
  function signItem(it, who) {
    const c = byId(it.cid);
    it.statut = "signe"; it.signe = TODAY; if (!it.ouvert) it.ouvert = TODAY;
    it.docs.forEach((key) => { c.docs[key] = c.docs[key] || {}; c.docs[key].signe = TODAY; c.docs[key].attente = c.docs[key].attente || "k"; });
    log("Signature électronique", c.id, plural(it.docs.length, "document signé", "documents signés"), who || fullName(c));
  }
  function classerClient(cid) {
    const c = byId(cid); let n = 0;
    Object.keys(c.docs).forEach((k) => { if (c.docs[k].signe) { stamp(c, k); n++; } });
    S.campagnes.forEach((k) => k.items.forEach((it) => { if (it.cid === c.id && it.statut === "signe") { it.statut = "classe"; it.classe = TODAY; } }));
    if (n) log("Documents classés", c.id, plural(n, "document ajouté", "documents ajoutés") + " au dossier, échéances recalculées");
    return n;
  }
  function classerTout(kid) {
    let n = 0;
    S.campagnes.filter((k) => !kid || k.id === kid).forEach((k) => k.items.filter((i) => i.statut === "signe" && inScope(i.cid)).forEach((it) => { classerItem(it); n++; }));
    return n;
  }
  function relancer(kid, cid) {
    const k = S.campagnes.find((x) => x.id === kid); const it = k && k.items.find((i) => i.cid === cid && ["envoye", "relance", "ouvert"].includes(i.statut));
    if (!it) return false;
    it.relances.push(TODAY); if (it.statut === "envoye") it.statut = "relance";
    log("Relance manuelle", it.cid, "Relance par mail");
    return true;
  }
  function relancesDues() {
    const out = [];
    S.campagnes.forEach((k) => k.items.forEach((it) => { const n = nextRelance(it); if (n && n !== "appel" && n <= TODAY && inScope(it.cid)) out.push({ k, it }); }));
    return out;
  }
  function relancerDues() {
    const due = relancesDues();
    due.forEach(({ it }) => { it.relances.push(TODAY); if (it.statut === "envoye") it.statut = "relance"; log("Relance automatique", it.cid, "Relance par mail", "Patrimia"); });
    return due.length;
  }
  function appelsDus() {
    const out = [];
    S.campagnes.forEach((k) => k.items.forEach((it) => { if (nextRelance(it) === "appel" && inScope(it.cid)) out.push({ k, it }); }));
    return out;
  }
  function simuler(kid) {
    const k = S.campagnes.find((x) => x.id === kid); let n = 0;
    k.items.forEach((it) => {
      const r = Math.random();
      if ((it.statut === "envoye" || it.statut === "relance") && r < 0.6) { it.statut = "ouvert"; it.ouvert = TODAY; log("Espace client consulté", it.cid, "Le client a ouvert son lien sécurisé", fullName(byId(it.cid))); n++; }
      else if (it.statut === "ouvert" && r < 0.7) { signItem(it); n++; }
    });
    return n;
  }
  function launchCampaign(nom, chosen, drafts) {
    const id = "k" + (S.campagnes.length + 1) + Date.now().toString(36).slice(-3);
    const k = { id, nom: nom || "Campagne", cree: TODAY, par: me, canal: "Mail et espace client sécurisé", items: [] };
    chosen.forEach((x) => {
      const d = (drafts && drafts[x.c.id]) || templateMail(x.c, x.keys, "cordial");
      k.items.push({ cid: x.c.id, docs: x.keys, statut: "envoye", envoye: TODAY, relances: [], ouvert: null, signe: null, classe: null, objet: d.objet, corps: d.corps });
      x.keys.forEach((key) => { x.c.docs[key] = x.c.docs[key] || {}; x.c.docs[key].attente = id; });
      log("Mail envoyé", x.c.id, "Campagne " + k.nom + " : " + plural(x.keys.length, "document"));
    });
    S.campagnes.push(k);
    log("Campagne lancée", null, k.nom + " : " + plural(chosen.length, "client"));
    return k;
  }
  /* Candidats d'une campagne selon des critères */
  function candidates(crit) {
    return scoped().map((c) => {
      const keys = docsOf(c).filter((d) => crit.docs.includes(d.key) && ((crit.bad && d.st === "bad") || (crit.warn && (d.st === "warn" || (d.st === "ok" && d.left !== null && d.left <= crit.jours))))).map((d) => d.key);
      return { c, keys };
    }).filter((x) => x.keys.length);
  }

  /* Échéances de documents à venir (pour l'échéancier) */
  function echeances(horizonMois) {
    const end = iso(addMonths(T, horizonMois || 12));
    const out = [];
    scoped().forEach((c) => docsOf(c).forEach((d) => {
      if (!d.req || d.st === "none") return;
      if (d.st === "wait") return;
      if (d.st === "bad") out.push({ c, d, date: d.exp || null, overdue: true });
      else if (d.exp && d.exp <= end) out.push({ c, d, date: d.exp, overdue: false });
    }));
    return out.sort((a, b) => (a.date || "0") < (b.date || "0") ? -1 : 1);
  }

  /* Champs pré-remplis d'un document réglementaire */
  function docFields(c, key) {
    const a = cons(c.conseiller);
    const fam = familles(c);
    const info = (re) => (c.infos || []).find((i) => re.test(i.libelle));
    const objectif = info(/objectif/i);
    const fields = [["Client", c.civ + " " + fullName(c)], ["Né(e) le", fdate(c.naissance)], ["Adresse", c.adresse + ", " + c.cp + " " + c.ville], ["Situation familiale", c.situation], ["Enfants", String(c.enfants)], ["Profession", c.profession], ["Revenus annuels", eur(c.revenus)]];
    if (key === "recueil" || key === "lcb") fam.forEach((f) => fields.push(["Patrimoine " + f.k.toLowerCase(), eur(f.m)]));
    if (key === "profil" || key === "recueil") fields.push(["Profil investisseur", c.profil]);
    if (key === "recueil") fields.push(["Objectifs patrimoniaux", objectif ? objectif.valeur : (PD.plus.objectifs[c.id] || []).join(", ")]);
    if (key === "esg") fields.push(["Préférences de durabilité", ""]);
    if (key === "lcb") { const o = info(/origine/i); fields.push(["Origine des fonds", o ? o.valeur : ""]); }
    if (key === "der" || key === "lm") fields.push(["Conseiller", a.prenom + " " + a.nom + ", " + PD.cabinet.nom], ["Immatriculation", PD.cabinet.orias]);
    const miss = fields.filter((f) => !f[1]).length;
    return { fields, miss, pct: Math.round(((fields.length - miss) / fields.length) * 100) };
  }

  /* ================= Opérations ================= */
  const ETAPES = ["À préparer", "Proposée", "En signature", "Exécutée"];
  const OP_TYPES = {
    placement: "Placement de trésorerie", versement: "Versement", souscription: "Souscription", arbitrage: "Arbitrage",
    rachat: "Rachat partiel", donation: "Donation", profil: "Révision du profil", bilan: "Bilan patrimonial"
  };
  const SUPPORTS = { "": "Aucun support à créer", av: "Assurance-vie", per: "PER", scpi: "SCPI", cto: "Compte-titres", pea: "PEA" };
  const opsOf = (cid) => S.ops.filter((o) => o.cid === cid);
  const opsEnCours = () => S.ops.filter((o) => o.etape < 3 && inScope(o.cid));
  function createOp(o) {
    const op = {
      id: uid("op"), cid: o.cid, type: o.type, libelle: (o.libelle || OP_TYPES[o.type] || "Opération").slice(0, 90), montant: Math.max(0, Number(o.montant) || 0),
      etape: 0, cree: TODAY, echeance: o.echeance || iso(addDays(T, 21)), origine: o.origine || null, note: (o.note || "").slice(0, 400),
      support: o.support || "", depuisLiq: !!o.depuisLiq, hist: [{ d: TODAY, e: 0 }]
    };
    S.ops.push(op);
    if (op.origine) S.sig[op.origine] = { etat: "converti", op: op.id, d: TODAY };
    log("Opération ouverte", op.cid, op.libelle + (op.montant ? " : " + eur(op.montant) : ""));
    return op;
  }
  function moveOp(id, dir) {
    const op = S.ops.find((x) => x.id === id); if (!op) return null;
    const e = Math.min(3, Math.max(0, op.etape + dir));
    if (e === op.etape) return op;
    op.etape = e; op.hist.push({ d: TODAY, e });
    log(dir > 0 ? "Opération : " + ETAPES[e].toLowerCase() : "Opération revenue à l'étape " + ETAPES[e].toLowerCase(), op.cid, op.libelle);
    if (e === 3) applyOp(op);
    return op;
  }
  /* Exécution : la ligne de patrimoine est créée ou augmentée, les liquidités du foyer sont débitées si demandé */
  function applyOp(op) {
    const c = byId(op.cid);
    if (!c || !op.support || !op.montant || op.applied) return;
    let reste = op.montant;
    if (op.depuisLiq) {
      c.actifs.filter((a) => a.type === "liq" && a.montant > 0).sort((a, b) => b.montant - a.montant).forEach((a) => { const pris = Math.min(a.montant, reste); a.montant -= pris; reste -= pris; a.maj = TODAY; });
    }
    c.actifs.push({ id: uid("o"), type: op.support, libelle: op.libelle, etab: op.etab || "À préciser", montant: op.montant, gere: true, maj: TODAY, op: op.id });
    c.actifs = c.actifs.filter((a) => !(a.type === "liq" && a.montant === 0 && a.maj === TODAY && op.depuisLiq));
    op.applied = true;
    log("Patrimoine mis à jour", c.id, AT(op.support).label + " : " + eur(op.montant) + (op.depuisLiq ? ", financé par les liquidités du foyer" : ""));
  }
  function deleteOp(id) {
    const op = S.ops.find((x) => x.id === id); if (!op) return;
    S.ops = S.ops.filter((x) => x.id !== id);
    if (op.origine && S.sig[op.origine] && S.sig[op.origine].etat === "converti") delete S.sig[op.origine];
    log("Opération abandonnée", op.cid, op.libelle);
  }

  /* ================= Relation : notes et rendez-vous ================= */
  function addNote(cid, type, texte) {
    const n = { id: uid("n"), cid, date: TODAY, type, texte: texte.slice(0, 600), who: me };
    S.notes.unshift(n);
    log(type === "Appel" ? "Appel noté" : type === "Rendez-vous" ? "Rendez-vous noté" : "Note ajoutée", cid, texte.slice(0, 90));
    if (type === "Rendez-vous") { const c = byId(cid); c.dernierRdv = TODAY; if (S.rdv[cid] && S.rdv[cid].date <= TODAY) delete S.rdv[cid]; }
    if (type === "Appel") S.campagnes.forEach((k) => k.items.forEach((it) => { if (it.cid === cid && nextRelance(it) === "appel") it.appel = TODAY; }));
    return n;
  }
  function planRdv(cid, date, objet) {
    S.rdv[cid] = { date, objet: objet.slice(0, 80) || "Rendez-vous" };
    log("Rendez-vous planifié", cid, fdate(date) + " : " + S.rdv[cid].objet);
  }
  const agenda = (jours) => Object.keys(S.rdv).filter((cid) => inScope(cid)).map((cid) => ({ c: byId(cid), r: S.rdv[cid] })).filter((x) => x.r.date >= TODAY && daysBetween(TODAY, x.r.date) <= (jours || 30)).sort((a, b) => a.r.date < b.r.date ? -1 : 1);
  function dernierContact(c) {
    let d = c.dernierRdv || "";
    S.notes.forEach((n) => { if (n.cid === c.id && n.date > d) d = n.date; });
    return d;
  }

  /* ================= IA (Claude dans la page, si la vue l'autorise) ================= */
  const ai = { state: "pending", img: false, sample: null, listeners: [] };
  ai.init = async function () {
    await null;
    try { if (window.claude && window.claude.use) ai.sample = await window.claude.use("sample"); } catch (e) { ai.sample = null; }
    ai.state = ai.sample ? "on" : "off";
    if (ai.sample) { try { const l = await ai.sample.limits(); ai.img = !!(l && l.images); } catch (e) { ai.img = false; } }
    ai.listeners.forEach((f) => f());
  };
  function aiError(e) {
    const code = e && e.code;
    if (["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"].includes(code)) { ai.state = "off"; return "L'IA n'est pas autorisée dans cette vue : le résultat affiché est simulé."; }
    if (code === "rate_limited") return "Trop de demandes à l'IA pour le moment. Réessayez dans un instant.";
    if (code === "images_unavailable" || code === "image_rejected") return "Cette image ne peut pas être envoyée à l'IA (format ou taille). Essayez une autre image.";
    if (code === "invalid_json") return "La réponse de l'IA n'a pas pu être lue. Réessayez.";
    if (code === "refused") return "L'IA a refusé d'analyser ce contenu.";
    return "L'IA n'a pas répondu (" + (code || "erreur") + "). Réessayez.";
  }

  /* ---------- Lecture IA d'un dossier (fiche, mails, fichiers) ---------- */
  const CR = { cid: null, phase: "idle", step: 0, err: "", acc: {}, accA: {} };
  const COLLECTE_STEPS = ["Fiche du logiciel", "Mails et pièces jointes", "Fichiers du dossier", "Comparaison et contrôles"];
  function collectePrompt(c) {
    const fiche = { client: c.civ + " " + fullName(c), naissance: c.naissance, adresse: c.adresse + ", " + c.cp + " " + c.ville, situation: c.situation, enfants: c.enfants, profession: c.profession, revenus_annuels: c.revenus, profil_investisseur: c.profil, patrimoine: c.actifs.map((a) => ({ type: a.type, libelle: a.libelle, etablissement: a.etab, montant: a.montant })) };
    const docs = docsOf(c).map((d) => d.label + " : " + d.txt).join("; ");
    return "Tu es l'assistant de conformité d'un cabinet de conseil en gestion de patrimoine en France. Ton travail : comparer la fiche client du logiciel avec les mails et fichiers du client, et lister uniquement les informations NOUVELLES ou DIFFÉRENTES utiles pour mettre à jour les documents réglementaires (recueil d'informations, profil investisseur, justificatifs, origine des fonds). N'invente rien : chaque information doit venir d'un mail ou d'un fichier ci-dessous. Date du jour : " + TODAY + ".\n\n" +
      "FICHE LOGICIEL (JSON) :\n" + JSON.stringify(fiche) + "\n\nÉTAT DES DOCUMENTS : " + docs + "\n\n" +
      "MAILS :\n" + c.mails.map((m) => "--- Mail du " + m.date + ", objet : " + m.objet + (m.pj.length ? ", pièces jointes : " + m.pj.join(", ") : "") + "\n" + m.corps).join("\n") + "\n\n" +
      "FICHIERS DU DOSSIER :\n" + c.fichiers.map((f) => "--- " + f.nom + " (" + f.date + ") : " + f.texte).join("\n") + "\n\n" +
      'Réponds UNIQUEMENT avec un objet JSON de cette forme : {"champs":[{"cle":"adresse|profession|situation|enfants|revenus|rfr|cni_exp|objectif|risque|origine|autre","libelle":"texte court en français","valeur":"nouvelle valeur","ancienne":"valeur actuelle dans le logiciel ou chaîne vide","source":{"type":"mail|fichier","ref":"objet du mail ou nom du fichier"},"confiance":"haute|moyenne|faible"}],"actifs":[{"type":"rp|locatif|scpi|av|per|pea|cto|ees|liq|pro|credit|conso","libelle":"texte","etab":"établissement ou chaîne vide","montant":nombre,"source":"objet du mail ou nom du fichier"}],"alertes":["phrase courte : incohérence, risque de conformité ou document à redemander"],"manquants":["phrase courte : information encore introuvable"]}. Pour "enfants", mets uniquement le nombre dans valeur. Pour "adresse", écris l\'adresse complète au format "numéro et rue, code postal ville". Au plus 8 champs, 6 actifs, 3 alertes, 3 manquants. Phrases en français simple, sans tiret long.';
  }
  async function runCollecte(cid, fast, onTick) {
    const c = byId(cid);
    Object.assign(CR, { cid, phase: "run", step: 0, err: "", acc: {}, accA: {} });
    S.collected[c.id] = false;
    onTick();
    const tick = setInterval(() => { if (CR.phase !== "run" || CR.cid !== cid) return clearInterval(tick); if (CR.step < 3) { CR.step++; onTick(); } }, fast ? 330 : 800);
    let res = null;
    const hasSrc = c.mails.length || c.fichiers.length;
    if (ai.state === "on" && hasSrc) {
      try { res = await ai.sample.json(collectePrompt(c), { modelTier: "default" }); if (!res || !Array.isArray(res.champs)) throw { code: "invalid_json" }; }
      catch (e) { CR.err = aiError(e); res = null; }
    }
    if (!res) {
      await new Promise((r) => setTimeout(r, ai.state === "on" && hasSrc ? 200 : fast ? 1300 : 3000));
      res = PD.fallbackCollecte[c.id] ? Object.assign({ sim: true }, clone(PD.fallbackCollecte[c.id])) : { sim: true, champs: [], actifs: [], alertes: [], manquants: ["Aucun mail ni fichier relié à ce client dans la démo : seule la fiche du logiciel a été lue."] };
    }
    clearInterval(tick);
    S.results[c.id] = res; CR.phase = "done"; CR.step = 4; save();
    onTick();
  }
  function applyCollecte(cid) {
    const c = byId(cid);
    const r = S.results[c.id]; if (!r) return null;
    let n = 0, m = 0;
    c.infos = c.infos || [];
    (r.champs || []).forEach((x, i) => {
      if (CR.cid === cid && CR.acc[i] === false) return; n++;
      const v = String(x.valeur || "");
      const keep = () => { c.infos = c.infos.filter((y) => y.libelle !== x.libelle); c.infos.push({ libelle: x.libelle, valeur: v }); };
      if (x.cle === "adresse") { const mm = v.match(/^(.*?),?\s*(\d{5})\s+(.+)$/); if (mm) { c.adresse = mm[1].replace(/,\s*$/, ""); c.cp = mm[2]; c.ville = mm[3]; } else c.adresse = v; }
      else if (x.cle === "profession") c.profession = v.slice(0, 80);
      else if (x.cle === "situation") c.situation = v.slice(0, 60);
      else if (x.cle === "enfants" && /^\d+$/.test(v.trim())) c.enfants = Number(v.trim());
      else if (x.cle === "cni_exp") { c.docs.cni = { date: TODAY, exp: iso(addMonths(T, 112)) }; }
      else if (x.cle === "revenus" && /\d/.test(v)) { const nb = Number(v.replace(/[^\d,]/g, "").replace(",", ".")); if (nb) c.revenus = Math.round(/mois|mensuel/i.test(v) ? nb * 12 : nb); keep(); }
      else keep();
    });
    (r.actifs || []).forEach((x, i) => {
      if (CR.cid === cid && CR.accA[i] === false) return; m++;
      const type = PD.actifTypes[x.type] ? x.type : "liq";
      const same = c.actifs.find((a) => a.type === type && x.etab && a.etab && a.etab.toLowerCase() === String(x.etab).toLowerCase() && a.libelle.toLowerCase().includes(String(x.libelle).split(" ")[0].toLowerCase()));
      if (same) { same.montant = Number(x.montant) || same.montant; same.maj = TODAY; same.ia = true; }
      else c.actifs.push({ id: uid("ia") + i, type, libelle: String(x.libelle).slice(0, 80), etab: String(x.etab || "").slice(0, 60), montant: Number(x.montant) || 0, gere: ["av", "per", "scpi", "cto"].includes(type), maj: TODAY, ia: true });
    });
    S.collected[c.id] = true;
    log("Dossier mis à jour par la lecture IA", c.id, plural(n, "information", "informations") + " et " + plural(m, "ligne de patrimoine", "lignes de patrimoine") + " validées");
    return { n, m };
  }

  /* ---------- Lecture IA d'une image (relevé, facture, pièce d'identité) ---------- */
  const IM = { blob: null, name: "", url: "", res: null, phase: "idle", err: "", spec: null, target: null, applied: false };
  const SPECS = [
    { id: "av", label: "Relevé d'assurance-vie", client: "c07" },
    { id: "energie", label: "Facture d'énergie", client: "c03" },
    { id: "pea", label: "Relevé de PEA", client: "c12" }
  ];
  const specCache = {};
  function drawSpec(id) {
    const cv = document.createElement("canvas"); cv.width = 900; cv.height = 1200;
    const g = cv.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, 900, 1200);
    const txt = (s, x, y, size, w, col) => { g.font = (w || 400) + " " + size + "px 'Schibsted Grotesk', Arial, sans-serif"; g.fillStyle = col || "#1d2026"; g.fillText(s, x, y); };
    const line = (y) => { g.fillStyle = "#d9dbe0"; g.fillRect(60, y, 780, 2); };
    const D = (o) => fshort(iso(addDays(T, o))).replace(/\/(\d\d)$/, "/20$1");
    if (id === "av") {
      g.fillStyle = "#123c69"; g.fillRect(0, 0, 900, 120); txt("HORIZON VIE", 60, 75, 40, 700, "#fff"); txt("Assureur fictif pour démonstration", 540, 72, 18, 400, "#cfe0f2");
      txt("Relevé de situation annuel", 60, 190, 34, 600); txt("Contrat Horizon Vie Patrimoine n° HV-88213", 60, 235, 22);
      txt("Souscripteurs : M. Marc Delaunay et Mme Sophie Delaunay", 60, 300, 22); txt("17 rue Principale, 67960 Entzheim", 60, 334, 22);
      line(370); txt("Situation au 30/09", 60, 420, 24, 600); txt("Valeur de rachat", 60, 470, 22); txt("312 480,55 €", 640, 470, 24, 700);
      txt("Versements cumulés", 60, 515, 22); txt("265 000,00 €", 640, 515, 22); txt("Performance 12 mois", 60, 560, 22); txt("+ 4,12 %", 640, 560, 22);
      line(600); txt("Répartition", 60, 650, 24, 600);
      [["Fonds en euros", "187 488,33 €"], ["Unités de compte actions monde", "78 120,14 €"], ["SCPI en unités de compte", "46 872,08 €"]].forEach((r, i) => { txt(r[0], 60, 700 + i * 44, 22); txt(r[1], 640, 700 + i * 44, 22); });
      line(850); txt("Date d'édition : " + D(-40), 60, 900, 20, 400, "#555");
    } else if (id === "energie") {
      g.fillStyle = "#f2c230"; g.fillRect(0, 0, 900, 120); txt("VOLTA ÉNERGIE", 60, 75, 40, 700, "#1d2026"); txt("Fournisseur fictif", 640, 72, 18, 500, "#1d2026");
      txt("Facture d'électricité", 60, 190, 34, 600); txt("Facture n° VE-2025-449120 du " + D(-24), 60, 235, 22);
      txt("Titulaire du contrat : Mme Nathalie Courtois", 60, 300, 22); txt("Adresse de consommation :", 60, 345, 22, 600); txt("3 allée des Peupliers", 60, 380, 22); txt("67400 Illkirch-Graffenstaden", 60, 414, 22);
      line(450); txt("Période : du " + D(-84) + " au " + D(-24), 60, 500, 22); txt("Consommation", 60, 545, 22); txt("1 284 kWh", 640, 545, 22);
      txt("Montant TTC", 60, 590, 24, 600); txt("247,18 €", 640, 590, 24, 700); line(630); txt("Prélèvement le " + D(-10), 60, 680, 20, 400, "#555");
    } else {
      g.fillStyle = "#1f4d3a"; g.fillRect(0, 0, 900, 120); txt("BANQUE ARVEL", 60, 75, 40, 700, "#fff"); txt("Banque fictive", 680, 72, 18, 400, "#cde3d8");
      txt("Relevé de portefeuille PEA", 60, 190, 34, 600); txt("Compte n° PEA 00418 733 (fictif)", 60, 235, 22);
      txt("Titulaire : M. Karim Benali", 60, 300, 22); txt("28 boulevard d'Anvers, 67000 Strasbourg", 60, 334, 22);
      line(370); txt("Valorisation au " + D(-5), 60, 420, 24, 600);
      [["ETF MSCI World", "41 260,00 €"], ["Actions européennes", "18 930,50 €"], ["Liquidités du PEA", "2 114,72 €"]].forEach((r, i) => { txt(r[0], 60, 470 + i * 44, 22); txt(r[1], 640, 470 + i * 44, 22); });
      line(610); txt("Total du portefeuille", 60, 660, 24, 600); txt("62 305,22 €", 640, 660, 24, 700); txt("Date d'ouverture du plan : 14/03/2016", 60, 715, 20, 400, "#555");
    }
    g.save(); g.translate(450, 900); g.rotate(-0.42); g.font = "700 64px 'Schibsted Grotesk', Arial, sans-serif"; g.fillStyle = "rgba(200,40,40,0.16)"; g.textAlign = "center"; g.fillText("SPÉCIMEN", 0, 0); g.font = "600 30px 'Schibsted Grotesk', Arial, sans-serif"; g.fillText("DOCUMENT FICTIF", 0, 48); g.restore();
    return cv;
  }
  function specimenURL(id) { if (!specCache[id]) specCache[id] = drawSpec(id).toDataURL("image/jpeg", 0.82); return specCache[id]; }
  const specimenBlob = (id) => new Promise((res) => drawSpec(id).toBlob((b) => res(b), "image/jpeg", 0.9));
  const fallbackImg = {
    av: { type_document: "Relevé de situation d'assurance-vie", champs: [{ libelle: "Assureur", valeur: "Horizon Vie" }, { libelle: "Contrat", valeur: "Horizon Vie Patrimoine n° HV-88213" }, { libelle: "Souscripteurs", valeur: "Marc et Sophie Delaunay" }, { libelle: "Valeur de rachat au 30/09", valeur: "312 480,55 €" }, { libelle: "Versements cumulés", valeur: "265 000,00 €" }], actifs: [{ type: "av", libelle: "Horizon Vie Patrimoine", etab: "Horizon Vie", montant: 312480.55 }], remarques: "Répartition : 60 % fonds en euros, 25 % actions, 15 % SCPI.", cible: "c07" },
    energie: { type_document: "Facture d'électricité (justificatif de domicile)", champs: [{ libelle: "Titulaire", valeur: "Nathalie Courtois" }, { libelle: "Adresse", valeur: "3 allée des Peupliers, 67400 Illkirch-Graffenstaden" }, { libelle: "Date de facture", valeur: "Il y a 24 jours" }], actifs: [], remarques: "Document de moins de 3 mois : utilisable comme justificatif de domicile.", cible: "c03", domicile: true },
    pea: { type_document: "Relevé de PEA", champs: [{ libelle: "Banque", valeur: "Banque Arvel" }, { libelle: "Titulaire", valeur: "Karim Benali" }, { libelle: "Total du portefeuille", valeur: "62 305,22 €" }, { libelle: "Ouverture du plan", valeur: "14/03/2016" }], actifs: [{ type: "pea", libelle: "PEA Banque Arvel", etab: "Banque Arvel", montant: 62305.22 }], remarques: "Plan de plus de 5 ans : retraits possibles sans perte de l'avantage fiscal.", cible: "c12" }
  };
  async function pickSpec(id) {
    const s = SPECS.find((x) => x.id === id);
    Object.assign(IM, { spec: id, name: s.label + " (spécimen fictif)", blob: await specimenBlob(id), url: specimenURL(id), res: null, err: "", phase: "idle", applied: false, target: s.client });
  }
  function takeFile(file) {
    if (!file) return false;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) { IM.err = "Format non pris en charge : utilisez une image JPEG, PNG, WebP ou GIF."; return true; }
    if (IM.url && IM.url.startsWith("blob:")) URL.revokeObjectURL(IM.url);
    Object.assign(IM, { blob: file, name: file.name, url: URL.createObjectURL(file), spec: null, res: null, err: "", phase: "idle", applied: false });
    return true;
  }
  async function runImg(onTick) {
    Object.assign(IM, { phase: "run", err: "", res: null, applied: false });
    onTick();
    let res = null;
    if (ai.state === "on" && ai.img) {
      try {
        res = await ai.sample.json('Tu aides un cabinet de gestion de patrimoine à mettre à jour un dossier client. Lis l\'image jointe (un document : relevé, facture, avis, pièce d\'identité…). Réponds UNIQUEMENT avec un objet JSON : {"type_document":"nature du document en français","champs":[{"libelle":"texte court","valeur":"texte"}],"actifs":[{"type":"rp|locatif|scpi|av|per|pea|cto|ees|liq|pro|credit|conso","libelle":"texte","etab":"établissement","montant":nombre}],"remarques":"une phrase utile pour la conformité, par exemple si le document peut servir de justificatif de domicile"}. Au plus 8 champs. Pour une pièce d\'identité, ne recopie jamais le numéro du document : donne seulement le type, le nom, le prénom et la date d\'expiration. N\'invente rien. Phrases en français simple, sans tiret long.', { images: IM.blob, modelTier: "default" });
        if (!res || typeof res !== "object") throw { code: "invalid_json" };
      } catch (e) { IM.err = aiError(e); res = null; }
    }
    if (!res) {
      await new Promise((r) => setTimeout(r, 1600));
      if (IM.spec && fallbackImg[IM.spec]) res = Object.assign({ sim: true }, clone(fallbackImg[IM.spec]));
      else IM.err = IM.err || "L'IA n'est pas disponible dans cette vue : en mode simulation, seuls les spécimens peuvent être lus.";
    }
    IM.res = res; IM.phase = "done";
    if (res && IM.spec && fallbackImg[IM.spec]) IM.target = fallbackImg[IM.spec].cible;
    onTick();
  }
  function applyImg(cid) {
    const c = byId(cid); const r = IM.res; if (!c || !r) return false;
    (r.actifs || []).forEach((x, i) => {
      const type = PD.actifTypes[x.type] ? x.type : "liq";
      const same = c.actifs.find((a) => a.type === type && x.etab && a.etab && a.etab.toLowerCase() === String(x.etab).toLowerCase());
      if (same) { same.montant = Number(x.montant) || same.montant; same.maj = TODAY; same.ia = true; }
      else c.actifs.push({ id: uid("im") + i, type, libelle: String(x.libelle).slice(0, 80), etab: String(x.etab || "").slice(0, 60), montant: Number(x.montant) || 0, gere: ["av", "per", "scpi", "cto"].includes(type), maj: TODAY, ia: true });
    });
    if (r.domicile || /domicile|électricité|energie|énergie|facture/i.test((r.type_document || "") + " " + (r.remarques || ""))) c.docs.domicile = { date: TODAY };
    // Le document lui-même rejoint les fichiers du dossier, avec un résumé de ce qui a été lu
    const nom = IM.name || (r.type_document || "Document") + ".png";
    if (!c.fichiers.some((f) => f.nom === nom)) c.fichiers.unshift({ nom, date: TODAY, texte: (r.type_document || "Document") + ", lu par l'IA et validé le " + fdate(TODAY) + "." + (r.actifs || []).map((x) => "\n" + x.libelle + " : " + eur(Number(x.montant) || 0)).join("") });
    IM.applied = true; IM.target = cid;
    log("Document lu par l'IA et validé", c.id, (r.type_document || "Document") + " ajouté au dossier");
    return true;
  }

  /* ---------- Rédaction IA des mails d'une campagne ---------- */
  async function draftMails(chosen, ton) {
    if (ai.state !== "on") { await new Promise((r) => setTimeout(r, 1200)); return { out: null, err: "IA indisponible dans cette vue : les mails sont préparés avec le modèle standard." }; }
    const payload = chosen.slice(0, 20).map((x) => ({ id: x.c.id, client: x.c.civ + " " + fullName(x.c), conseiller: consName(x.c.conseiller), profession: x.c.profession, age: age(x.c), client_depuis: x.c.depuis.slice(0, 4), dernier_rendez_vous: x.c.dernierRdv, documents: x.keys.map((k) => { const d = docStatus(x.c, k); return rule(k).label + " (" + d.txt.toLowerCase() + ")"; }) }));
    const t = { cordial: "chaleureux et professionnel, vouvoiement", formel: "formel et soutenu, vouvoiement", bref: "très court (4 phrases au plus), professionnel, vouvoiement" }[ton];
    try {
      const out = await ai.sample.json("Tu rédiges, pour un cabinet de conseil en gestion de patrimoine (" + PD.cabinet.nom + "), un mail par client pour lui demander de mettre à jour des documents réglementaires. Ton : " + t + ". Chaque mail est signé par le conseiller du client (prénom nom, puis le nom du cabinet sur la ligne suivante). Explique simplement pourquoi (obligation réglementaire de tenir le dossier à jour), cite les documents concernés, précise que les informations sont déjà pré-remplies et qu'il suffit de vérifier et signer en ligne en quelques minutes via le lien sécurisé joint. Personnalise légèrement avec ce qu'on sait du client, sans rien inventer. Pas de crochets, pas de lien écrit, pas de tiret long. Moins de 130 mots par mail.\n\nCLIENTS (JSON) :\n" + JSON.stringify(payload) + '\n\nRéponds UNIQUEMENT avec un tableau JSON : [{"id":"identifiant du client","objet":"objet du mail","corps":"texte du mail avec retours à la ligne"}].', { modelTier: "default", cache: false });
      if (!Array.isArray(out)) throw { code: "invalid_json" };
      return { out, err: "" };
    } catch (e) { return { out: null, err: aiError(e) + " Le modèle standard est utilisé à la place." }; }
  }

  /* ---------- Espace client : signature (aperçu) ---------- */
  const EP = { cid: null, step: 1, files: {}, ok: false, edits: {}, done: false, signed: false };
  function portalDocs(c) { return docsOf(c).filter((d) => ["bad", "warn", "wait"].includes(d.st) && !d.signe); }
  function portalSign() {
    const c = byId(EP.cid);
    const e = EP.edits;
    if (e.adresse) { const mm = e.adresse.match(/^(.*?),?\s*(\d{5})\s+(.+)$/); if (mm) { c.adresse = mm[1].replace(/,\s*$/, ""); c.cp = mm[2]; c.ville = mm[3]; } }
    if (e.profession) c.profession = e.profession.slice(0, 80);
    if (e.situation) c.situation = e.situation.slice(0, 60);
    if (e.enfants && /^\d+$/.test(e.enfants.trim())) c.enfants = Number(e.enfants);
    const keys = portalDocs(c).map((d) => d.key);
    let it = null;
    S.campagnes.forEach((k) => k.items.forEach((i) => { if (i.cid === c.id && ["envoye", "relance", "ouvert"].includes(i.statut)) it = i; }));
    if (!it) it = sendOne(c.id, keys);
    keys.forEach((k) => { if (!it.docs.includes(k)) it.docs.push(k); });
    if (Object.keys(e).length) log("Informations corrigées par le client", c.id, Object.keys(e).join(", "), fullName(c));
    signItem(it);
    EP.done = true;
  }

  Object.assign(P, {
    T, TODAY, VERSION, KEY, S, me,
    esc, eur, eurK, pct, pct1, num, fdate, fday, flong, fshort, fmonth, rel, plural, norm, clone, uid, nowStamp,
    age, ageAt, cons, consName, fullName, initials, foyer, situationLine,
    seed, load, save, wipe, log, byId, scoped, inScope, scopeLabel, defaultSettings,
    AT, FAM_ORDER, FIN, sumOf, encours, brut, passif, actifNet, liquidites, familles, dominante, parEtab,
    rule, isRequired, docStatus, docsOf, clientState, GEN,
    templateMail, campStats, nextRelance, openItem, sendOne, stamp, classerItem, signItem, classerClient, classerTout, relancer, relancesDues, relancerDues, appelsDus, simuler, launchCampaign, candidates, echeances, docFields,
    ETAPES, OP_TYPES, SUPPORTS, opsOf, opsEnCours, createOp, moveOp, deleteOp,
    addNote, planRdv, agenda, dernierContact,
    ai, aiError, CR, COLLECTE_STEPS, runCollecte, applyCollecte,
    IM, SPECS, specimenURL, pickSpec, takeFile, runImg, applyImg, draftMails,
    EP, portalDocs, portalSign,
    addDays, addMonths, parse, iso, daysBetween
  });
})();
