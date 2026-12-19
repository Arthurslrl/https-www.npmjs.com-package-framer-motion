/* Patrimia - prototype d'assistant de conformité pour cabinets de gestion de patrimoine.
   Application sans framework : routage par #ancre, rendu par chaînes HTML échappées,
   état gardé dans le navigateur (localStorage) avec un bouton de réinitialisation. */
{
  "use strict";
  const PD = window.PD;
  const { iso, parse, today, addDays, addMonths, daysBetween } = PD;
  const T = today();
  const TODAY = iso(T);
  const KEY = "patrimia-demo-v" + PD.version;

  /* ================= Outils ================= */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const NF0 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
  const eur = (n) => NF0.format(Math.round(n || 0)) + " €";
  const NF2 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const DF2 = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit" });
  const eurK = (n) => Math.abs(n) >= 1e6 ? NF2.format(n / 1e6) + " M€" : NF0.format(Math.round((n || 0) / 1000)) + " k€";
  const fdate = (s) => s ? parse(s.slice(0, 10)).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "";
  const fshort = (s) => s ? DF2.format(parse(s.slice(0, 10))) : "";
  const fmy = (s) => s ? s.slice(5, 7) + "/" + s.slice(2, 4) : "";
  const nowStamp = () => { const d = new Date(); return iso(d) + " " + PD.pad(d.getHours()) + ":" + PD.pad(d.getMinutes()); };
  const ic = (n) => '<i class="ph ph-' + n + '" aria-hidden="true"></i>';
  const plural = (n, s, p) => n + " " + (n > 1 ? (p || s + "s") : s);
  const age = (c) => { const b = parse(c.naissance); let a = T.getFullYear() - b.getFullYear(); if (T < new Date(T.getFullYear(), b.getMonth(), b.getDate())) a--; return a; };
  const cons = (id) => PD.conseillers.find((a) => a.id === id) || PD.conseillers[0];
  const consName = (id) => { const a = cons(id); return a.prenom + " " + a.nom; };
  const fullName = (c) => c.prenom + " " + c.nom;
  const initials = (c) => (c.prenom[0] + c.nom[0]).toUpperCase();
  const me = PD.utilisateur.prenom + " " + PD.utilisateur.nom;

  /* ================= État ================= */
  let S = null; // chargé juste avant le démarrage, une fois toutes les fonctions définies
  function load() {
    try { S = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { S = null; }
    if (!S || S.v !== PD.version) S = seed();
    if (!S.settings.icones) S.settings.icones = "pictos";
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* stockage indisponible : la démo marche quand même */ } }

  function defaultSettings() {
    const docs = {};
    PD.docTypes.forEach((t) => { docs[t.key] = { mois: t.mois, requis: t.requis, seuil: t.seuil || 150000 }; });
    return {
      docs, alerte: 60, relances: [3, 7, 14], autoRelance: true, lienSecurise: true, icones: "pictos",
      connexions: { wealthcome: true, harvest: false, outlook: true, gmail: false, dossier: true, yousign: true }
    };
  }

  function seed() {
    const s = { v: PD.version, clients: JSON.parse(JSON.stringify(PD.clients)), campagnes: [], journal: [], settings: defaultSettings(), scope: "all", collected: {}, results: {} };
    S = s;
    // Campagne de démonstration déjà en cours
    // Les trois dossiers de démonstration de la collecte IA restent hors campagne
    const cand = s.clients.filter((c) => !["c03", "c07", "c12"].includes(c.id) && docsOf(c).some((d) => d.st === "bad")).slice(0, 7);
    const sent = iso(addDays(T, -18));
    const flow = ["classe", "classe", "signe", "signe", "ouvert", "relance", "envoye"];
    const items = cand.map((c, i) => {
      const keys = docsOf(c).filter((d) => d.st === "bad" || d.st === "warn").map((d) => d.key);
      const st = flow[i] || "envoye";
      const it = { cid: c.id, docs: keys, statut: st, envoye: sent, relances: [], ouvert: null, signe: null, classe: null };
      if (st !== "envoye") it.ouvert = iso(addDays(T, -between(10, 16, i)));
      if (st === "relance") { it.relances = [iso(addDays(T, -15)), iso(addDays(T, -11))]; it.ouvert = null; }
      if (st === "envoye") it.relances = [iso(addDays(T, -15)), iso(addDays(T, -11))];
      if (st === "signe" || st === "classe") it.signe = iso(addDays(T, -between(4, 9, i)));
      if (st === "classe") it.classe = iso(addDays(T, -between(1, 3, i)));
      keys.forEach((k) => {
        const d = c.docs[k];
        if (st === "classe") { d.date = it.classe; if (k === "cni") d.exp = iso(addMonths(T, 118)); delete d.attente; delete d.signe; }
        else if (st === "signe") { d.signe = it.signe; d.attente = "k1"; }
        else d.attente = "k1";
      });
      it.objet = "Mise à jour de votre dossier patrimonial";
      it.corps = templateMail(c, keys, "cordial").corps;
      return it;
    });
    s.campagnes.push({ id: "k1", nom: "Renouvellement de fin d'année", cree: sent, par: me, canal: "Mail et espace client sécurisé", items });
    // Journal
    const L = (t, who, action, cid, detail) => s.journal.push({ t, who, action, cid, detail });
    L(sent + " 09:02", me, "Campagne lancée", null, "Renouvellement de fin d'année : " + items.length + " clients, " + items.reduce((n, x) => n + x.docs.length, 0) + " documents");
    items.forEach((it) => {
      const c = s.clients.find((x) => x.id === it.cid);
      L(sent + " 09:03", "Patrimia", "Mail envoyé", c.id, "Demande de mise à jour (" + it.docs.length + " documents)");
      it.relances.forEach((r) => L(r + " 08:30", "Patrimia", "Relance automatique", c.id, "Relance par mail"));
      if (it.ouvert) L(it.ouvert + " 18:41", fullName(c), "Espace client consulté", c.id, "Le client a ouvert son lien sécurisé");
      if (it.signe) L(it.signe + " 20:15", fullName(c), "Signature électronique", c.id, it.docs.length + " documents signés");
      if (it.classe) L(it.classe + " 10:05", me, "Documents classés", c.id, "Ajoutés au dossier client, échéances recalculées");
    });
    L(iso(addDays(T, -2)) + " 11:20", "Hélène Marchetti", "Rendez-vous noté", "c01", "Bilan annuel, aucun changement de situation");
    L(iso(addDays(T, -1)) + " 16:48", me, "Règle modifiée", null, "Justificatif de domicile : validité 12 mois");
    s.journal.sort((a, b) => (a.t < b.t ? 1 : -1));
    return s;
  }
  function between(a, b, i) { return a + ((i * 7 + 3) % (b - a + 1)); }

  /* ================= Règles et statuts ================= */
  const rule = (key) => { const t = PD.docTypes.find((x) => x.key === key); return Object.assign({}, t, S ? S.settings.docs[key] : {}); };
  const encours = (c) => c.actifs.filter((a) => a.gere && a.montant > 0).reduce((s, a) => s + a.montant, 0);
  const actifNet = (c) => c.actifs.reduce((s, a) => s + a.montant, 0);
  const isRequired = (c, r) => r.requis === "toujours" || (r.requis === "seuil" && encours(c) >= Number(r.seuil || 0));

  function docStatus(c, key) {
    const r = rule(key);
    const d = c.docs[key] || {};
    const req = isRequired(c, r);
    let exp = null;
    if (d.date) exp = key === "cni" ? d.exp : iso(addMonths(parse(d.date), Number(r.mois) || 24));
    const left = exp ? daysBetween(TODAY, exp) : null;
    const o = { key, label: r.label, court: r.court, req, date: d.date || null, exp, left };
    if (d.signe) return Object.assign(o, { st: "wait", txt: "Signé, à classer" });
    if (d.attente) return Object.assign(o, { st: "wait", txt: "Envoyé au client" });
    if (!d.date) return Object.assign(o, req ? { st: "bad", txt: "Manquant" } : { st: "none", txt: "Non requis" });
    if (left < 0) return Object.assign(o, req ? { st: "bad", txt: "Expiré" } : { st: "none", txt: "Non requis" });
    if (!req) return Object.assign(o, { st: "none", txt: "Non requis" });
    if (left <= S.settings.alerte) return Object.assign(o, { st: "warn", txt: "À renouveler" });
    return Object.assign(o, { st: "ok", txt: "À jour" });
  }
  const docsOf = (c) => PD.docTypes.map((t) => docStatus(c, t.key));
  function clientState(c) {
    const ds = docsOf(c);
    const n = { ok: 0, warn: 0, bad: 0, wait: 0, none: 0 };
    ds.forEach((d) => n[d.st]++);
    const st = n.bad ? "bad" : n.warn ? "warn" : n.wait ? "wait" : "ok";
    return { ds, n, st };
  }
  const ST_IC = { ok: "check-circle", warn: "clock-countdown", bad: "warning-circle", wait: "paper-plane-tilt", none: "minus-circle" };
  const stTag = (st, txt) => '<span class="st ' + st + '">' + ic(/^Signé/.test(txt) ? "signature" : ST_IC[st]) + esc(txt) + "</span>";
  const clientTag = (c) => { const s = clientState(c); const txt = { bad: plural(s.n.bad, "document à régulariser", "documents à régulariser"), warn: plural(s.n.warn, "à renouveler bientôt", "à renouveler bientôt"), wait: s.ds.some((d) => d.txt === "Signé, à classer") ? "Signé, à classer" : "En attente du client", ok: "Dossier à jour" }[s.st]; return stTag(s.st, txt); };
  const scoped = () => S.clients.filter((c) => S.scope === "all" || c.conseiller === S.scope);

  function nextRelance(it) {
    if (!["envoye", "ouvert", "relance"].includes(it.statut)) return null;
    const idx = it.relances.length;
    const cad = S.settings.relances;
    if (idx >= cad.length) return "appel";
    return iso(addDays(parse(it.envoye), Number(cad[idx])));
  }
  function log(action, cid, detail, who) { S.journal.unshift({ t: nowStamp(), who: who || me, action, cid: cid || null, detail: detail || "" }); }

  /* ================= IA (Claude dans la page) ================= */
  let SAMPLE = null, AI = "pending", IMG = false;
  (async () => {
    await null; // laisse le script se terminer avant de toucher au DOM
    try { if (window.claude && window.claude.use) SAMPLE = await window.claude.use("sample"); } catch (e) { SAMPLE = null; }
    AI = SAMPLE ? "on" : "off";
    if (SAMPLE) { try { const l = await SAMPLE.limits(); IMG = !!(l && l.images); } catch (e) { IMG = false; } }
    $$("[data-ai-badge]").forEach((el) => (el.outerHTML = aiBadge()));
  })();
  const aiBadge = () => AI === "on" ? '<span class="ai-state on" data-ai-badge>' + ic("check-circle") + "IA connectée</span>" : AI === "pending" ? '<span class="ai-state" data-ai-badge>' + ic("hourglass-medium") + "Connexion à l'IA…</span>" : '<span class="ai-state" data-ai-badge>' + ic("info") + "Mode simulation</span>";
  function aiError(e) {
    const code = e && e.code;
    if (["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"].includes(code)) { AI = "off"; return "L'IA n'est pas autorisée dans cette vue : la démo affiche un résultat simulé."; }
    if (code === "rate_limited") return "Trop de demandes à l'IA pour le moment. Réessayez dans un instant.";
    if (code === "images_unavailable" || code === "image_rejected") return "Cette image ne peut pas être envoyée à l'IA (format ou taille). Essayez une autre image.";
    if (code === "invalid_json") return "La réponse de l'IA n'a pas pu être lue. Réessayez.";
    if (code === "refused") return "L'IA a refusé d'analyser ce contenu.";
    return "L'IA n'a pas répondu (" + esc(code || "erreur") + "). Réessayez.";
  }

  /* ================= Modèles de mail ================= */
  function templateMail(c, keys, ton) {
    const a = cons(c.conseiller);
    const lst = keys.map((k) => "- " + rule(k).label).join("\n");
    const hello = ton === "formel" ? "Madame, Monsieur," : "Bonjour " + c.civ + " " + c.nom + ",";
    const corps = hello + "\n\n" +
      "Dans le cadre du suivi réglementaire de votre dossier, " + (keys.length > 1 ? "quelques documents doivent" : "un document doit") + " être mis à jour :\n" + lst + "\n\n" +
      "Vos informations sont déjà pré-remplies : il vous suffit de les vérifier, d'ajouter si besoin un justificatif, puis de signer en ligne. Comptez environ 5 minutes.\n\n" +
      (ton === "formel" ? "Je vous prie d'agréer, Madame, Monsieur, l'expression de mes salutations distinguées." : "Je reste à votre disposition pour toute question.\n\nBien cordialement,") + "\n" +
      a.prenom + " " + a.nom + "\n" + PD.cabinet.nom;
    return { objet: "Mise à jour de votre dossier patrimonial", corps };
  }

  /* ================= Rendu : anneaux et pictogrammes ================= */
  const DEMO = ["c03", "c07", "c12"];
  const NF1 = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const pc = (x) => NF1.format((x || 0) * 100) + " %";
  const AT = (t) => PD.actifTypes[t] || PD.actifTypes.liq;
  const TYPE_ORDER = ["rp", "locatif", "scpi", "av", "per", "pea", "cto", "ees", "liq", "pro"];
  const FAM_ORDER = ["Immobilier", "Financier", "Liquidités", "Professionnel"];
  const famCol = (f) => (PD.familles.find((x) => x.key === f) || PD.familles[2]).color;
  // Pastille du type de patrimoine : pictogramme ou emoji selon les réglages
  const pic = (t, sm) => { const a = AT(t); return '<span class="pic' + (sm ? " sm" : "") + '" style="--c:' + a.col + '"><i class="ph-duotone ph-' + a.ph + '" aria-hidden="true"></i><span class="em" aria-hidden="true">' + a.em + "</span></span>"; };
  const sum = (arr) => arr.reduce((s, a) => s + a.montant, 0);

  /* Anneau SVG : chaque portion est un arc de cercle (stroke-dasharray).
     parts = [{ k, label, m, col }] ; le survol d'une portion ou d'une ligne met à jour le centre. */
  function donut(parts, o) {
    o = o || {};
    const tot = parts.reduce((s, p) => s + p.m, 0) || 1;
    const mini = !!o.mini;
    const r = mini ? 70 : 80, w = mini ? 44 : 17;
    const gap = parts.length > 1 ? (mini ? 4 : 2.2) : 0;
    const C = 2 * Math.PI * r;
    let off = 0;
    const segs = parts.map((p) => {
      const len = (p.m / tot) * C;
      const vis = Math.max(len - gap, 0.6);
      const s = '<circle class="seg-arc" data-k="' + esc(p.k) + '" data-v="' + esc(o.fmt ? o.fmt(p.m) : eur(p.m)) + '" data-l="' + esc(p.label) + '" data-p="' + esc(pc(p.m / tot) + (o.of ? " " + o.of : "")) + '" cx="100" cy="100" r="' + r + '" fill="none" stroke="' + p.col + '" stroke-width="' + w + '" stroke-dasharray="' + vis.toFixed(2) + " " + (C - vis).toFixed(2) + '" stroke-dashoffset="' + (-(off + gap / 2)).toFixed(2) + '" transform="rotate(-90 100 100)"></circle>';
      off += len;
      return s;
    }).join("");
    const label = o.label || "Répartition : " + parts.map((p) => p.label + " " + pc(p.m / tot)).join(", ");
    const size = o.size || 240;
    return '<svg class="donut' + (o.sm ? " sm" : "") + (mini ? " mini" : "") + '" viewBox="0 0 200 200" width="' + size + '" height="' + size + '" role="img" aria-label="' + esc(label) + '">' +
      '<circle cx="100" cy="100" r="' + r + '" fill="none" stroke="#e4e9e1" stroke-width="' + w + '"/>' + segs +
      (mini ? "" : '<text class="ctr-v" x="100" y="96" text-anchor="middle" data-ctr-v data-v0="' + esc(o.ctrV || "") + '">' + esc(o.ctrV || "") + '</text>' +
        '<text class="ctr-l" x="100" y="116" text-anchor="middle" data-ctr-l data-v0="' + esc(o.ctrL || "") + '">' + esc(o.ctrL || "") + '</text>' +
        '<text class="ctr-p" x="100" y="133" text-anchor="middle" data-ctr-p data-v0=""></text>') +
      "</svg>";
  }
  // Survol : l'anneau et la liste se répondent dans un bloc [data-dz]
  function hl(box, k) {
    const seg = k ? box.querySelector('.seg-arc[data-k="' + k + '"]') : null;
    box.classList.toggle("hl", !!seg);
    box.querySelectorAll("[data-k]").forEach((el) => el.classList.toggle("on", !!seg && el.dataset.k === k));
    [["v", "[data-ctr-v]"], ["l", "[data-ctr-l]"], ["p", "[data-ctr-p]"]].forEach(([a, sel]) => { const t = box.querySelector(sel); if (t) t.textContent = seg ? seg.dataset[a] : t.dataset.v0; });
  }
  const parseFam = (c) => { const fam = {}; c.actifs.filter((a) => a.montant > 0).forEach((a) => { const f = AT(a.type).famille; fam[f] = (fam[f] || 0) + a.montant; }); return FAM_ORDER.filter((f) => fam[f]).map((f) => ({ k: f, label: f, m: fam[f], col: famCol(f) })); };
  const miniDonut = (c) => donut(parseFam(c), { mini: true, size: 26, label: "Répartition du patrimoine de " + fullName(c) });

  /* ================= Rendu : coquille ================= */
  const NAV = [
    { h: "tableau", label: "Tableau de bord" },
    { h: "clients", label: "Clients", cnt: () => scoped().filter((c) => clientState(c).st === "bad").length, hot: true, sr: "clients avec des documents expirés ou manquants" },
    { h: "campagnes", label: "Campagnes", cnt: () => S.campagnes.reduce((n, k) => n + k.items.filter((i) => ["envoye", "relance", "ouvert", "signe"].includes(i.statut) && inScope(i.cid)).length, 0), sr: "dossiers en cours chez les clients" },
    { h: "collecte", label: "Collecte IA", cnt: () => DEMO.filter((id) => !S.collected[id] && inScope(id)).length, sr: "dossiers avec de nouvelles informations repérées" },
    { h: "journal", label: "Journal" },
    { h: "reglages", label: "Réglages" }
  ];
  function shell(route, content) {
    const base = route.split("-")[0];
    const map = { client: "clients", conformite: "clients", campagne: "campagnes", collecte: "collecte" };
    const cur = map[base] || base;
    const link = (n) => { const v = n.cnt ? n.cnt() : 0; return '<a href="#' + n.h + '"' + (cur === n.h ? ' aria-current="page"' : "") + "><span>" + n.label + "</span>" + (v ? '<span class="cnt' + (n.hot ? " hot" : "") + '">' + v + '<span class="sr"> ' + esc(n.sr) + "</span></span>" : "") + "</a>"; };
    return '<a class="skip" href="#page" data-a="skip">Aller au contenu</a><div class="app">' +
      '<aside class="side" id="side" aria-label="Navigation principale">' +
      '<a class="brand" href="#tableau" aria-label="Patrimia, tableau de bord">patrimia<span aria-hidden="true">.</span></a>' +
      '<div class="cab">' + esc(PD.cabinet.nom) + "</div>" +
      '<nav class="menu" aria-label="Rubriques">' + NAV.map(link).join("") + "</nav>" +
      '<div class="menu-h">Aperçu client</div><nav class="menu" aria-label="Aperçu client"><a href="#espace-c03"' + (base === "espace" ? ' aria-current="page"' : "") + "><span>Espace client</span></a></nav>" +
      '<div class="side-foot">' + esc(me) + "<span>" + esc(PD.utilisateur.role) + "</span></div>" +
      "</aside>" +
      '<div class="scrim" id="scrim" data-a="menu" aria-hidden="true"></div>' +
      '<div class="main">' +
      '<header class="top"><div class="top-in">' +
      '<button class="btn ghost burger" data-a="menu" aria-label="Ouvrir le menu" aria-controls="side">' + ic("list") + "</button>" +
      '<div class="search">' + ic("magnifying-glass") + '<label class="sr" for="q">Rechercher un client</label><input id="q" type="search" placeholder="Rechercher un client…" autocomplete="off" spellcheck="false" value="' + esc(Q) + '"></div>' +
      '<div class="scope"><label for="scope">Vue</label><select id="scope">' +
      '<option value="all"' + (S.scope === "all" ? " selected" : "") + ">Tout le cabinet</option>" +
      PD.conseillers.map((a) => '<option value="' + a.id + '"' + (S.scope === a.id ? " selected" : "") + ">" + esc(a.prenom + " " + a.nom) + "</option>").join("") +
      "</select></div></div></header>" +
      '<main class="page fade" id="page" tabindex="-1">' + content + "</main>" +
      '<footer class="demo-bar"><div class="demo-in"><span>Prototype de démonstration. Cabinet, clients, montants et documents sont fictifs.</span><button class="btn ghost sm" data-a="reset">' + ic("arrow-counter-clockwise") + "Réinitialiser la démo</button></div></footer>" +
      "</div></div>";
  }
  const scopeLabel = () => S.scope === "all" ? "Tout le cabinet" : consName(S.scope);

  /* ================= Page : tableau de bord ================= */
  function pageTableau() {
    const cl = scoped();
    const states = cl.map((c) => ({ c, s: clientState(c) }));
    const enc = cl.reduce((s, c) => s + encours(c), 0);
    const complets = states.filter((x) => x.s.st === "ok").length;
    const allDocs = states.flatMap((x) => x.s.ds);
    const nBad = allDocs.filter((d) => d.st === "bad").length;
    const nWarn = allDocs.filter((d) => d.st === "warn").length;
    const nWait = allDocs.filter((d) => d.st === "wait").length;
    const pct = cl.length ? Math.round((complets / cl.length) * 100) : 0;

    // Points à traiter, du plus urgent au moins urgent
    const tasks = [];
    S.campagnes.forEach((k) => {
      const sig = k.items.filter((i) => i.statut === "signe" && inScope(i.cid));
      if (sig.length) tasks.push({ cls: "ok", t: plural(sig.length, "dossier signé", "dossiers signés") + " à classer", s: "Campagne " + k.nom, btn: '<button class="btn sm pri" data-a="classer-tout" data-k="' + k.id + '">Classer</button>' });
      const due = k.items.filter((i) => { const n = nextRelance(i); return n && n !== "appel" && n <= TODAY && inScope(i.cid); });
      if (due.length) tasks.push({ cls: "warn", t: plural(due.length, "relance") + " prévue" + (due.length > 1 ? "s" : "") + " aujourd'hui", s: S.settings.autoRelance ? "Envoi automatique à 8 h 30" : "Relances automatiques désactivées", btn: '<button class="btn sm" data-a="relancer-dues" data-k="' + k.id + '">Relancer</button>' });
      const call = k.items.filter((i) => nextRelance(i) === "appel" && inScope(i.cid));
      if (call.length) tasks.push({ cls: "bad", t: plural(call.length, "client") + " sans réponse après " + S.settings.relances.length + " relances", s: "Appel du conseiller recommandé", btn: '<a class="btn sm" href="#campagne-' + k.id + '">Voir les clients</a>' });
    });
    const found = DEMO.filter((id) => !S.collected[id] && inScope(id)).map((id) => S.clients.find((x) => x.id === id));
    if (found.length) tasks.push({ cls: "acc", t: "Infos repérées par l'IA, à valider", html: found.map((c) => '<a href="#client-' + c.id + '">' + esc(fullName(c)) + "</a>").join(", "), btn: '<a class="btn sm" href="#client-' + found[0].id + '">Valider</a>' });
    const horsCamp = states.filter((x) => x.s.n.bad > 0).length;
    if (horsCamp) tasks.push({ cls: "bad", t: plural(horsCamp, "client") + " avec des documents expirés ou manquants", s: "Documents pré-remplis et relances automatiques", btn: '<a class="btn sm" href="#campagne-nouvelle">Nouvelle campagne</a>' });
    const rank = { bad: 0, warn: 1, acc: 2, ok: 3 };
    tasks.sort((a, b) => rank[a.cls] - rank[b.cls]);

    // Échéances des 13 prochaines semaines
    const weeks = Array.from({ length: 13 }, (_, i) => ({ i, n: 0 }));
    allDocs.forEach((d) => { if (d.exp && d.left >= 0 && d.req && d.st !== "wait") { const w = Math.floor(d.left / 7); if (w < 13) weeks[w].n++; } });
    const maxW = Math.max(1, ...weeks.map((w) => w.n));

    // Conformité : par conseiller pour le cabinet, par document pour un conseiller
    const barRow = (label, ds) => {
      const n = { ok: 0, wait: 0, warn: 0, bad: 0 }; ds.forEach((d) => { if (n[d.st] !== undefined) n[d.st]++; });
      const tot = ds.filter((d) => d.st !== "none").length || 1;
      const p = Math.round((n.ok / tot) * 100);
      return '<div class="bar-row"><span>' + esc(label) + '</span><div class="bar" role="img" aria-label="' + esc(label) + " : " + p + ' % à jour">' +
        ["ok", "wait", "warn", "bad"].map((k) => '<span class="b-' + k + '" style="width:' + ((n[k] / tot) * 100).toFixed(1) + '%"></span>').join("") +
        '</div><span class="num">' + p + " %</span></div>";
    };
    const byAdv = S.scope === "all";
    const bars = byAdv
      ? PD.conseillers.map((a) => barRow(a.prenom + " " + a.nom, S.clients.filter((c) => c.conseiller === a.id).flatMap((c) => docsOf(c)))).join("")
      : PD.docTypes.map((t) => barRow(rule(t.key).court, cl.map((c) => docStatus(c, t.key)))).join("");

    // Patrimoine des clients par type d'actif
    const byType = {};
    cl.forEach((c) => c.actifs.filter((a) => a.montant > 0).forEach((a) => { byType[a.type] = (byType[a.type] || 0) + a.montant; }));
    const brut = Object.values(byType).reduce((s, v) => s + v, 0) || 1;
    const parts = TYPE_ORDER.filter((k) => byType[k]).map((k) => ({ k, label: AT(k).label, m: byType[k], col: AT(k).col }));
    const famT = {}; parts.forEach((p) => { const f = AT(p.k).famille; famT[f] = (famT[f] || 0) + p.m; });

    const k1 = S.campagnes[0];
    const figs = [
      ["#clients-all", "Encours conseillé", eurK(enc), plural(cl.length, "client"), ""],
      ["#clients-ok", "Dossiers complets", pct + " %", complets + " sur " + cl.length, ""],
      ["#conformite-bad", "Expirés ou manquants", String(nBad), "documents obligatoires", "bad"],
      ["#conformite-warn", "À renouveler", String(nWarn), "sous " + S.settings.alerte + " jours", "warn"],
      ["#campagnes", "Chez le client", String(nWait), "documents envoyés", ""]
    ];

    return '<div class="phead"><div><h1>Tableau de bord</h1><p class="sub">' + esc(T.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })) + ". " + esc(scopeLabel()) + " : " + plural(tasks.length, "point") + " à traiter.</p></div>" +
      '<div class="row"><a class="btn" href="#collecte">' + ic("file-magnifying-glass") + 'Collecte IA</a><a class="btn pri" href="#campagne-nouvelle">' + ic("paper-plane-tilt") + "Nouvelle campagne</a></div></div>" +
      '<section class="figs" aria-label="Indicateurs">' + figs.map((f) => '<a href="' + f[0] + '"><span class="k">' + f[1] + '</span><span class="v' + (f[4] ? " " + f[4] : "") + '">' + f[2] + '</span><span class="d">' + f[3] + "</span></a>").join("") + "</section>" +
      '<section class="card"><h2>À traiter</h2>' +
      (tasks.length ? '<div class="tasks">' + tasks.map((t) => '<div class="task ' + t.cls + '"><div><div class="t">' + esc(t.t) + '</div><div class="s">' + (t.html || esc(t.s)) + "</div></div>" + t.btn + "</div>").join("") + "</div>" : '<div class="empty">' + ic("check-circle") + "<p>Rien à traiter pour le moment.</p></div>") +
      "</section>" +
      (k1 ? '<section class="card"><div class="card-h"><div><h2>' + esc(k1.nom) + '</h2><p class="muted">Campagne lancée le ' + fdate(k1.cree) + ", " + plural(campStats(k1).total, "client") + '</p></div><a class="btn" href="#campagne-' + k1.id + '">Ouvrir la campagne</a></div>' + pipeHtml(campStats(k1)) + "</section>" : "") +
      '<div class="grid g2">' +
      '<section class="card" data-dz><div class="card-h"><h2>Patrimoine des clients</h2><span class="muted">Brut, par type d\'actif</span></div>' +
      '<div class="dz-row">' + donut(parts, { size: 200, sm: true, ctrV: eurK(brut), ctrL: "patrimoine brut", fmt: eurK, of: "du brut", label: "Patrimoine brut des clients de " + eurK(brut) + " : " + parts.map((p) => p.label + " " + pc(p.m / brut)).join(", ") }) +
      '<div class="lg fam">' + FAM_ORDER.filter((f) => famT[f]).map((f) => '<div class="lg-row"><i class="dot" style="background:' + famCol(f) + '"></i><span class="k">' + f + '</span><span class="m">' + eurK(famT[f]) + '</span><span class="p">' + pc(famT[f] / brut) + "</span></div>").join("") + "</div></div>" +
      '<div class="lg">' + parts.map((p) => '<div class="lg-row" data-k="' + p.k + '">' + pic(p.k, true) + '<span class="k">' + esc(p.label) + '</span><span class="m">' + eurK(p.m) + '</span><span class="p">' + pc(p.m / brut) + "</span></div>").join("") + "</div>" +
      "</section>" +
      '<div class="stack-v">' +
      '<section class="card"><div class="card-h"><h2>' + (byAdv ? "Conformité par conseiller" : "Conformité par document") + '</h2><span class="muted">Part des documents à jour</span></div><div class="bars">' + bars + '</div><div class="legend"><span><i class="sw b-ok"></i>À jour</span><span><i class="sw b-wait"></i>Chez le client</span><span><i class="sw b-warn"></i>À renouveler</span><span><i class="sw b-bad"></i>Expiré ou manquant</span></div></section>' +
      '<section class="card grow"><div class="card-h"><h2>Échéances à venir</h2><span class="muted">Documents obligatoires, par semaine</span></div><div class="weeks" role="img" aria-label="Documents obligatoires arrivant à échéance par semaine : ' + weeks.map((w) => (w.i === 0 ? "cette semaine " : "semaine +" + w.i + " ") + w.n).join(", ") + '">' +
      weeks.map((w) => '<div class="' + (w.i === 0 ? "now" : "") + (w.n ? "" : " zero") + '"><div class="wb"><b>' + (w.n || "") + '</b><span style="height:' + Math.max(3, (w.n / maxW) * 82).toFixed(1) + '%"></span></div><em>' + (w.i === 0 ? "Sem." : "+" + w.i) + "</em></div>").join("") +
      '</div></section>' +
      "</div></div>";
  }
  const inScope = (cid) => S.scope === "all" || (S.clients.find((c) => c.id === cid) || {}).conseiller === S.scope;

  function campStats(k) {
    const its = k.items.filter((i) => inScope(i.cid));
    const n = { total: its.length, envoye: 0, ouvert: 0, signe: 0, classe: 0, relance: 0 };
    its.forEach((i) => n[i.statut]++);
    return n;
  }
  function pipeHtml(n) {
    const tot = n.total || 1;
    const sent = n.envoye + n.relance;
    return '<div class="pipe">' +
      [["Envoyés", n.total], ["Sans réponse", sent], ["Lien ouvert", n.ouvert], ["Signés, à classer", n.signe], ["Classés", n.classe]].map((x) => '<div><div class="k">' + x[0] + '</div><div class="v">' + x[1] + "</div></div>").join("") +
      '</div><div class="progress" role="img" aria-label="Avancement : ' + n.classe + " classés, " + n.signe + " signés, " + n.ouvert + " liens ouverts sur " + n.total + '"><span class="b-ok" style="width:' + ((n.classe / tot) * 100) + '%"></span><span class="b-wait" style="width:' + ((n.signe / tot) * 100) + '%"></span><span class="b-warn" style="width:' + ((n.ouvert / tot) * 100) + '%"></span></div>';
  }

  /* ================= Page : clients (liste et suivi des documents) ================= */
  let Q = "";
  let MF = "all";
  const FILTERS = [["all", "Tous"], ["bad", "Expirés ou manquants"], ["warn", "À renouveler"], ["wait", "Chez le client"], ["ok", "À jour"]];
  const inFilter = (c, f) => { const s = clientState(c); return f === "all" || (f === "ok" ? s.st === "ok" : s.n[f] > 0); };
  const filtered = () => { let cl = scoped().filter((c) => inFilter(c, MF)); if (Q) { const q = Q.toLowerCase(); cl = cl.filter((c) => (fullName(c) + " " + c.ville + " " + c.profession).toLowerCase().includes(q)); } return cl; };
  function clientsHead(view, tools) {
    const all = scoped();
    return '<div class="phead"><div><h1>Clients</h1><p class="sub">' + esc(scopeLabel()) + ". " + plural(all.length, "client") + ", " + eurK(all.reduce((s, c) => s + encours(c), 0)) + " d'encours conseillé.</p></div>" +
      '<nav class="seg" aria-label="Affichage des clients">' + [["clients", "Liste", "list-bullets"], ["conformite", "Suivi des documents", "squares-four"]].map((v) => '<a href="#' + v[0] + '"' + (view === v[0] ? ' aria-current="page"' : "") + ">" + ic(v[2]) + v[1] + "</a>").join("") + "</nav></div>" +
      '<div class="spread"><div class="seg" role="group" aria-label="Filtrer les clients">' + FILTERS.map((f) => '<button data-a="mf" data-v="' + f[0] + '" aria-pressed="' + (MF === f[0]) + '">' + f[1] + ' <span class="num">' + all.filter((c) => inFilter(c, f[0])).length + "</span></button>").join("") + "</div>" + (tools || "") + "</div>";
  }
  function pageClients() {
    const cl = filtered().sort((a, b) => encours(b) - encours(a));
    return clientsHead("clients") +
      (cl.length ? '<div class="tbl-wrap"><table class="stack"><thead><tr><th>Client</th><th>Conseiller</th><th class="r">Encours conseillé</th><th class="r">Patrimoine net</th><th>Conformité</th><th class="r">Dernier rendez-vous</th></tr></thead><tbody>' +
        cl.map((c) => '<tr class="link" data-go="#client-' + c.id + '" tabindex="0"><td data-l="Client"><div class="who"><b><a href="#client-' + c.id + '" tabindex="-1">' + esc(c.civ + " " + fullName(c)) + "</a></b><small>" + esc(c.profession) + ", " + esc(c.ville) + '</small></div></td><td class="nw" data-l="Conseiller">' + esc(consName(c.conseiller)) + '</td><td class="r num" data-l="Encours">' + eur(encours(c)) + '</td><td class="r num" data-l="Patrimoine net"><span class="pn">' + miniDonut(c) + eur(actifNet(c)) + '</span></td><td data-l="Conformité">' + clientTag(c) + '</td><td class="r num" data-l="Rendez-vous">' + fshort(c.dernierRdv) + "</td></tr>").join("") +
        "</tbody></table></div>" : '<div class="card empty">' + ic("magnifying-glass") + "<p>" + (Q ? "Aucun client ne correspond à « " + esc(Q) + " »." : "Aucun client dans ce filtre.") + "</p></div>");
  }

  /* ================= Page : fiche client ================= */
  let TAB = "synthese";
  function pageClient(id) {
    const c = S.clients.find((x) => x.id === id);
    if (!c) return notFound();
    const s = clientState(c);
    const tabs = [["synthese", "Synthèse"], ["documents", "Documents"], ["patrimoine", "Patrimoine"], ["activite", "Activité"]];
    let body = "";
    if (TAB === "synthese") body = tabSynthese(c, s);
    if (TAB === "patrimoine") body = tabPatrimoine(c);
    if (TAB === "documents") body = tabDocuments(c, s);
    if (TAB === "activite") body = tabActivite(c);
    return '<div class="head-block"><div class="crumb"><a href="#clients">Clients</a>' + ic("caret-right") + "<span>" + esc(fullName(c)) + "</span></div>" +
      '<div class="phead"><div><h1>' + esc(c.civ + " " + fullName(c)) + '</h1><p class="sub">' + age(c) + " ans, " + esc(c.profession) + ". Conseiller : " + esc(consName(c.conseiller)) + ".</p></div>" +
      '<a class="btn" href="#espace-' + c.id + '">' + ic("device-mobile") + "Espace client</a></div></div>" +
      dossierBanner(c, s) + propsCard(c) +
      '<div class="tabs" role="tablist" aria-label="Fiche client">' + tabs.map((t) => '<button role="tab" data-a="tab" data-v="' + t[0] + '" aria-selected="' + (TAB === t[0]) + '">' + t[1] + "</button>").join("") + "</div>" + body;
  }
  // Ce que le conseiller doit savoir en arrivant : l'état du dossier et la seule action utile
  function openItem(cid) { let o = null; S.campagnes.forEach((k) => k.items.forEach((it) => { if (it.cid === cid && ["envoye", "relance", "ouvert", "signe"].includes(it.statut)) o = { k, it }; })); return o; }
  function dossierBanner(c, s) {
    const todo = s.ds.filter((d) => d.st === "bad" || d.st === "warn");
    const signed = s.ds.filter((d) => d.txt === "Signé, à classer");
    const sent = s.ds.filter((d) => d.txt === "Envoyé au client");
    const open = openItem(c.id);
    const names = (ds) => ds.map((d) => d.court).join(", ");
    let st, icon, title, detail, act = "";
    if (todo.length) {
      st = s.n.bad ? "bad" : "warn"; icon = s.n.bad ? "warning-circle" : "clock-countdown";
      title = s.n.bad ? "Dossier incomplet" : "Dossier à renouveler bientôt";
      detail = [s.n.bad ? plural(s.n.bad, "document expiré ou manquant", "documents expirés ou manquants") : "", s.n.warn ? plural(s.n.warn, "document", "documents") + " à renouveler sous " + S.settings.alerte + " jours" : ""].filter(Boolean).join(", ") + " : " + names(todo) + (sent.length ? ". " + plural(sent.length, "autre déjà chez le client", "autres déjà chez le client") : "") + ".";
      act = '<button class="btn pri" data-a="maj-client" data-c="' + c.id + '">' + ic("paper-plane-tilt") + "Envoyer au client</button>";
    } else if (signed.length) {
      st = "ok"; icon = "signature"; title = plural(signed.length, "document signé", "documents signés") + " à classer"; detail = names(signed) + ".";
      act = '<button class="btn pri" data-a="classer-client" data-c="' + c.id + '">' + ic("tray-arrow-down") + "Classer</button>";
    } else if (sent.length) {
      const nx = open ? nextRelance(open.it) : null;
      st = "wait"; icon = "paper-plane-tilt"; title = "En attente du client";
      detail = plural(sent.length, "document envoyé", "documents envoyés") + (open ? " le " + fdate(open.it.envoye) : "") + (nx === "appel" ? ". Relances terminées : appel conseillé." : nx ? ". Prochaine relance le " + fdate(nx) + "." : ".");
      if (open && ["envoye", "relance", "ouvert"].includes(open.it.statut)) act = '<button class="btn" data-a="relancer" data-k="' + open.k.id + '" data-c="' + c.id + '">' + ic("arrow-clockwise") + "Relancer</button>";
    } else {
      const next = s.ds.filter((d) => d.exp && d.req && d.st === "ok").sort((x, y) => (x.exp < y.exp ? -1 : 1))[0];
      st = "ok"; icon = "check-circle"; title = "Dossier en règle"; detail = next ? "Prochaine échéance : " + next.court + ", le " + fdate(next.exp) + "." : "Tous les documents obligatoires sont à jour.";
    }
    return '<section class="dossier ' + st + '" aria-label="État du dossier">' + ic(icon) + '<div><h2>' + esc(title) + "</h2><p>" + esc(detail) + "</p></div>" + act + "</section>";
  }
  const stepsLive = () => '<div class="steps-live" aria-live="polite">' + ["Lecture de la fiche logiciel", "Lecture des mails et pièces jointes", "Lecture des fichiers du dossier", "Comparaison avec le dossier et contrôles"].map((s, i) => '<div class="' + (i < CR.step ? "done" : "") + '">' + (i < CR.step ? ic("check-circle") : i === CR.step ? '<span class="dots"><span></span><span></span><span></span></span>' : ic("circle")) + esc(s) + "</div>").join("") + "</div>";
  // Les infos repérées par l'IA se valident sur la fiche, sans changer de page
  function propsCard(c) {
    if (!DEMO.includes(c.id) || S.collected[c.id]) return "";
    if (CR.cid !== c.id && CR.phase !== "run") CR = Object.assign({}, CR, { cid: c.id, phase: S.results[c.id] ? "done" : "idle", err: "", acc: {}, accA: {} });
    const mine = CR.cid === c.id;
    const res = S.results[c.id];
    const inner = mine && CR.phase === "run" ? stepsLive()
      : mine && res ? collecteResults(c, res)
      : '<div class="spread"><p>' + esc(PD.reperes[c.id].charAt(0).toUpperCase() + PD.reperes[c.id].slice(1).replace(/\.+$/, "")) + '.</p><button class="btn pri" data-a="cr-here" data-c="' + c.id + '">Voir les propositions</button></div>';
    return '<section class="card props"><div class="card-h"><div><h2>Nouvelles infos repérées</h2><p class="muted">Dans ' + plural(c.mails.length, "mail") + " et " + plural(c.fichiers.length, "fichier") + ". Rien n'est modifié sans votre accord.</p></div>" + aiBadge() + "</div>" + inner +
      (mine && CR.err ? '<div class="alert warn">' + ic("warning") + "<span>" + esc(CR.err) + "</span></div>" : "") + "</section>";
  }
  const docLine = (d) => d.exp ? (d.left < 0 ? "Expiré depuis le " : "Valable jusqu'au ") + fdate(d.exp) : d.req ? "Jamais reçu" : "Non requis pour ce client";
  function tabSynthese(c, s) {
    const facts = [
      ["Date de naissance", fdate(c.naissance)], ["Situation familiale", c.situation], ["Enfants", String(c.enfants)],
      ["Adresse", c.adresse + ", " + c.cp + " " + c.ville], ["Mail", c.email], ["Téléphone", c.tel],
      ["Profession", c.profession], ["Revenus annuels déclarés", eur(c.revenus)], ["Client depuis", fdate(c.depuis)]
    ];
    const infos = (c.infos || []).map((i) => [i.libelle, i.valeur]);
    const fams = parseFam(c);
    const brut = sum(c.actifs.filter((a) => a.montant > 0)), dette = sum(c.actifs.filter((a) => a.montant < 0));
    return '<section class="stack-s"><div class="card-h"><h2>Documents réglementaires</h2><button class="lnk" data-a="tab" data-v="documents">Voir le détail</button></div>' +
      '<div class="docs-grid">' + s.ds.map((d) => '<button class="doc-cell" data-a="cell" data-c="' + c.id + '" data-d="' + d.key + '"><span class="n">' + esc(d.court) + "</span>" + stTag(d.st, d.txt) + '<span class="m">' + docLine(d) + "</span></button>").join("") + "</div></section>" +
      '<div class="grid g-75">' +
      '<section class="card"><div class="card-h"><h2>Identité et situation</h2><span class="src">' + ic("database") + "Wealthcome (simulé)</span></div>" +
      '<div class="facts">' + facts.concat(infos).map((f) => '<div class="fact"><div class="k">' + esc(f[0]) + '</div><div class="v">' + esc(f[1]).replace("@", "<wbr>@") + "</div></div>").join("") + "</div>" +
      '<div class="facts foot-act ruled">' + [["Dernier rendez-vous", fdate(c.dernierRdv)], ["Profil investisseur", c.profil], ["Documents à jour", s.n.ok + " sur " + s.ds.filter((d) => d.st !== "none").length]].map((f) => '<div class="fact"><div class="k">' + f[0] + '</div><div class="v">' + esc(f[1]) + "</div></div>").join("") + "</div></section>" +
      '<section class="card" data-dz><div class="card-h"><h2>Patrimoine</h2><button class="lnk" data-a="tab" data-v="patrimoine">Voir le détail</button></div>' +
      '<div class="dz-row sm">' + donut(fams, { size: 168, sm: true, ctrV: eurK(brut + dette), ctrL: "net", fmt: eurK, of: "du brut", label: "Patrimoine de " + fullName(c) + " : " + fams.map((f) => f.label + " " + pc(f.m / brut)).join(", ") }) +
      '<div class="lg fam">' + fams.map((f) => '<div class="lg-row" data-k="' + esc(f.k) + '"><i class="dot" style="background:' + f.col + '"></i><span class="k">' + f.label + '</span><span class="m">' + eurK(f.m) + "</span></div>").join("") + "</div></div>" +
      '<div class="facts foot-act ruled">' + [["Brut", eurK(brut), ""], ["Crédits", dette ? "− " + eurK(-dette) : "0 €", dette ? " neg" : ""], ["Encours", eurK(encours(c)), ""]].map((f) => '<div class="fact"><div class="k">' + f[0] + '</div><div class="v num' + f[2] + '">' + f[1] + "</div></div>").join("") + "</div>" +
      "</section></div>";
  }
  function tabPatrimoine(c) {
    const pos = c.actifs.filter((a) => a.montant > 0), neg = c.actifs.filter((a) => a.montant < 0);
    const brut = sum(pos), dette = sum(neg), net = brut + dette;
    const byType = {}; pos.forEach((a) => { byType[a.type] = (byType[a.type] || 0) + a.montant; });
    const parts = TYPE_ORDER.filter((k) => byType[k]).map((k) => ({ k, label: AT(k).label, m: byType[k], col: AT(k).col }));
    const row = (a) => {
      const t = AT(a.type);
      const bits = [];
      if (a.libelle !== t.label) bits.push(t.label);
      if (a.gere) bits.push(bits.length ? "suivi par le cabinet" : "Suivi par le cabinet");
      const d = bits.join(", ") || (a.montant < 0 ? "Crédit en cours" : "Hors encours conseillé");
      return '<div class="asset' + (a.montant < 0 ? " debt" : "") + '"' + (a.montant > 0 ? ' data-k="' + a.type + '"' : "") + ">" + pic(a.type) +
        "<div><b>" + esc(a.libelle) + (a.ia ? '<span class="ia-mark">via la collecte</span>' : "") + '</b><span class="d">' + esc(d) + "</span></div>" +
        '<div class="e">' + esc(a.etab || "En direct") + "<small>Mis à jour le " + fshort(a.maj) + "</small></div>" +
        '<div class="m">' + eur(a.montant) + '</div><div class="p">' + (a.montant > 0 ? pc(a.montant / brut) : "") + "</div></div>";
    };
    const groups = FAM_ORDER.map((f) => ({ f, items: pos.filter((a) => AT(a.type).famille === f).sort((a, b) => b.montant - a.montant) })).filter((g) => g.items.length);
    // Indicateurs utiles au conseiller, sous l'anneau
    const liq = sum(pos.filter((a) => a.type === "liq"));
    const mois = c.revenus ? liq / (c.revenus / 12) : 0;
    const kv = [
      ["Patrimoine brut", eur(brut)],
      ["Crédits", dette ? "− " + eur(-dette) : "0 €", "", dette ? "neg" : ""],
      ["Encours conseillé", eur(encours(c)), pc(encours(c) / brut) + " du brut"],
      ["Liquidités", eur(liq), mois ? NF1.format(mois) + " mois de revenus" : ""],
      ["Endettement", pc(-dette / brut), "crédits rapportés au brut"]
    ];
    return '<section class="card"><div class="card-h"><div><h2>Patrimoine</h2><p class="muted">' + plural(pos.length, "actif") + (neg.length ? ", " + plural(neg.length, "crédit") : "") + '</p></div><div class="row"><a class="btn sm" href="#collecte-' + c.id + '">' + ic("file-magnifying-glass") + 'Importer un relevé</a><button class="btn sm pri" data-a="add-actif" data-c="' + c.id + '">' + ic("plus") + "Ajouter une ligne</button></div></div>" +
      '<div class="pat" data-dz><div class="pat-chart">' + donut(parts, { size: 280, ctrV: eur(net), ctrL: "patrimoine net", of: "du brut", label: "Patrimoine brut de " + fullName(c) + ", " + eur(brut) + " : " + parts.map((p) => p.label + " " + pc(p.m / brut)).join(", ") }) +
      '<div class="kv">' + kv.map((x) => '<div><span>' + x[0] + (x[2] ? "<small>" + x[2] + "</small>" : "") + "</span><b" + (x[3] ? ' class="' + x[3] + '"' : "") + ">" + x[1] + "</b></div>").join("") + "</div></div>" +
      '<div class="assets">' + groups.map((g) => { const t = sum(g.items); return '<div class="fam-h">' + g.f + "<span>" + eur(t) + ", " + pc(t / brut) + "</span></div>" + g.items.map(row).join(""); }).join("") +
      (neg.length ? '<div class="fam-h">Crédits<span>' + eur(dette) + "</span></div>" + neg.map(row).join("") : "") +
      '<div class="netline"><span>Patrimoine net</span><b>' + eur(net) + "</b></div></div></div></section>";
  }
  function tabDocuments(c, s) {
    return '<section class="card"><div class="card-h"><h2>Documents réglementaires</h2><a class="lnk" href="#reglages">Règles de validité</a></div><div class="tbl-wrap"><table class="stack"><thead><tr><th>Document</th><th>Statut</th><th>Signé ou reçu le</th><th>Valable jusqu\'au</th><th class="r">Actions</th></tr></thead><tbody>' +
      s.ds.map((d) => '<tr><td data-l="Document"><b class="w5">' + esc(d.label) + '</b></td><td data-l="Statut">' + stTag(d.st, d.txt) + '</td><td class="num" data-l="Reçu le">' + (d.date ? fshort(d.date) : "") + '</td><td class="num" data-l="Valable jusqu\'au">' + (d.exp ? fshort(d.exp) : "") + '</td><td class="r" data-l="Actions"><div class="row end">' +
        (["der", "lm", "recueil", "profil", "esg", "lcb"].includes(d.key) ? '<button class="btn sm" data-a="generer" data-c="' + c.id + '" data-d="' + d.key + '">' + ic("file-text") + "Générer</button>" : '<button class="btn sm" data-a="recu" data-c="' + c.id + '" data-d="' + d.key + '">' + ic("upload-simple") + "Marquer reçu</button>") +
        (d.st === "wait" && c.docs[d.key].signe ? '<button class="btn sm pri" data-a="classer-doc" data-c="' + c.id + '" data-d="' + d.key + '">Classer</button>' : "") +
        "</div></td></tr>").join("") +
      "</tbody></table></div></section>";
  }
  function tabActivite(c) {
    const items = c.mails.map((m) => ({ d: m.date, h: '<button class="xrow" data-a="mail" data-c="' + c.id + '" data-m="' + m.id + '"><span class="xic">' + ic("envelope-simple") + '</span><span class="xb"><span class="o">' + esc(m.objet) + '</span><span class="x">' + esc(m.corps.replace(/\n+/g, " ")) + "</span>" + (m.pj.length ? '<span class="src">' + ic("paperclip") + esc(m.pj.join(", ")) + "</span>" : "") + '</span><span class="dt">Mail, ' + fshort(m.date) + "</span></button>" }))
      .concat(c.fichiers.map((f) => ({ d: f.date, h: '<div class="xrow"><span class="xic">' + ic("file-pdf") + '</span><span class="xb"><span class="o">' + esc(f.nom) + '</span><span class="x">' + esc(f.texte) + '</span></span><span class="dt">Fichier, ' + fshort(f.date) + "</span></div>" })))
      .concat(S.journal.filter((j) => j.cid === c.id).map((j) => ({ d: j.t, h: '<div class="xrow ev"><span class="xic">' + ic("clock-counter-clockwise") + '</span><span class="xb"><span class="o">' + esc(j.action) + '</span><span class="x">' + esc(j.detail) + (j.detail ? ", " : "") + "par " + esc(j.who) + '</span></span><span class="dt">' + fshort(j.t) + " " + esc(j.t.slice(11)) + "</span></div>" })))
      .sort((x, y) => (x.d < y.d ? 1 : -1));
    return '<section class="card"><div class="card-h"><div><h2>Activité</h2><p class="muted">Mails et fichiers reliés, historique horodaté</p></div></div>' +
      (items.length ? '<div class="xlist">' + items.map((x) => x.h).join("") + "</div>" : '<div class="empty">' + ic("clock") + "<p>Aucune activité pour ce client.</p></div>") + "</section>";
  }

  /* ---------- Vue « suivi des documents » : le tableur en couleurs ---------- */
  const SEL = new Set();
  function pageConformite() {
    const cl = filtered().sort((a, b) => clientState(b).n.bad - clientState(a).n.bad || clientState(b).n.warn - clientState(a).n.warn);
    const selN = [...SEL].filter((id) => cl.some((c) => c.id === id)).length;
    const legend = '<div class="legend"><span><i class="sw" style="background:var(--ok-bg);box-shadow:inset 0 0 0 1px var(--ok)"></i>À jour</span><span><i class="sw" style="background:var(--warn-bg);box-shadow:inset 0 0 0 1px var(--warn)"></i>À renouveler sous ' + S.settings.alerte + ' j</span><span><i class="sw" style="background:var(--bad-bg);box-shadow:inset 0 0 0 1px var(--bad)"></i>Expiré ou manquant</span><span><i class="sw" style="background:var(--wait-bg);box-shadow:inset 0 0 0 1px var(--wait)"></i>Chez le client</span><span><i class="sw" style="box-shadow:inset 0 0 0 1px var(--line2)"></i>Non requis</span></div>';
    return clientsHead("conformite", '<div class="row">' + (selN ? "" : '<span class="muted sm-t">Cochez des clients pour les relancer ensemble</span>') + '<button class="btn pri" data-a="camp-from-sel" ' + (selN ? "" : "disabled") + ">" + ic("paper-plane-tilt") + "Nouvelle campagne" + (selN ? " (" + selN + ")" : "") + "</button></div>") +
      (cl.length ? '<div class="tbl-wrap" style="max-height:70dvh"><table class="matrix"><thead><tr><th><label class="check"><input type="checkbox" data-a="sel-all" ' + (selN && selN === cl.length ? "checked" : "") + ' aria-label="Tout sélectionner"> Client</label></th>' +
        PD.docTypes.map((t) => "<th>" + esc(rule(t.key).court) + "</th>").join("") + "</tr></thead><tbody>" +
        cl.map((c) => '<tr><td><label class="check"><input type="checkbox" data-a="sel" data-c="' + c.id + '" ' + (SEL.has(c.id) ? "checked" : "") + ' aria-label="Sélectionner ' + esc(fullName(c)) + '"><span><a href="#client-' + c.id + '" style="color:var(--ink);text-decoration:none;font-weight:550">' + esc(fullName(c)) + '</a><br><small class="muted">' + esc(cons(c.conseiller).ini) + ", " + eurK(encours(c)) + "</small></span></label></td>" +
          docsOf(c).map((d) => '<td><button class="cell c-' + d.st + '" data-a="cell" data-c="' + c.id + '" data-d="' + d.key + '" aria-label="' + esc(d.label + " : " + d.txt) + '">' + esc(d.txt) + (d.exp && d.st !== "none" ? "<small>" + fmy(d.exp) + "</small>" : "") + "</button></td>").join("") + "</tr>").join("") +
        "</tbody></table></div>" + legend : '<div class="card empty">' + ic("check-circle") + "<p>Aucun client dans ce filtre.</p></div>");
  }

  /* ================= Pages : campagnes ================= */
  function pageCampagnes() {
    // Prochaines relances et appels, toutes campagnes confondues
    const up = [];
    S.campagnes.forEach((k) => k.items.filter((i) => inScope(i.cid)).forEach((it) => { const nx = nextRelance(it); if (nx) up.push({ k, it, c: S.clients.find((x) => x.id === it.cid), nx }); }));
    const key = (x) => (x.nx === "appel" ? "0" : x.nx);
    up.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
    const stLbl = { envoye: ["wait", "Envoyé"], relance: ["warn", "Relancé"], ouvert: ["wait", "Lien ouvert"] };
    return '<div class="phead"><div><h1>Campagnes</h1><p class="sub">' + plural(S.campagnes.length, "campagne") + ", " + plural(up.length, "dossier") + ' en attente de signature.</p></div><a class="btn pri" href="#campagne-nouvelle">' + ic("plus") + "Nouvelle campagne</a></div>" +
      '<section class="card flat"><div class="spread"><div><h2>Relances automatiques</h2><p class="muted sm-t">Tant que le client n\'a pas signé</p></div><div class="cadence">' + S.settings.relances.map((r, i) => "<span>Relance " + (i + 1) + " : J+" + r + "</span>").join("") + '<span>Puis appel du conseiller</span></div><a class="btn sm" href="#reglages">Modifier</a></div></section>' +
      S.campagnes.slice().reverse().map((k) => { const n = campStats(k); return '<section class="card"><div class="card-h"><div><h2>' + esc(k.nom) + '</h2><p class="muted">Lancée le ' + fdate(k.cree) + " par " + esc(k.par) + ". " + esc(k.canal) + '.</p></div><a class="btn" href="#campagne-' + k.id + '">Ouvrir</a></div>' + pipeHtml(n) + "</section>"; }).join("") +
      '<section class="card"><div class="card-h"><div><h2>Prochaines relances</h2><p class="muted">Toutes campagnes confondues</p></div>' + (S.settings.autoRelance ? stTag("ok", "Envoi automatique activé") : stTag("warn", "Envoi automatique en pause")) + "</div>" +
      (up.length ? '<div class="tbl-wrap"><table class="stack"><thead><tr><th>Client</th><th>Campagne</th><th>Statut</th><th>Prochaine étape</th><th class="r">Action</th></tr></thead><tbody>' +
        up.map((x) => { const s = stLbl[x.it.statut] || ["wait", "Envoyé"]; const n = x.it.relances.length + 1; return '<tr><td data-l="Client"><div class="who"><b><a href="#client-' + x.c.id + '">' + esc(fullName(x.c)) + "</a></b><small>" + esc(consName(x.c.conseiller)) + '</small></div></td><td data-l="Campagne">' + esc(x.k.nom) + '</td><td data-l="Statut">' + stTag(s[0], s[1]) + '</td><td class="nw" data-l="Prochaine étape">' + (x.nx === "appel" ? stTag("bad", "Appeler le client") : x.nx <= TODAY ? stTag("warn", "Relance " + n + " à envoyer") : "Relance " + n + ", le " + fdate(x.nx)) + '</td><td class="r" data-l="Action">' + (x.nx === "appel" ? '<a class="btn sm" href="#client-' + x.c.id + '">Ouvrir la fiche</a>' : '<button class="btn sm" data-a="relancer" data-k="' + x.k.id + '" data-c="' + x.c.id + '">Relancer</button>') + "</td></tr>"; }).join("") +
        "</tbody></table></div>" : '<div class="empty">' + ic("check-circle") + "<p>Aucune relance en attente.</p></div>") + "</section>";
  }
  function pageCampagne(id) {
    const k = S.campagnes.find((x) => x.id === id);
    if (!k) return notFound();
    const its = k.items.filter((i) => inScope(i.cid));
    const n = campStats(k);
    const stLbl = { envoye: ["wait", "Envoyé"], relance: ["warn", "Relancé"], ouvert: ["wait", "Lien ouvert"], signe: ["ok", "Signé, à classer"], classe: ["ok", "Classé"] };
    return '<div class="head-block"><div class="crumb"><a href="#campagnes">Campagnes</a>' + ic("caret-right") + "<span>" + esc(k.nom) + "</span></div>" +
      '<div class="phead"><div><h1>' + esc(k.nom) + '</h1><p class="sub">Lancée le ' + fdate(k.cree) + ". " + plural(n.total, "client") + ", " + plural(its.reduce((s, i) => s + i.docs.length, 0), "document") + ".</p></div>" +
      '<div class="row"><button class="btn" data-a="simuler" data-k="' + k.id + '" title="Pour la démo : fait avancer quelques dossiers comme si les clients répondaient">' + ic("play") + 'Simuler des réponses</button><button class="btn pri" data-a="classer-tout" data-k="' + k.id + '" ' + (n.signe ? "" : "disabled") + ">" + ic("tray-arrow-down") + "Classer les signés (" + n.signe + ")</button></div></div></div>" +
      pipeHtml(n) +
      '<div class="tbl-wrap"><table class="stack"><thead><tr><th>Client</th><th>Documents</th><th>Statut</th><th>Envoyé le</th><th>Prochaine étape</th><th class="r">Actions</th></tr></thead><tbody>' +
      its.map((it) => {
        const c = S.clients.find((x) => x.id === it.cid);
        const nx = nextRelance(it);
        const next = it.statut === "classe" ? "Terminé" : it.statut === "signe" ? "À classer" : nx === "appel" ? "Appeler le client" : nx ? (nx <= TODAY ? "Relance à envoyer" : "Relance le " + fshort(nx)) : "";
        const s = stLbl[it.statut];
        return '<tr><td class="nw" data-l="Client"><div class="who"><b><a href="#client-' + c.id + '">' + esc(fullName(c)) + "</a></b><small>" + esc(consName(c.conseiller)) + '</small></div></td><td data-l="Documents">' + esc(it.docs.map((d) => rule(d).court).join(", ")) + '</td><td data-l="Statut"><div class="st-cell">' + stTag(s[0], s[1]) + (it.relances.length ? "<small>" + plural(it.relances.length, "relance envoyée", "relances envoyées") + "</small>" : "") + '</div></td><td class="num" data-l="Envoyé le">' + fshort(it.envoye) + '</td><td class="nw" data-l="Prochaine étape">' + esc(next) + '</td><td class="r" data-l="Actions"><div class="acts">' +
          '<button class="btn sm ghost ico" data-a="voir-mail" data-k="' + k.id + '" data-c="' + c.id + '" aria-label="Voir le mail envoyé à ' + esc(fullName(c)) + '">' + ic("envelope-simple") + "</button>" +
          (["envoye", "relance", "ouvert"].includes(it.statut) ? '<button class="btn sm" data-a="relancer" data-k="' + k.id + '" data-c="' + c.id + '">Relancer</button>' : it.statut === "signe" ? '<button class="btn sm pri" data-a="classer" data-k="' + k.id + '" data-c="' + c.id + '">Classer</button>' : "<span></span>") +
          "</div></td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  /* ---------- Assistant de nouvelle campagne ---------- */
  let W = null;
  function resetW(preset) { W = { step: 1, bad: true, warn: true, jours: S.settings.alerte, docs: PD.docTypes.map((t) => t.key), sel: {}, ton: "cordial", drafts: {}, gen: "idle", err: "", nom: "Mise à jour " + T.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }), preset: preset || null }; }
  function candidates() {
    return scoped().map((c) => {
      const keys = docsOf(c).filter((d) => W.docs.includes(d.key) && ((W.bad && d.st === "bad") || (W.warn && (d.st === "warn" || (d.st === "ok" && d.left !== null && d.left <= W.jours))))).map((d) => d.key);
      return { c, keys };
    }).filter((x) => x.keys.length);
  }
  function pageNouvelle() {
    if (!W) resetW();
    const cand = candidates();
    if (W.step === 1 && !W.init) { cand.forEach((x) => { W.sel[x.c.id] = W.preset ? W.preset.includes(x.c.id) : true; }); W.init = true; }
    const chosen = cand.filter((x) => W.sel[x.c.id]);
    const steps = ["Choisir les clients", "Rédiger les mails", "Envoyer"];
    let body = "";
    if (W.step === 1) {
      const next = (cls) => '<button class="btn pri' + (cls || "") + '" data-a="w-next" ' + (chosen.length ? "" : "disabled") + ">Continuer avec " + plural(chosen.length, "client") + "</button>";
      body = '<section class="card"><div class="card-h"><h2>Critères</h2></div>' +
        '<div class="crit"><div class="fld"><label for="w-nom">Nom de la campagne</label><input type="text" id="w-nom" data-a="w-nom" value="' + esc(W.nom) + '"></div>' +
        '<div class="fld"><label for="w-jours">Horizon d\'anticipation (jours)</label><input type="number" id="w-jours" min="0" max="365" data-a="w-jours" value="' + W.jours + '"></div>' +
        '<fieldset class="fld"><legend class="lbl">Documents à reprendre</legend><label class="check"><input type="checkbox" data-a="w-bad" ' + (W.bad ? "checked" : "") + '> Expirés ou manquants</label><label class="check"><input type="checkbox" data-a="w-warn" ' + (W.warn ? "checked" : "") + "> Qui expirent bientôt</label></fieldset></div>" +
        '<fieldset class="pick-set"><legend class="lbl">Documents inclus</legend><div class="pick">' + PD.docTypes.map((t) => '<label class="check"><input type="checkbox" data-a="w-doc" data-d="' + t.key + '" ' + (W.docs.includes(t.key) ? "checked" : "") + "> " + esc(t.label) + "</label>").join("") + "</div></fieldset></section>" +
        '<section class="card"><div class="card-h"><h2>' + plural(cand.length, "client concerné", "clients concernés") + '</h2><label class="check"><input type="checkbox" data-a="w-all" ' + (chosen.length === cand.length && cand.length ? "checked" : "") + "> Tout sélectionner</label></div>" +
        (cand.length ? '<div class="tbl-wrap"><table class="stack"><thead><tr><th><span class="sr">Inclure</span></th><th>Client</th><th>Documents à mettre à jour</th><th>Conseiller</th></tr></thead><tbody>' + cand.map((x) => '<tr><td data-l="Inclure"><input type="checkbox" class="cb" data-a="w-sel" data-c="' + x.c.id + '" ' + (W.sel[x.c.id] ? "checked" : "") + ' aria-label="Inclure ' + esc(fullName(x.c)) + '"></td><td class="nw" data-l="Client"><b class="w5">' + esc(fullName(x.c)) + '</b></td><td data-l="Documents"><div class="st-list">' + x.keys.map((k) => { const d = docStatus(x.c, k); return stTag(d.st === "ok" ? "warn" : d.st, rule(k).court); }).join("") + '</div></td><td class="nw" data-l="Conseiller">' + esc(consName(x.c.conseiller)) + "</td></tr>").join("") + "</tbody></table></div>" : '<div class="empty">' + ic("check-circle") + "<p>Aucun client ne correspond à ces critères.</p></div>") +
        '<div class="row end">' + next() + "</div></section>";
      W.topNext = next();
    }
    if (W.step === 2) {
      const ready = chosen.every((x) => W.drafts[x.c.id]);
      body = '<section class="card"><div class="card-h"><div><h2>Mails personnalisés</h2><p class="muted">Un mail par client, à relire avant l\'envoi.</p></div>' + aiBadge() + '</div><div class="row"><div class="seg" role="group" aria-label="Ton des mails">' + [["cordial", "Cordial"], ["formel", "Formel"], ["bref", "Très court"]].map((t) => '<button data-a="w-ton" data-v="' + t[0] + '" aria-pressed="' + (W.ton === t[0]) + '">' + t[1] + "</button>").join("") + '</div><button class="btn pri" data-a="w-gen" ' + (W.gen === "run" ? "disabled" : "") + ">" + ic("pencil-simple-line") + (ready ? "Réécrire les mails" : "Rédiger les " + chosen.length + " mails") + '</button><button class="btn ghost" data-a="w-tpl">Utiliser le modèle standard</button></div>' +
        (W.gen === "run" ? '<div class="think"><span class="dots"><span></span><span></span><span></span></span>Rédaction en cours pour ' + plural(chosen.length, "client") + "…</div>" : "") +
        (W.err ? '<div class="alert warn">' + ic("warning") + "<span>" + esc(W.err) + "</span></div>" : "") + "</section>" +
        '<div class="drafts">' + chosen.map((x) => { const d = W.drafts[x.c.id]; return '<div class="draft"><div class="spread"><b>' + esc(fullName(x.c)) + '</b><span class="muted sm-t">' + esc(x.c.email) + "</span></div>" + (d ? '<div class="fld"><label for="obj-' + x.c.id + '">Objet</label><input type="text" id="obj-' + x.c.id + '" data-a="w-obj" data-c="' + x.c.id + '" value="' + esc(d.objet) + '"></div><div class="fld"><label for="txt-' + x.c.id + '">Message</label><textarea id="txt-' + x.c.id + '" data-a="w-txt" data-c="' + x.c.id + '">' + esc(d.corps) + '</textarea></div><p class="note">' + ic("link") + "Le lien sécurisé vers l'espace client est ajouté automatiquement sous la signature.</p>" : '<p class="muted">Mail pas encore rédigé.</p>') + "</div>"; }).join("") + "</div>" +
        '<div class="row"><button class="btn" data-a="w-back">Retour</button><button class="btn pri" data-a="w-next" ' + (ready ? "" : "disabled") + ">Continuer</button></div>";
    }
    if (W.step === 3) {
      const nd = chosen.reduce((s, x) => s + x.keys.length, 0);
      body = '<section class="card"><h2>Récapitulatif</h2><div class="facts">' +
        [["Campagne", W.nom], ["Clients", String(chosen.length)], ["Documents pré-remplis", String(nd)], ["Canal", "Mail et espace client sécurisé"], ["Signature", "Électronique, ou papier scanné"], ["Relances", S.settings.autoRelance ? "J+" + S.settings.relances.join(", J+") : "Désactivées"]].map((f) => '<div class="fact"><div class="k">' + f[0] + '</div><div class="v">' + esc(f[1]) + "</div></div>").join("") + "</div>" +
        '<div class="alert info foot-act">' + ic("shield-check") + "<span>Chaque client reçoit uniquement ses propres documents. Toutes les étapes sont enregistrées dans le journal de conformité.</span></div></section>" +
        '<section class="card"><h2>Ce qui va se passer</h2><ol class="flow">' + [["Aujourd'hui", "Envoi des " + chosen.length + " mails avec le lien sécurisé"], ["Dès l'ouverture", "Le client vérifie ses informations pré-remplies et signe"], ["J+" + S.settings.relances[0], "Relance automatique si rien n'est signé"], ["J+" + S.settings.relances[S.settings.relances.length - 1], "Dernière relance, puis alerte pour un appel"], ["À la signature", "Vous classez en un clic, les échéances se recalculent"]].map((x) => '<li><span class="d">' + esc(x[0]) + "</span><span>" + esc(x[1]) + "</span></li>").join("") + "</ol></section>" +
        '<div class="row"><button class="btn" data-a="w-back">Retour</button><button class="btn pri" data-a="w-launch">' + ic("paper-plane-tilt") + "Lancer la campagne</button></div>";
    }
    return '<div class="head-block"><div class="crumb"><a href="#campagnes">Campagnes</a>' + ic("caret-right") + "<span>Nouvelle campagne</span></div><div class=\"phead\"><div><h1>Nouvelle campagne</h1></div></div></div>" +
      '<div class="spread"><div class="wizard">' + steps.map((s, i) => '<span class="' + (W.step === i + 1 ? "on" : W.step > i + 1 ? "done" : "") + '">' + (W.step > i + 1 ? ic("check") : "") + s + "</span>").join("") + "</div>" + (W.step === 1 ? W.topNext : "") + "</div>" + body;
  }

  /* ================= Page : collecte IA ================= */
  let CR = { cid: "c03", phase: "idle", step: 0, err: "", acc: {}, accA: {}, img: null, imgName: "", imgURL: "", imgRes: null, imgPhase: "idle", imgErr: "", spec: null };
  function pageCollecte(cid) {
    if (cid && cid !== CR.cid) { CR = Object.assign({}, CR, { cid, phase: S.results[cid] ? "done" : "idle", err: "", acc: {}, accA: {} }); }
    if (!cid && S.results[CR.cid] && CR.phase === "idle") CR.phase = "done";
    const c = S.clients.find((x) => x.id === CR.cid) || S.clients[2];
    const res = S.results[c.id];
    const srcs = [
      { icon: "database", n: "Fiche dans le logiciel", d: "Wealthcome (simulé) : identité, situation, patrimoine", on: true },
      { icon: "envelope-simple", n: plural(c.mails.length, "mail relié", "mails reliés"), d: c.mails.length ? c.mails.map((m) => m.objet).join(", ") : "Aucun mail relié à ce client dans la démo", on: c.mails.length > 0 },
      { icon: "folder-simple", n: plural(c.fichiers.length, "fichier", "fichiers") + " dans le dossier", d: c.fichiers.length ? c.fichiers.map((f) => f.nom).join(", ") : "Aucun fichier dans la démo", on: c.fichiers.length > 0 }
    ];
    const steps = ["Lecture de la fiche logiciel", "Lecture des mails et pièces jointes", "Lecture des fichiers du dossier", "Comparaison avec le dossier et contrôles"];
    let results = "";
    if (CR.phase === "run") results = '<div class="steps-live" aria-live="polite">' + steps.map((s, i) => '<div class="' + (i < CR.step ? "done" : "") + '">' + (i < CR.step ? ic("check-circle") : i === CR.step ? '<span class="dots"><span></span><span></span><span></span></span>' : ic("circle")) + esc(s) + "</div>").join("") + "</div>";
    if (CR.phase === "done" && res) results = collecteResults(c, res);
    if (CR.err) results += '<div class="alert warn">' + ic("warning") + "<span>" + esc(CR.err) + "</span></div>";
    const opts = S.clients.slice().sort((a, b) => (b.mails.length - a.mails.length) || a.nom.localeCompare(b.nom)).map((x) => '<option value="' + x.id + '"' + (x.id === c.id ? " selected" : "") + ">" + esc(fullName(x)) + (x.mails.length ? " (mails reliés)" : "") + "</option>").join("");
    const out = CR.img
      ? '<div class="stack-s"><div class="spread"><b>' + esc(CR.imgName) + '</b><button class="btn pri" data-a="img-run" ' + (CR.imgPhase === "run" ? "disabled" : "") + ">" + (CR.imgRes ? "Analyser à nouveau" : "Analyser le document") + "</button></div>" +
        (CR.imgPhase === "run" ? '<div class="think"><span class="dots"><span></span><span></span><span></span></span>Lecture du document…</div>' : "") +
        (CR.imgErr ? '<div class="alert warn">' + ic("warning") + "<span>" + esc(CR.imgErr) + "</span></div>" : "") +
        (CR.imgRes ? imgResults(c) : CR.imgURL ? '<img class="preview-doc" src="' + esc(CR.imgURL) + '" alt="Aperçu du document choisi : ' + esc(CR.imgName) + '">' : "") + "</div>"
      : '<div class="placeholder">' + ic("file-magnifying-glass") + "<p>Choisissez un spécimen ou déposez une image. Les informations lues apparaîtront ici, prêtes à rattacher au bon dossier.</p></div>";
    return '<div class="phead"><div><h1>Collecte IA</h1><p class="sub">L\'IA lit la fiche, les mails et les fichiers d\'un client. Elle propose, vous validez.</p></div>' + aiBadge() + "</div>" +
      '<section class="card"><div class="card-h"><h2>Analyser un dossier</h2><div class="row"><label for="cr-client" class="lbl">Client</label><select id="cr-client" data-a="cr-client">' + opts + '</select><button class="btn pri" data-a="cr-run" ' + (CR.phase === "run" ? "disabled" : "") + ">" + (res ? "Analyser à nouveau" : "Lancer l'analyse") + "</button></div></div>" +
      '<div class="srcs">' + srcs.map((s) => '<div class="srcb"><span class="xic">' + ic(s.icon) + '</span><div><b>' + esc(s.n) + '</b><div class="m">' + esc(s.d) + "</div></div>" + (s.on ? stTag("ok", "Lu") : stTag("none", "Vide")) + "</div>").join("") + "</div>" +
      (c.mails.length ? "" : '<p class="note">' + ic("info") + "Mails reliés dans la démo : Nathalie Courtois, Marc Delaunay, Karim Benali.</p>") +
      results + "</section>" +
      '<section class="card"><div class="card-h"><div><h2>Lire un document</h2><p class="muted">Relevé, facture ou pièce d\'identité</p></div></div>' +
      '<div class="reader"><div class="stack-s"><div class="spec-grid">' + SPECS.map((s) => '<button class="spec" data-a="spec" data-v="' + s.id + '" aria-pressed="' + (CR.spec === s.id) + '"><img alt="" src="' + specimenURL(s.id) + '"><span>' + esc(s.label) + "</span></button>").join("") + "</div>" +
      '<label class="drop" id="drop">' + ic("upload-simple") + " Ou déposez votre propre image (photo ou capture)<input type=\"file\" id=\"file\" accept=\"image/jpeg,image/png,image/webp,image/gif\" class=\"sr\"></label>" +
      '<p class="note">' + ic("lock-simple") + "Les fichiers sont seulement lus pour l'analyse : rien n'est conservé. Les spécimens sont des documents fictifs.</p></div>" +
      '<div class="reader-out">' + out + "</div></div></section>";
  }
  const confLbl = { haute: ["h", "Fiable"], moyenne: ["m", "À confirmer"], faible: ["f", "Incertain"] };
  function collecteResults(c, r) {
    const ch = r.champs || [], ac = r.actifs || [], al = r.alertes || [], mq = r.manquants || [];
    const nSel = ch.filter((x, i) => CR.acc[i] !== false).length + ac.filter((x, i) => CR.accA[i] !== false).length;
    return '<div class="stack-s fade res"><div class="spread"><h3>' + plural(ch.length, "information trouvée", "informations trouvées") + ", " + plural(ac.length, "ligne de patrimoine", "lignes de patrimoine") + "</h3>" + (r.sim ? '<span class="tag t-warn">Résultat simulé</span>' : '<span class="tag t-ok">Analyse réelle</span>') + "</div>" +
      al.map((a) => '<div class="alert warn">' + ic("warning") + "<span>" + esc(a) + "</span></div>").join("") +
      (ch.length ? '<div class="found-list">' + ch.map((x, i) => { const cf = confLbl[x.confiance] || confLbl.moyenne; return '<div class="found"><input type="checkbox" data-a="acc" data-i="' + i + '" ' + (CR.acc[i] !== false ? "checked" : "") + ' aria-label="Retenir ' + esc(x.libelle) + '"><div><div class="l">' + esc(x.libelle) + '</div><div class="conf conf-' + cf[0] + '">' + cf[1] + '</div></div><div><div class="val">' + esc(x.valeur) + "</div>" + (x.ancienne ? '<div class="old">' + esc(x.ancienne) + "</div>" : "") + '</div><span class="src">' + ic(x.source && x.source.type === "fichier" ? "file-pdf" : "envelope-simple") + esc((x.source && x.source.ref) || "") + "</span></div>"; }).join("") + "</div>" : "") +
      (ac.length ? '<h3>Patrimoine</h3><div class="found-list">' + ac.map((x, i) => '<div class="found asset-f"><input type="checkbox" data-a="accA" data-i="' + i + '" ' + (CR.accA[i] !== false ? "checked" : "") + ' aria-label="Ajouter ' + esc(x.libelle) + '">' + pic(x.type, true) + '<div><div class="val">' + esc(x.libelle) + '</div><div class="l">' + esc(AT(x.type).label) + '</div></div><span class="num val">' + eur(x.montant) + '</span><span class="src">' + ic("envelope-simple") + esc(x.source || "") + "</span></div>").join("") + "</div>" : "") +
      (mq.length ? '<div class="alert info">' + ic("question") + "<span><b>Encore manquant :</b> " + esc(mq.join(" ")) + "</span></div>" : "") +
      '<div class="row"><button class="btn pri" data-a="cr-apply" ' + (nSel && !S.collected[c.id] ? "" : "disabled") + ">" + ic("check") + (S.collected[c.id] ? "Validé" : "Valider (" + nSel + ")") + '</button><button class="btn" data-a="generer" data-c="' + c.id + '" data-d="recueil">' + ic("file-text") + "Générer le recueil</button></div></div>";
  }
  function imgResults(c) {
    const r = CR.imgRes;
    const fields = r.champs || [];
    const acts = r.actifs || [];
    return '<div class="stack-s fade"><div class="spread"><b>' + esc(r.type_document || "Document") + "</b>" + (r.sim ? '<span class="tag t-warn">Résultat simulé</span>' : '<span class="tag t-ok">Analyse réelle</span>') + "</div>" +
      (fields.length ? '<div class="facts two">' + fields.map((f) => '<div class="fact"><div class="k">' + esc(f.libelle) + '</div><div class="v">' + esc(f.valeur) + "</div></div>").join("") + "</div>" : "") +
      (acts.length ? '<div class="lg">' + acts.map((a) => '<div class="lg-row">' + pic(a.type, true) + '<span class="k">' + esc(a.libelle) + "<small>" + esc(AT(a.type).label) + (a.etab ? ", " + esc(a.etab) : "") + '</small></span><span class="m">' + eur(a.montant) + '</span><span class="p"></span></div>').join("") + "</div>" : "") +
      (r.remarques ? '<p class="note">' + ic("info") + esc(r.remarques) + "</p>" : "") +
      '<div class="row bottom"><div class="fld grow-1"><label for="img-target">Rattacher au dossier de</label><select id="img-target">' + S.clients.map((x) => '<option value="' + x.id + '"' + (x.id === (CR.imgTarget || c.id) ? " selected" : "") + ">" + esc(fullName(x)) + "</option>").join("") + "</select></div>" +
      '<button class="btn pri" data-a="img-apply" ' + (CR.imgApplied ? "disabled" : "") + ">" + ic("check") + (CR.imgApplied ? "Ajouté au dossier" : "Ajouter au dossier") + "</button></div></div>";
  }

  /* ---------- Spécimens (documents fictifs dessinés dans la page) ---------- */
  const SPECS = [
    { id: "av", label: "Relevé assurance-vie", client: "c07" },
    { id: "energie", label: "Facture d'énergie", client: "c03" },
    { id: "pea", label: "Relevé de PEA", client: "c12" }
  ];
  const specCache = {};
  function drawSpec(id) {
    const cv = document.createElement("canvas"); cv.width = 900; cv.height = 1200;
    const g = cv.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, 900, 1200);
    const txt = (s, x, y, size, w, col) => { g.font = (w || 400) + " " + size + "px 'Hanken Grotesk', Arial, sans-serif"; g.fillStyle = col || "#1d2026"; g.fillText(s, x, y); };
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
    g.save(); g.translate(450, 900); g.rotate(-0.42); g.font = "700 64px 'Hanken Grotesk', Arial, sans-serif"; g.fillStyle = "rgba(200,40,40,0.16)"; g.textAlign = "center"; g.fillText("SPÉCIMEN", 0, 0); g.font = "600 30px 'Hanken Grotesk', Arial, sans-serif"; g.fillText("DOCUMENT FICTIF", 0, 48); g.restore();
    return cv;
  }
  function specimenURL(id) { if (!specCache[id]) specCache[id] = drawSpec(id).toDataURL("image/jpeg", 0.82); return specCache[id]; }
  const specimenBlob = (id) => new Promise((res) => drawSpec(id).toBlob((b) => res(b), "image/jpeg", 0.9));
  const fallbackImg = {
    av: { type_document: "Relevé de situation d'assurance-vie", champs: [{ libelle: "Assureur", valeur: "Horizon Vie" }, { libelle: "Contrat", valeur: "Horizon Vie Patrimoine n° HV-88213" }, { libelle: "Souscripteurs", valeur: "Marc et Sophie Delaunay" }, { libelle: "Valeur de rachat au 30/09", valeur: "312 480,55 €" }, { libelle: "Versements cumulés", valeur: "265 000,00 €" }], actifs: [{ type: "av", libelle: "Horizon Vie Patrimoine", etab: "Horizon Vie", montant: 312480.55 }], remarques: "Répartition : 60 % fonds en euros, 25 % actions, 15 % SCPI.", cible: "c07" },
    energie: { type_document: "Facture d'électricité (justificatif de domicile)", champs: [{ libelle: "Titulaire", valeur: "Nathalie Courtois" }, { libelle: "Adresse", valeur: "3 allée des Peupliers, 67400 Illkirch-Graffenstaden" }, { libelle: "Date de facture", valeur: "Il y a 24 jours" }], actifs: [], remarques: "Document de moins de 3 mois : utilisable comme justificatif de domicile.", cible: "c03", domicile: true },
    pea: { type_document: "Relevé de PEA", champs: [{ libelle: "Banque", valeur: "Banque Arvel" }, { libelle: "Titulaire", valeur: "Karim Benali" }, { libelle: "Total du portefeuille", valeur: "62 305,22 €" }, { libelle: "Ouverture du plan", valeur: "14/03/2016" }], actifs: [{ type: "pea", libelle: "PEA Banque Arvel", etab: "Banque Arvel", montant: 62305.22 }], remarques: "Plan de plus de 5 ans : retraits possibles sans perte de l'avantage fiscal.", cible: "c12" }
  };

  /* ================= Page : espace client ================= */
  let EP = { cid: null, step: 1, files: {}, ok: false, edits: {}, done: false };
  function pageEspace(cid) {
    const c = S.clients.find((x) => x.id === cid);
    if (!c) return notFound();
    if (EP.cid !== cid) EP = { cid, step: 1, files: {}, ok: false, edits: {}, done: false };
    const a = cons(c.conseiller);
    const ds = docsOf(c).filter((d) => ["bad", "warn", "wait"].includes(d.st));
    const toSign = ds.filter((d) => !["cni", "domicile"].includes(d.key));
    const pieces = ds.filter((d) => ["cni", "domicile"].includes(d.key));
    const steps = ["Mes informations", "Mes justificatifs", "Signature"];
    let body = "";
    if (EP.done) {
      body = '<div class="empty" style="padding:28px 8px">' + ic("check-circle").replace("ph ", "ph ") + '<h2 style="color:var(--ink)">Merci, c\'est terminé</h2><p>Vos documents ont été signés et transmis à ' + esc(a.prenom + " " + a.nom) + ". Vous recevrez une copie par mail.</p></div>";
    } else if (!ds.length) {
      body = '<div class="empty">' + ic("check-circle") + "<p>Aucun document n'est à mettre à jour pour le moment.</p></div>";
    } else if (EP.step === 1) {
      const f = [["adresse", "Adresse", c.adresse + ", " + c.cp + " " + c.ville], ["situation", "Situation familiale", c.situation], ["enfants", "Enfants à charge", String(c.enfants)], ["profession", "Profession", c.profession], ["revenus", "Revenus annuels du foyer", eur(c.revenus)]];
      body = '<h2>Vérifiez vos informations</h2><p class="muted">Elles sont pré-remplies à partir de votre dossier. Corrigez ce qui a changé.</p><div class="stack-v" style="margin-top:14px">' + f.map((x) => '<div class="fld"><label for="ep-' + x[0] + '">' + x[1] + '</label><input type="text" id="ep-' + x[0] + '" data-a="ep-edit" data-k="' + x[0] + '" value="' + esc(EP.edits[x[0]] ?? x[2]) + '"></div>').join("") + '</div><div class="row" style="margin-top:16px;justify-content:flex-end"><button class="btn pri" data-a="ep-next">Continuer</button></div>';
    } else if (EP.step === 2) {
      body = '<h2>Ajoutez vos justificatifs</h2><p class="muted">Une photo nette suffit.</p><div class="stack-v" style="margin-top:14px">' + (pieces.length ? pieces.map((p) => '<div class="doc"><div><div class="n">' + esc(p.label) + '</div><div class="m">' + (EP.files[p.key] ? "Reçu : " + esc(EP.files[p.key]) : p.key === "cni" ? "Carte d'identité ou passeport en cours de validité" : "Facture ou attestation de moins de 3 mois") + "</div></div>" + (EP.files[p.key] ? '<span class="tag t-ok">' + ic("check") + "Ajouté</span>" : '<label class="btn sm">' + ic("camera") + 'Ajouter<input type="file" class="sr" accept="image/*,application/pdf" data-a="ep-file" data-d="' + p.key + '"></label>') + "<span></span></div>").join("") : '<p class="muted">Aucun justificatif à fournir.</p>') + '</div><div class="row" style="margin-top:16px;justify-content:space-between"><button class="btn" data-a="ep-prev">Retour</button><button class="btn pri" data-a="ep-next">Continuer</button></div>';
    } else {
      body = '<h2>Relisez et signez</h2><p class="muted">Documents préparés par ' + esc(a.prenom + " " + a.nom) + ".</p><div class=\"doc-list\" style=\"margin:12px 0\">" + (toSign.length ? toSign : ds).map((d) => '<div class="doc"><div><div class="n">' + ic("file-text") + " " + esc(d.label) + '</div><div class="m">Pré-rempli avec vos informations</div></div><button class="btn sm ghost" data-a="generer" data-c="' + c.id + '" data-d="' + (["der", "lm", "recueil", "profil", "esg", "lcb"].includes(d.key) ? d.key : "recueil") + '">Lire</button><span></span></div>').join("") + '</div><div class="fld"><span class="lbl" id="sig-l">Votre signature</span><canvas class="sig" id="sig" role="img" aria-labelledby="sig-l"></canvas><button class="btn sm ghost" style="align-self:flex-start" data-a="ep-clear">Effacer</button></div><div class="fld"><label for="sig-txt" class="sig-or">Ou tapez votre nom complet pour signer</label><input id="sig-txt" type="text" data-a="sig-txt" autocomplete="name" spellcheck="false" placeholder="' + esc(c.prenom + " " + c.nom) + '…"></div><label class="check" style="margin-top:8px"><input type="checkbox" data-a="ep-ok" ' + (EP.ok ? "checked" : "") + "> J'ai lu les documents et je confirme l'exactitude de mes informations.</label><div class=\"row\" style=\"margin-top:16px;justify-content:space-between\"><button class=\"btn\" data-a=\"ep-prev\">Retour</button><button class=\"btn pri\" data-a=\"ep-sign\">" + ic("signature") + "Signer les documents</button></div>";
    }
    return '<div class="portal"><div class="crumb"><a href="#client-' + c.id + '">' + ic("arrow-left") + " Retour au logiciel</a><span aria-hidden=\"true\">/</span><span>Aperçu de ce que voit " + esc(fullName(c)) + " sur son téléphone ou son ordinateur</span></div>" +
      '<h1 class="sr">Espace client sécurisé de ' + esc(fullName(c)) + '</h1><div class="portal-head"><b>' + esc(PD.cabinet.nom) + '</b><span class="tag t-ok">' + ic("lock-simple") + "Espace sécurisé</span></div>" +
      '<div class="device"><p class="muted" style="margin-bottom:6px">Bonjour ' + esc(c.civ + " " + c.nom) + ",</p><p style=\"margin-bottom:16px\">" + esc(a.prenom + " " + a.nom) + " vous demande de mettre à jour " + plural(ds.length, "élément") + " de votre dossier. Comptez environ 5 minutes.</p>" +
      (EP.done || !ds.length ? "" : '<div class="wizard" style="margin-bottom:18px">' + steps.map((s, i) => '<span class="' + (EP.step === i + 1 ? "on" : EP.step > i + 1 ? "done" : "") + '">' + (EP.step > i + 1 ? ic("check") : "") + s + "</span>").join("") + "</div>") +
      body + '</div><p class="note">' + ic("info") + "Dans la vraie version, la signature passerait par un prestataire de signature électronique certifié (par exemple Yousign ou Docusign).</p></div>";
  }
  function initSig() {
    const cv = $("#sig"); if (!cv) return;
    const r = cv.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1;
    cv.width = r.width * dpr; cv.height = r.height * dpr;
    const g = cv.getContext("2d"); g.scale(dpr, dpr); g.lineWidth = 2.2; g.lineCap = "round"; g.strokeStyle = "#14211b";
    let down = false;
    const pt = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.onpointerdown = (e) => { down = true; cv.setPointerCapture(e.pointerId); const [x, y] = pt(e); g.beginPath(); g.moveTo(x, y); EP.signed = true; };
    cv.onpointermove = (e) => { if (!down) return; const [x, y] = pt(e); g.lineTo(x, y); g.stroke(); };
    cv.onpointerup = () => { down = false; };
  }

  function typeSig(v) {
    const cv = $("#sig"); if (!cv) return;
    const g = cv.getContext("2d"); const w = cv.getBoundingClientRect().width, h = cv.getBoundingClientRect().height;
    g.clearRect(0, 0, w, h);
    const name = v.trim();
    EP.signed = !!name;
    if (!name) return;
    g.save(); g.fillStyle = "#14211b"; g.font = "italic 34px Georgia, 'Times New Roman', serif"; g.textBaseline = "middle"; g.fillText(name.slice(0, 40), 24, h / 2, w - 48); g.restore();
  }

  /* ================= Page : journal ================= */
  let JQ = "";
  function pageJournal() {
    let j = S.journal.filter((x) => !x.cid || inScope(x.cid));
    if (JQ) { const q = JQ.toLowerCase(); j = j.filter((x) => (x.action + " " + x.detail + " " + x.who + " " + (x.cid ? fullName(S.clients.find((c) => c.id === x.cid)) : "")).toLowerCase().includes(q)); }
    return '<div class="phead"><div><h1>Journal</h1><p class="sub">Chaque action est horodatée, prête pour un contrôle.</p></div><button class="btn" data-a="copy-journal">' + ic("copy") + "Copier le journal</button></div>" +
      '<div class="fld" style="max-width:420px"><label for="jq">Filtrer</label><input type="search" id="jq" data-a="jq" value="' + esc(JQ) + '" placeholder="Client, action, auteur…"></div>' +
      '<div class="tbl-wrap"><table class="stack"><thead><tr><th>Date</th><th>Action</th><th>Client</th><th>Auteur</th><th>Détail</th></tr></thead><tbody>' +
      j.slice(0, 200).map((x) => { const c = x.cid ? S.clients.find((y) => y.id === x.cid) : null; return '<tr><td class="num" data-l="Date">' + fshort(x.t) + " " + esc(x.t.slice(11)) + '</td><td data-l="Action"><b class="w5">' + esc(x.action) + '</b></td><td data-l="Client" class="nw">' + (c ? '<a href="#client-' + c.id + '">' + esc(fullName(c)) + "</a>" : '<span class="muted">Cabinet</span>') + '</td><td data-l="Auteur" class="nw">' + esc(x.who) + '</td><td class="muted" data-l="Détail">' + esc(x.detail) + "</td></tr>"; }).join("") +
      "</tbody></table></div>";
  }

  /* ================= Page : réglages ================= */
  function pageReglages() {
    const st = S.settings;
    const conn = [
      ["wealthcome", "database", "Wealthcome", "Lecture et mise à jour des fiches clients et du patrimoine"],
      ["harvest", "database", "Harvest (O2S, BIG)", "Même rôle, pour les cabinets équipés Harvest"],
      ["outlook", "microsoft-outlook-logo", "Microsoft 365 / Outlook", "Rattache les mails et pièces jointes à chaque client"],
      ["gmail", "envelope-simple", "Gmail", "Alternative à Outlook"],
      ["dossier", "folder-simple", "Dossier partagé du cabinet", "Lit les fichiers rangés dans le dossier de chaque client"],
      ["yousign", "signature", "Signature électronique", "Envoi et suivi des signatures (Yousign, Docusign…)"]
    ];
    const preview = ["rp", "locatif", "av", "per", "pea", "liq"];
    return '<div class="phead"><div><h1>Réglages</h1></div></div>' +
      '<section class="card"><div class="card-h"><h2>Durée de validité des documents</h2><div class="row"><label for="alerte" class="lbl">Alerte orange</label><input type="number" id="alerte" class="w-num" min="0" max="365" data-a="set-alerte" value="' + st.alerte + '"><span class="muted">jours avant l\'échéance</span></div></div>' +
      '<div class="tbl-wrap vwrap"><table class="vtbl"><thead><tr><th>Document</th><th>Validité</th><th>Obligatoire</th><th>Seuil d\'encours</th></tr></thead><tbody>' +
      PD.docTypes.map((t) => { const r = st.docs[t.key]; return '<tr><td data-l="Document"><b class="w5">' + esc(t.label) + '</b></td><td data-l="Validité">' + (t.key === "cni" ? '<span class="muted">Date d\'expiration du document</span>' : '<span class="row nowrap"><label class="sr" for="m-' + t.key + '">Validité en mois</label><input type="number" id="m-' + t.key + '" class="w-num" min="1" max="120" data-a="set-mois" data-d="' + t.key + '" value="' + r.mois + '"><span class="muted">mois</span></span>') + '</td><td data-l="Obligatoire"><label class="sr" for="r-' + t.key + '">Obligatoire</label><select id="r-' + t.key + '" data-a="set-requis" data-d="' + t.key + '"><option value="toujours"' + (r.requis === "toujours" ? " selected" : "") + '>Toujours</option><option value="seuil"' + (r.requis === "seuil" ? " selected" : "") + '>Au-delà d\'un seuil</option><option value="jamais"' + (r.requis === "jamais" ? " selected" : "") + '>Non suivi</option></select></td><td data-l="Seuil d\'encours">' + (r.requis === "seuil" ? '<span class="row nowrap"><label class="sr" for="s-' + t.key + '">Seuil</label><input type="number" id="s-' + t.key + '" class="w-num lg-num" step="10000" min="0" data-a="set-seuil" data-d="' + t.key + '" value="' + r.seuil + '"><span class="muted">€</span></span>' : '<span class="muted">Sans objet</span>') + "</td></tr>"; }).join("") +
      '</tbody></table></div><p class="note">' + ic("info") + "Valeurs par défaut, à adapter à la procédure du cabinet.</p></section>" +
      '<div class="grid g2">' +
      '<section class="card"><div class="set-row"><div><h2>Relances automatiques</h2><p class="muted">Jours après l\'envoi, tant que le client n\'a pas signé.</p></div><span class="switch"><input type="checkbox" aria-label="Relances automatiques" data-a="set-auto" ' + (st.autoRelance ? "checked" : "") + "><span></span></span></div>" +
      '<div class="rel-fields">' + st.relances.map((r, i) => '<div class="fld"><label for="rl-' + i + '">Relance ' + (i + 1) + '</label><input type="number" id="rl-' + i + '" min="1" max="90" data-a="set-rel" data-i="' + i + '" value="' + r + '"></div>').join("") + "</div>" +
      '<div class="cadence foot-act">' + (st.autoRelance ? ["Envoi"].concat(st.relances.map((r) => "J+" + r), ["Appel du conseiller"]) : ["Aucune relance automatique"]).map((x) => "<span>" + x + "</span>").join("") + "</div></section>" +
      '<section class="card"><div class="card-h"><div><h2>Affichage du patrimoine</h2><p class="muted">Pour chaque type d\'actif</p></div>' +
      '<div class="seg" role="group" aria-label="Icônes des types de patrimoine">' + [["pictos", "Pictogrammes"], ["emoji", "Emoji"]].map((x) => '<button data-a="set-icones" data-v="' + x[0] + '" aria-pressed="' + ((st.icones || "pictos") === x[0]) + '">' + x[1] + "</button>").join("") + "</div></div>" +
      '<div class="pics-preview foot-act">' + preview.map((k) => "<div>" + pic(k, true) + "<span>" + esc(AT(k).label) + "</span></div>").join("") + "</div></section>" +
      "</div>" +
      '<section class="card"><div class="card-h"><h2>Connexions</h2><span class="tag t-warn">Simulées dans la démo</span></div><div class="conns">' + conn.map((x) => '<div class="conn"><span class="xic">' + ic(x[1]) + '</span><div><b class="w5">' + esc(x[2]) + '</b><div class="muted sm-t">' + esc(x[3]) + '</div></div><span class="switch"><input type="checkbox" aria-label="' + esc(x[2]) + '" data-a="set-conn" data-v="' + x[0] + '" ' + (st.connexions[x[0]] ? "checked" : "") + "><span></span></span></div>").join("") + "</div></section>" +
      '<section class="card flat"><div class="set-row"><div><h2>Démo</h2><p class="muted">Remet clients, campagnes et réglages à leur état de départ.</p></div><button class="btn" data-a="reset">' + ic("arrow-counter-clockwise") + "Réinitialiser la démo</button></div></section>";
  }

  const notFound = () => '<div class="card empty">' + ic("compass") + '<p>Cette page n\'existe pas.</p><a class="btn" href="#tableau">Retour au tableau de bord</a></div>';

  /* ================= Dialogues ================= */
  const dlg = document.getElementById("dlg");
  function openDlg(title, body, foot) {
    dlg.innerHTML = '<div class="dlg-h"><h2>' + esc(title) + '</h2><button class="btn ghost sm" data-a="dlg-close" aria-label="Fermer">' + ic("x") + '</button></div><div class="dlg-b">' + body + '</div><div class="dlg-f">' + (foot || '<button class="btn" data-a="dlg-close">Fermer</button>') + "</div>";
    if (!dlg.open) dlg.showModal();
  }
  const closeDlg = () => { if (dlg.open) dlg.close(); };

  function dlgGenerer(cid, key) {
    const c = S.clients.find((x) => x.id === cid);
    const r = rule(key);
    const a = cons(c.conseiller);
    const fam = {}; c.actifs.forEach((x) => { const f = PD.actifTypes[x.type].famille; fam[f] = (fam[f] || 0) + x.montant; });
    const objectif = (c.infos || []).find((i) => /objectif/i.test(i.libelle));
    const fields = [
      ["Client", c.civ + " " + fullName(c)], ["Né(e) le", fdate(c.naissance)], ["Adresse", c.adresse + ", " + c.cp + " " + c.ville], ["Situation familiale", c.situation], ["Enfants", String(c.enfants)], ["Profession", c.profession], ["Revenus annuels", eur(c.revenus)]
    ];
    if (key === "recueil" || key === "lcb") Object.keys(fam).forEach((f) => fields.push(["Patrimoine " + f.toLowerCase(), eur(fam[f])]));
    if (key === "profil" || key === "recueil") fields.push(["Profil investisseur", c.profil]);
    if (key === "recueil") fields.push(["Objectifs patrimoniaux", objectif ? objectif.valeur : ""]);
    if (key === "esg") fields.push(["Préférences de durabilité", ""]);
    if (key === "lcb") { const o = (c.infos || []).find((i) => /origine/i.test(i.libelle)); fields.push(["Origine des fonds", o ? o.valeur : ""]); }
    if (key === "der" || key === "lm") fields.push(["Conseiller", a.prenom + " " + a.nom + ", " + PD.cabinet.nom], ["Immatriculation", PD.cabinet.orias]);
    const miss = fields.filter((f) => !f[1]).length;
    const pct = Math.round(((fields.length - miss) / fields.length) * 100);
    const d = docStatus(c, key);
    const body = '<div class="spread"><span class="tag ' + (miss ? "t-warn" : "t-ok") + '">' + pct + " % pré-rempli</span>" + stTag(d.st, d.txt) + "</div>" +
      '<div class="card paper"><div style="display:flex;justify-content:space-between;gap:10px;font-size:13px;color:#5b5f67"><span>' + esc(PD.cabinet.nom) + "</span><span>" + esc(PD.cabinet.orias) + '</span></div><h3 style="margin:14px 0 12px;font-size:18px">' + esc(r.label) + "</h3>" +
      fields.map((f) => '<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr);gap:10px;padding:7px 0;border-bottom:1px solid #eceef2;font-size:14px"><span style="color:#5b5f67">' + esc(f[0]) + "</span>" + (f[1] ? "<b style=\"font-weight:550\">" + esc(f[1]) + "</b>" : '<span style="color:#8a5000;background:#fcefd9;border-radius:4px;padding:0 6px;justify-self:start">À compléter</span>') + "</div>").join("") +
      '<p style="font-size:12.5px;color:#5b5f67;margin-top:12px">Document généré le ' + fdate(TODAY) + ", à signer par le client et le conseiller.</p></div>" +
      (miss ? '<div class="alert warn">' + ic("info") + "<span>" + plural(miss, "champ manque", "champs manquent") + ". L'IA peut les chercher dans les mails et fichiers du client, sinon le client les remplira dans son espace.</span></div>" : "");
    const canSend = !["wait"].includes(d.st);
    openDlg(r.label, body, (miss ? '<a class="btn" href="#collecte-' + c.id + '" data-a="dlg-close">' + ic("file-magnifying-glass") + "Compléter avec l'IA</a>" : "") + '<button class="btn pri" data-a="send-one" data-c="' + c.id + '" data-d="' + key + '" ' + (canSend ? "" : "disabled") + ">" + ic("paper-plane-tilt") + (canSend ? "Envoyer pour signature" : "Déjà chez le client") + "</button>");
  }

  /* ================= Actions ================= */
  function toast(msg) {
    const t = $("#toast"); t.innerHTML = ic("check-circle") + "<span>" + esc(msg) + "</span>"; t.classList.add("on");
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), 2600);
  }
  function commit(msg) { save(); render(); if (msg) toast(msg); }
  function individualCampaign() {
    let k = S.campagnes.find((x) => x.id === "k0");
    if (!k) { k = { id: "k0", nom: "Envois à l'unité", cree: TODAY, par: me, canal: "Mail et espace client sécurisé", items: [] }; S.campagnes.push(k); }
    return k;
  }
  function sendOne(cid, keys) {
    const c = S.clients.find((x) => x.id === cid);
    const k = individualCampaign();
    let it = k.items.find((i) => i.cid === cid && ["envoye", "relance", "ouvert"].includes(i.statut));
    if (!it) { it = Object.assign({ cid, docs: [], statut: "envoye", envoye: TODAY, relances: [], ouvert: null, signe: null, classe: null }, templateMail(c, keys, "cordial")); k.items.push(it); }
    keys.forEach((key) => { if (!it.docs.includes(key)) it.docs.push(key); c.docs[key].attente = k.id; });
    it.corps = templateMail(c, it.docs, "cordial").corps;
    log("Mail envoyé", cid, "Demande de signature : " + keys.map((x) => rule(x).court).join(", "));
  }
  function classerItem(k, it) {
    const c = S.clients.find((x) => x.id === it.cid);
    it.statut = "classe"; it.classe = TODAY;
    it.docs.forEach((key) => { const d = c.docs[key]; d.date = TODAY; if (key === "cni") d.exp = iso(addMonths(T, 120)); delete d.attente; delete d.signe; });
    log("Documents classés", c.id, it.docs.length + " documents ajoutés au dossier, échéances recalculées");
  }
  function signItem(it, who) {
    const c = S.clients.find((x) => x.id === it.cid);
    it.statut = "signe"; it.signe = TODAY; if (!it.ouvert) it.ouvert = TODAY;
    it.docs.forEach((key) => { c.docs[key].signe = TODAY; c.docs[key].attente = c.docs[key].attente || "k"; });
    log("Signature électronique", c.id, it.docs.length + " documents signés", who || fullName(c));
  }

  const collecteView = () => ["collecte", "client"].includes(route().name);
  async function runCollecte(fast) {
    const c = S.clients.find((x) => x.id === CR.cid);
    CR.phase = "run"; CR.step = 0; CR.err = ""; CR.acc = {}; CR.accA = {}; S.collected[c.id] = false;
    render();
    const tick = setInterval(() => { if (CR.phase !== "run") return clearInterval(tick); if (CR.step < 3) { CR.step++; if (collecteView()) render(); } }, fast ? 330 : 900);
    let res = null;
    const hasSrc = c.mails.length || c.fichiers.length;
    if (AI === "on" && hasSrc) {
      try { res = await SAMPLE.json(collectePrompt(c), { modelTier: "default" }); if (!res || !Array.isArray(res.champs)) throw { code: "invalid_json" }; }
      catch (e) { CR.err = aiError(e); res = null; }
    }
    if (!res) {
      await new Promise((r) => setTimeout(r, AI === "on" && hasSrc ? 200 : fast ? 1300 : 3400));
      res = PD.fallbackCollecte[c.id] ? Object.assign({ sim: true }, JSON.parse(JSON.stringify(PD.fallbackCollecte[c.id]))) : { sim: true, champs: [], actifs: [], alertes: [], manquants: ["Aucun mail ni fichier relié à ce client dans la démo : seule la fiche logiciel a été lue."] };
      if (AI !== "on" && !CR.err && hasSrc) CR.err = "";
    }
    clearInterval(tick);
    S.results[c.id] = res; CR.phase = "done"; CR.step = 4; save();
    if (collecteView()) render();
  }
  function collectePrompt(c) {
    const fiche = { client: c.civ + " " + fullName(c), naissance: c.naissance, adresse: c.adresse + ", " + c.cp + " " + c.ville, situation: c.situation, enfants: c.enfants, profession: c.profession, revenus_annuels: c.revenus, profil_investisseur: c.profil, patrimoine: c.actifs.map((a) => ({ type: a.type, libelle: a.libelle, etablissement: a.etab, montant: a.montant })) };
    const docs = docsOf(c).map((d) => d.label + " : " + d.txt).join("; ");
    return "Tu es l'assistant de conformité d'un cabinet de conseil en gestion de patrimoine en France. Ton travail : comparer la fiche client du logiciel avec les mails et fichiers du client, et lister uniquement les informations NOUVELLES ou DIFFÉRENTES utiles pour mettre à jour les documents réglementaires (recueil d'informations, profil investisseur, justificatifs, origine des fonds). N'invente rien : chaque information doit venir d'un mail ou d'un fichier ci-dessous. Date du jour : " + TODAY + ".\n\n" +
      "FICHE LOGICIEL (JSON) :\n" + JSON.stringify(fiche) + "\n\nÉTAT DES DOCUMENTS : " + docs + "\n\n" +
      "MAILS :\n" + c.mails.map((m) => "--- Mail du " + m.date + ", objet : " + m.objet + (m.pj.length ? ", pièces jointes : " + m.pj.join(", ") : "") + "\n" + m.corps).join("\n") + "\n\n" +
      "FICHIERS DU DOSSIER :\n" + c.fichiers.map((f) => "--- " + f.nom + " (" + f.date + ") : " + f.texte).join("\n") + "\n\n" +
      'Réponds UNIQUEMENT avec un objet JSON de cette forme : {"champs":[{"cle":"adresse|profession|situation|enfants|revenus|rfr|cni_exp|objectif|risque|origine|autre","libelle":"texte court en français","valeur":"nouvelle valeur","ancienne":"valeur actuelle dans le logiciel ou chaîne vide","source":{"type":"mail|fichier","ref":"objet du mail ou nom du fichier"},"confiance":"haute|moyenne|faible"}],"actifs":[{"type":"rp|locatif|scpi|av|per|pea|cto|ees|liq|pro|credit|conso","libelle":"texte","etab":"établissement ou chaîne vide","montant":nombre,"source":"objet du mail ou nom du fichier"}],"alertes":["phrase courte : incohérence, risque de conformité ou document à redemander"],"manquants":["phrase courte : information encore introuvable"]}. Pour "enfants", mets uniquement le nombre dans valeur. Pour "adresse", écris l\'adresse complète au format "numéro et rue, code postal ville". Au plus 8 champs, 6 actifs, 3 alertes, 3 manquants. Phrases en français simple, sans tiret long.';
  }
  function applyCollecte() {
    const c = S.clients.find((x) => x.id === CR.cid);
    const r = S.results[c.id]; if (!r) return;
    let n = 0, m = 0;
    c.infos = c.infos || [];
    (r.champs || []).forEach((x, i) => {
      if (CR.acc[i] === false) return; n++;
      const v = String(x.valeur || "");
      if (x.cle === "adresse") { const mm = v.match(/^(.*?),?\s*(\d{5})\s+(.+)$/); if (mm) { c.adresse = mm[1].replace(/,\s*$/, ""); c.cp = mm[2]; c.ville = mm[3]; } else c.adresse = v; }
      else if (x.cle === "profession") c.profession = v.slice(0, 80);
      else if (x.cle === "situation") c.situation = v.slice(0, 60);
      else if (x.cle === "enfants" && /^\d+$/.test(v.trim())) c.enfants = Number(v.trim());
      else if (x.cle === "cni_exp") { c.docs.cni = { date: TODAY, exp: iso(addMonths(T, 112)) }; }
      else if (x.cle === "revenus" && /\d/.test(v)) { const num = Number(v.replace(/[^\d,]/g, "").replace(",", ".")); if (num) c.revenus = Math.round(/mois|mensuel/i.test(v) ? num * 12 : num); c.infos = c.infos.filter((y) => y.libelle !== x.libelle); c.infos.push({ libelle: x.libelle, valeur: v }); }
      else { c.infos = c.infos.filter((y) => y.libelle !== x.libelle); c.infos.push({ libelle: x.libelle, valeur: v }); }
    });
    (r.actifs || []).forEach((x, i) => {
      if (CR.accA[i] === false) return; m++;
      const type = PD.actifTypes[x.type] ? x.type : "liq";
      const same = c.actifs.find((a) => a.type === type && x.etab && a.etab && a.etab.toLowerCase() === String(x.etab).toLowerCase() && a.libelle.toLowerCase().includes(String(x.libelle).split(" ")[0].toLowerCase()));
      if (same) { same.montant = Number(x.montant) || same.montant; same.maj = TODAY; same.ia = true; }
      else c.actifs.push({ id: "ia" + Date.now().toString(36) + i, type, libelle: String(x.libelle).slice(0, 80), etab: String(x.etab || "").slice(0, 60), montant: Number(x.montant) || 0, gere: ["av", "per", "scpi", "cto"].includes(type), maj: TODAY, ia: true });
    });
    S.collected[c.id] = true;
    log("Dossier mis à jour par la collecte IA", c.id, n + " informations et " + m + " lignes de patrimoine validées");
    commit("Dossier de " + fullName(c) + " mis à jour");
  }
  async function runImg() {
    CR.imgPhase = "run"; CR.imgErr = ""; CR.imgRes = null; CR.imgApplied = false; render();
    let res = null;
    if (AI === "on" && IMG) {
      try {
        res = await SAMPLE.json('Tu aides un cabinet de gestion de patrimoine à mettre à jour un dossier client. Lis l\'image jointe (un document : relevé, facture, avis, pièce d\'identité…). Réponds UNIQUEMENT avec un objet JSON : {"type_document":"nature du document en français","champs":[{"libelle":"texte court","valeur":"texte"}],"actifs":[{"type":"rp|locatif|scpi|av|per|pea|cto|ees|liq|pro|credit|conso","libelle":"texte","etab":"établissement","montant":nombre}],"remarques":"une phrase utile pour la conformité, par exemple si le document peut servir de justificatif de domicile"}. Au plus 8 champs. Pour une pièce d\'identité, ne recopie jamais le numéro du document : donne seulement le type, le nom, le prénom et la date d\'expiration. N\'invente rien. Phrases en français simple, sans tiret long.', { images: CR.img, modelTier: "default" });
        if (!res || typeof res !== "object") throw { code: "invalid_json" };
      } catch (e) { CR.imgErr = aiError(e); res = null; }
    }
    if (!res) {
      await new Promise((r) => setTimeout(r, 1800));
      if (CR.spec && fallbackImg[CR.spec]) res = Object.assign({ sim: true }, fallbackImg[CR.spec]);
      else { CR.imgErr = CR.imgErr || "L'IA n'est pas disponible dans cette vue : seuls les spécimens peuvent être analysés en mode simulation."; }
    }
    CR.imgRes = res; CR.imgPhase = "done";
    if (res && CR.spec && fallbackImg[CR.spec]) CR.imgTarget = fallbackImg[CR.spec].cible;
    render();
  }
  function applyImg() {
    const sel = $("#img-target"); const c = S.clients.find((x) => x.id === (sel ? sel.value : CR.cid));
    const r = CR.imgRes; if (!c || !r) return;
    (r.actifs || []).forEach((x, i) => {
      const type = PD.actifTypes[x.type] ? x.type : "liq";
      const same = c.actifs.find((a) => a.type === type && x.etab && a.etab && a.etab.toLowerCase() === String(x.etab).toLowerCase());
      if (same) { same.montant = Number(x.montant) || same.montant; same.maj = TODAY; same.ia = true; }
      else c.actifs.push({ id: "im" + Date.now().toString(36) + i, type, libelle: String(x.libelle).slice(0, 80), etab: String(x.etab || "").slice(0, 60), montant: Number(x.montant) || 0, gere: ["av", "per", "scpi", "cto"].includes(type), maj: TODAY, ia: true });
    });
    if (r.domicile || /domicile|électricité|energie|énergie|facture/i.test((r.type_document || "") + " " + (r.remarques || ""))) { c.docs.domicile = { date: TODAY }; }
    CR.imgApplied = true;
    log("Document lu par l'IA et validé", c.id, (r.type_document || "Document") + " ajouté au dossier");
    commit("Ajouté au dossier de " + fullName(c));
  }
  async function genDrafts() {
    const cand = candidates().filter((x) => W.sel[x.c.id]);
    W.gen = "run"; W.err = ""; render();
    let out = null;
    if (AI === "on") {
      const payload = cand.slice(0, 20).map((x) => ({ id: x.c.id, client: x.c.civ + " " + fullName(x.c), conseiller: consName(x.c.conseiller), profession: x.c.profession, age: age(x.c), client_depuis: x.c.depuis.slice(0, 4), dernier_rendez_vous: x.c.dernierRdv, documents: x.keys.map((k) => { const d = docStatus(x.c, k); return rule(k).label + " (" + d.txt.toLowerCase() + ")"; }) }));
      const ton = { cordial: "chaleureux et professionnel, vouvoiement", formel: "formel et soutenu, vouvoiement", bref: "très court (4 phrases au plus), professionnel, vouvoiement" }[W.ton];
      try {
        out = await SAMPLE.json("Tu rédiges, pour un cabinet de conseil en gestion de patrimoine (" + PD.cabinet.nom + "), un mail par client pour lui demander de mettre à jour des documents réglementaires. Ton : " + ton + ". Chaque mail est signé par le conseiller du client (prénom nom, puis le nom du cabinet sur la ligne suivante). Explique simplement pourquoi (obligation réglementaire de tenir le dossier à jour), cite les documents concernés, précise que les informations sont déjà pré-remplies et qu'il suffit de vérifier et signer en ligne en quelques minutes via le lien sécurisé joint. Personnalise légèrement avec ce qu'on sait du client, sans rien inventer. Pas de crochets, pas de lien écrit, pas de tiret long. Moins de 130 mots par mail.\n\nCLIENTS (JSON) :\n" + JSON.stringify(payload) + '\n\nRéponds UNIQUEMENT avec un tableau JSON : [{"id":"identifiant du client","objet":"objet du mail","corps":"texte du mail avec retours à la ligne"}].', { modelTier: "default", cache: false });
        if (!Array.isArray(out)) throw { code: "invalid_json" };
      } catch (e) { W.err = aiError(e) + " Le modèle standard est utilisé à la place."; out = null; }
    } else { await new Promise((r) => setTimeout(r, 1600)); W.err = "IA indisponible dans cette vue : les mails ont été préparés avec le modèle standard."; }
    cand.forEach((x) => {
      const o = out && out.find((y) => y && y.id === x.c.id);
      W.drafts[x.c.id] = o && o.corps ? { objet: String(o.objet || "Mise à jour de votre dossier"), corps: String(o.corps) } : templateMail(x.c, x.keys, W.ton === "formel" ? "formel" : "cordial");
    });
    W.gen = "done"; render();
  }
  function launchCampaign() {
    const cand = candidates().filter((x) => W.sel[x.c.id]);
    const id = "k" + (S.campagnes.length + 1) + Date.now().toString(36).slice(-3);
    const k = { id, nom: W.nom || "Campagne", cree: TODAY, par: me, canal: "Mail et espace client sécurisé", items: [] };
    cand.forEach((x) => {
      const d = W.drafts[x.c.id] || templateMail(x.c, x.keys, "cordial");
      k.items.push({ cid: x.c.id, docs: x.keys, statut: "envoye", envoye: TODAY, relances: [], ouvert: null, signe: null, classe: null, objet: d.objet, corps: d.corps });
      x.keys.forEach((key) => { x.c.docs[key].attente = id; });
      log("Mail envoyé", x.c.id, "Campagne " + k.nom + " : " + x.keys.length + " documents");
    });
    S.campagnes.push(k);
    log("Campagne lancée", null, k.nom + " : " + cand.length + " clients");
    W = null; SEL.clear();
    save(); location.hash = "#campagne-" + id; toast("Campagne lancée : " + plural(cand.length, "mail envoyé", "mails envoyés"));
  }

  const A = {
    "menu": () => { $("#side").classList.toggle("open"); $("#scrim").classList.toggle("on"); },
    "reset": () => { openDlg("Réinitialiser la démo ?", "<p>Les clients, campagnes, réglages et le journal reviennent à leur état de départ. Les modifications faites pendant la démo sont effacées.</p>", '<button class="btn" data-a="dlg-close">Annuler</button><button class="btn pri" data-a="reset-ok">Réinitialiser</button>'); },
    "reset-ok": () => { try { localStorage.removeItem(KEY); } catch (e) { } S = seed(); CR = { cid: "c03", phase: "idle", step: 0, err: "", acc: {}, accA: {}, img: null, imgName: "", imgURL: "", imgRes: null, imgPhase: "idle", imgErr: "", spec: null }; W = null; SEL.clear(); closeDlg(); save(); location.hash = "#tableau"; render(); toast("Démo réinitialisée"); },
    "dlg-close": () => closeDlg(),
    "set-icones": (b) => { S.settings.icones = b.dataset.v; commit(b.dataset.v === "emoji" ? "Emoji activés" : "Pictogrammes activés"); },
    "copy-journal": () => {
      const rows = S.journal.filter((x) => !x.cid || inScope(x.cid)).map((x) => [x.t, x.action, x.cid ? fullName(S.clients.find((c) => c.id === x.cid)) : "Cabinet", x.who, x.detail].join("\t"));
      const txt = ["Date\tAction\tClient\tAuteur\tDétail"].concat(rows).join("\n");
      const manual = () => openDlg("Copier le journal", '<p class="muted">La copie automatique est bloquée ici. Sélectionnez le texte puis copiez-le.</p><label class="sr" for="jt">Journal</label><textarea id="jt" readonly rows="12">' + esc(txt) + "</textarea>");
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => toast(plural(rows.length, "ligne copiée", "lignes copiées")), manual); else manual();
    },
    "tab": (b) => { const cid = (route().arg || "").split("-")[0]; location.hash = "#client-" + cid + (b.dataset.v === "synthese" ? "" : "-" + b.dataset.v); },
    "skip": () => { const m = $("#page"); if (m) m.focus(); },
    "mf": (b) => { MF = b.dataset.v; render(); },
    "sel": (b) => { b.checked ? SEL.add(b.dataset.c) : SEL.delete(b.dataset.c); render(); },
    "sel-all": (b) => { $$('[data-a="sel"]').forEach((x) => (b.checked ? SEL.add(x.dataset.c) : SEL.delete(x.dataset.c))); render(); },
    "camp-from-sel": () => { resetW([...SEL]); location.hash = "#campagne-nouvelle"; },
    "cell": (b) => {
      const c = S.clients.find((x) => x.id === b.dataset.c); const d = docStatus(c, b.dataset.d);
      const gen = ["der", "lm", "recueil", "profil", "esg", "lcb"].includes(d.key);
      openDlg(d.label, '<div class="spread"><b>' + esc(fullName(c)) + "</b>" + stTag(d.st, d.txt) + '</div><div class="facts"><div class="fact"><div class="k">Signé ou reçu le</div><div class="v">' + (d.date ? fdate(d.date) : "Jamais") + '</div></div><div class="fact"><div class="k">Valable jusqu\'au</div><div class="v">' + (d.exp ? fdate(d.exp) : "Sans objet") + '</div></div><div class="fact"><div class="k">Conseiller</div><div class="v">' + esc(consName(c.conseiller)) + '</div></div></div><p class="muted" style="font-size:14px">' + esc(rule(d.key).aide) + "</p>",
        '<a class="btn" href="#client-' + c.id + '" data-a="dlg-close">Ouvrir la fiche</a>' + (c.docs[d.key].signe ? '<button class="btn pri" data-a="classer-doc" data-c="' + c.id + '" data-d="' + d.key + '">Classer</button>' : gen ? '<button class="btn pri" data-a="generer" data-c="' + c.id + '" data-d="' + d.key + '">' + ic("file-text") + "Générer et envoyer</button>" : '<button class="btn" data-a="recu" data-c="' + c.id + '" data-d="' + d.key + '">Marquer reçu</button><button class="btn pri" data-a="send-one" data-c="' + c.id + '" data-d="' + d.key + '">Envoyer au client</button>'));
    },
    "generer": (b) => dlgGenerer(b.dataset.c, b.dataset.d),
    "send-one": (b) => { sendOne(b.dataset.c, [b.dataset.d]); closeDlg(); commit("Envoyé au client pour signature"); },
    "recu": (b) => { const c = S.clients.find((x) => x.id === b.dataset.c); const k = b.dataset.d; c.docs[k] = { date: TODAY }; if (k === "cni") c.docs[k].exp = iso(addMonths(T, 120)); log("Document reçu", c.id, rule(k).label + " ajouté au dossier"); closeDlg(); commit(rule(k).court + " marqué comme reçu"); },
    "classer-doc": (b) => { const c = S.clients.find((x) => x.id === b.dataset.c); const k = b.dataset.d; const d = c.docs[k]; d.date = TODAY; if (k === "cni") d.exp = iso(addMonths(T, 120)); delete d.signe; delete d.attente; S.campagnes.forEach((kk) => kk.items.forEach((it) => { if (it.cid === c.id && it.statut === "signe" && it.docs.every((x) => !c.docs[x].signe)) { it.statut = "classe"; it.classe = TODAY; } })); log("Document classé", c.id, rule(k).label); closeDlg(); commit(rule(k).court + " classé"); },
    "maj-client": (b) => {
      const c = S.clients.find((x) => x.id === b.dataset.c);
      const ds = docsOf(c).filter((d) => d.st === "bad" || d.st === "warn");
      if (!ds.length) { openDlg("Dossier à jour", "<p>Aucun document de " + esc(fullName(c)) + " n'est à renouveler pour le moment.</p>"); return; }
      openDlg("Envoyer au client", "<p>" + plural(ds.length, "document pré-rempli", "documents pré-remplis") + ", envoyé" + (ds.length > 1 ? "s" : "") + " à " + esc(fullName(c)) + " avec un lien sécurisé pour signer :</p>" + ds.map((d) => '<div class="spread"><span>' + esc(d.label) + "</span>" + stTag(d.st, d.txt) + "</div>").join("") + '<pre class="mail-body">' + esc(templateMail(c, ds.map((d) => d.key), "cordial").corps) + "</pre>", '<button class="btn" data-a="dlg-close">Annuler</button><button class="btn pri" data-a="maj-ok" data-c="' + c.id + '">' + ic("paper-plane-tilt") + "Envoyer</button>");
    },
    "maj-ok": (b) => { const c = S.clients.find((x) => x.id === b.dataset.c); sendOne(c.id, docsOf(c).filter((d) => d.st === "bad" || d.st === "warn").map((d) => d.key)); closeDlg(); commit("Demande envoyée à " + fullName(c)); },
    "mail": (b) => { const c = S.clients.find((x) => x.id === b.dataset.c); const m = c.mails.find((x) => x.id === b.dataset.m); openDlg(m.objet, '<div class="muted" style="font-size:13.5px">De ' + esc(m.de) + ", le " + fdate(m.date) + "</div>" + (m.pj.length ? '<div class="src">' + ic("paperclip") + esc(m.pj.join(", ")) + "</div>" : "") + '<div class="mail-body">' + esc(m.corps) + "</div>"); },
    "add-actif": (b) => {
      openDlg("Ajouter une ligne de patrimoine", '<div class="fld"><label for="na-type">Type</label><select id="na-type" style="width:100%">' + Object.keys(PD.actifTypes).map((k) => '<option value="' + k + '">' + esc(PD.actifTypes[k].label) + "</option>").join("") + '</select></div><div class="fld"><label for="na-lib">Libellé</label><input type="text" id="na-lib" placeholder="Ex. Contrat Horizon Vie"></div><div class="fld"><label for="na-etab">Établissement</label><input type="text" id="na-etab"></div><div class="fld"><label for="na-mt">Montant (€, négatif pour une dette)</label><input type="number" id="na-mt" step="100"></div><label class="check"><input type="checkbox" id="na-gere"> Suivi par le cabinet (compte dans l\'encours conseillé)</label>', '<button class="btn" data-a="dlg-close">Annuler</button><button class="btn pri" data-a="add-actif-ok" data-c="' + b.dataset.c + '">Ajouter</button>');
    },
    "add-actif-ok": (b) => { const c = S.clients.find((x) => x.id === b.dataset.c); const lib = $("#na-lib").value.trim(); const mt = Number($("#na-mt").value); if (!lib || !mt) { $("#na-lib").focus(); return; } const type = $("#na-type").value; c.actifs.push({ id: "u" + Date.now().toString(36), type, libelle: lib.slice(0, 80), etab: $("#na-etab").value.trim().slice(0, 60), montant: mt, gere: $("#na-gere").checked, maj: TODAY }); log("Patrimoine modifié", c.id, "Ajout : " + lib); closeDlg(); commit("Ligne ajoutée"); },
    "classer": (b) => { const k = S.campagnes.find((x) => x.id === b.dataset.k); const it = k.items.find((i) => i.cid === b.dataset.c); classerItem(k, it); commit("Documents classés"); },
    "classer-tout": (b) => { const k = S.campagnes.find((x) => x.id === b.dataset.k); const its = k.items.filter((i) => i.statut === "signe" && inScope(i.cid)); its.forEach((it) => classerItem(k, it)); commit(plural(its.length, "dossier classé", "dossiers classés")); },
    "relancer": (b) => { const k = S.campagnes.find((x) => x.id === b.dataset.k); const it = k.items.find((i) => i.cid === b.dataset.c); it.relances.push(TODAY); it.statut = it.statut === "ouvert" ? "ouvert" : "relance"; log("Relance manuelle", it.cid, "Relance par mail"); commit("Relance envoyée"); },
    "relancer-dues": (b) => { const k = S.campagnes.find((x) => x.id === b.dataset.k); const its = k.items.filter((i) => { const n = nextRelance(i); return n && n !== "appel" && n <= TODAY && inScope(i.cid); }); its.forEach((it) => { it.relances.push(TODAY); if (it.statut === "envoye") it.statut = "relance"; log("Relance automatique", it.cid, "Relance par mail", "Patrimia"); }); commit(plural(its.length, "relance envoyée", "relances envoyées")); },
    "simuler": (b) => {
      const k = S.campagnes.find((x) => x.id === b.dataset.k); let n = 0;
      k.items.forEach((it) => { const r = Math.random(); if ((it.statut === "envoye" || it.statut === "relance") && r < 0.6) { it.statut = "ouvert"; it.ouvert = TODAY; log("Espace client consulté", it.cid, "Le client a ouvert son lien sécurisé", fullName(S.clients.find((c) => c.id === it.cid))); n++; } else if (it.statut === "ouvert" && r < 0.7) { signItem(it); n++; } });
      commit(n ? plural(n, "dossier a avancé", "dossiers ont avancé") : "Aucun changement cette fois, réessayez");
    },
    "voir-mail": (b) => { const k = S.campagnes.find((x) => x.id === b.dataset.k); const it = k.items.find((i) => i.cid === b.dataset.c); const c = S.clients.find((x) => x.id === it.cid); openDlg(it.objet || "Mail envoyé", '<div class="muted" style="font-size:13.5px">À ' + esc(c.email) + ", le " + fdate(it.envoye) + '</div><div class="mail-body">' + esc(it.corps) + '\n\nVotre espace sécurisé : lien personnel envoyé avec ce mail</div>' + (it.relances.length ? '<p class="muted" style="font-size:14px">Relances : ' + it.relances.map(fshort).join(", ") + "</p>" : "")); },
    "w-next": () => { if (W.step === 1) { W.drafts = {}; W.gen = "idle"; } W.step = Math.min(3, W.step + 1); render(); scrollTo(0, 0); },
    "w-back": () => { W.step = Math.max(1, W.step - 1); render(); },
    "w-all": (b) => { candidates().forEach((x) => (W.sel[x.c.id] = b.checked)); render(); },
    "w-sel": (b) => { W.sel[b.dataset.c] = b.checked; render(); },
    "w-bad": (b) => { W.bad = b.checked; render(); },
    "w-warn": (b) => { W.warn = b.checked; render(); },
    "w-doc": (b) => { const k = b.dataset.d; W.docs = b.checked ? W.docs.concat(k) : W.docs.filter((x) => x !== k); render(); },
    "w-ton": (b) => { W.ton = b.dataset.v; render(); },
    "w-gen": () => genDrafts(),
    "w-tpl": () => { candidates().filter((x) => W.sel[x.c.id]).forEach((x) => (W.drafts[x.c.id] = templateMail(x.c, x.keys, W.ton === "formel" ? "formel" : "cordial"))); W.err = ""; render(); },
    "w-launch": () => launchCampaign(),
    "cr-run": () => runCollecte(),
    "cr-here": (b) => { CR = Object.assign({}, CR, { cid: b.dataset.c, err: "", acc: {}, accA: {} }); runCollecte(true); },
    "classer-client": (b) => {
      const c = S.clients.find((x) => x.id === b.dataset.c); let n = 0;
      Object.keys(c.docs).forEach((k) => { const d = c.docs[k]; if (d.signe) { d.date = TODAY; if (k === "cni") d.exp = iso(addMonths(T, 120)); delete d.signe; delete d.attente; n++; } });
      S.campagnes.forEach((k) => k.items.forEach((it) => { if (it.cid === c.id && it.statut === "signe") { it.statut = "classe"; it.classe = TODAY; } }));
      log("Documents classés", c.id, plural(n, "document ajouté", "documents ajoutés") + " au dossier, échéances recalculées"); commit(plural(n, "document classé", "documents classés"));
    },
    "acc": (b) => { CR.acc[b.dataset.i] = b.checked; render(); },
    "accA": (b) => { CR.accA[b.dataset.i] = b.checked; render(); },
    "cr-apply": () => applyCollecte(),
    "spec": async (b) => { CR.spec = b.dataset.v; CR.imgName = SPECS.find((s) => s.id === CR.spec).label + " (spécimen fictif)"; CR.img = await specimenBlob(CR.spec); CR.imgURL = specimenURL(CR.spec); CR.imgRes = null; CR.imgErr = ""; CR.imgPhase = "idle"; CR.imgApplied = false; render(); },
    "img-run": () => runImg(),
    "img-apply": () => applyImg(),
    "ep-next": () => { EP.step++; render(); scrollTo(0, 0); },
    "ep-prev": () => { EP.step--; render(); },
    "ep-ok": (b) => { EP.ok = b.checked; },
    "ep-clear": () => { EP.signed = false; render(); },
    "ep-sign": () => {
      if (!EP.signed) { toast("Signez dans le cadre avant de valider"); return; }
      if (!EP.ok) { toast("Cochez la case de confirmation"); return; }
      const c = S.clients.find((x) => x.id === EP.cid);
      const e = EP.edits;
      if (e.adresse) { const mm = e.adresse.match(/^(.*?),?\s*(\d{5})\s+(.+)$/); if (mm) { c.adresse = mm[1].replace(/,\s*$/, ""); c.cp = mm[2]; c.ville = mm[3]; } }
      if (e.profession) c.profession = e.profession.slice(0, 80);
      if (e.situation) c.situation = e.situation.slice(0, 60);
      if (e.enfants && /^\d+$/.test(e.enfants.trim())) c.enfants = Number(e.enfants);
      const keys = docsOf(c).filter((d) => ["bad", "warn", "wait"].includes(d.st)).map((d) => d.key);
      let it = null;
      S.campagnes.forEach((k) => k.items.forEach((i) => { if (i.cid === c.id && ["envoye", "relance", "ouvert"].includes(i.statut)) it = i; }));
      if (!it) { sendOne(c.id, keys); it = individualCampaign().items.find((i) => i.cid === c.id && i.statut === "envoye"); }
      keys.forEach((k) => { if (!it.docs.includes(k)) it.docs.push(k); });
      if (Object.keys(e).length) log("Informations corrigées par le client", c.id, Object.keys(e).join(", "), fullName(c));
      signItem(it);
      EP.done = true; save(); render();
    }
  };

  /* ================= Routage et rendu ================= */
  function route() {
    const h = (location.hash || "#tableau").slice(1);
    const m = h.match(/^(clients|client|campagne|collecte|espace|conformite)-(.+)$/);
    if (m) return { name: m[1], arg: m[2] };
    return { name: h || "tableau", arg: null };
  }
  let lastRoute = "";
  function render() {
    const r = route();
    if (r.name === "client" && r.arg) { const parts = r.arg.split("-"); r.arg = parts[0]; TAB = { echanges: "activite", historique: "activite" }[parts[1]] || parts[1] || "synthese"; }
    // Un filtre passé dans l'adresse (depuis le tableau de bord) s'applique une fois, puis les boutons reprennent la main
    if ((r.name === "conformite" || r.name === "clients") && r.arg) { if (FILTERS.some((f) => f[0] === r.arg)) MF = r.arg; r.arg = null; try { history.replaceState(null, "", "#" + r.name); } catch (e) { } }
    const key = r.name + "-" + (r.arg || "");
    let html = "";
    if (r.name === "campagne" && r.arg === "nouvelle" && !W) resetW();
    switch (r.name) {
      case "tableau": html = pageTableau(); break;
      case "clients": html = pageClients(); break;
      case "client": html = pageClient(r.arg); break;
      case "conformite": html = pageConformite(); break;
      case "campagnes": html = pageCampagnes(); break;
      case "campagne": html = r.arg === "nouvelle" ? pageNouvelle() : pageCampagne(r.arg); break;
      case "collecte": html = pageCollecte(r.arg); break;
      case "espace": html = pageEspace(r.arg); break;
      case "journal": html = pageJournal(); break;
      case "reglages": html = pageReglages(); break;
      default: html = notFound();
    }
    const fresh = key !== lastRoute;
    const active = document.activeElement && document.activeElement.id;
    const caret = active && document.activeElement.selectionStart;
    document.body.classList.toggle("emoji", S.settings.icones === "emoji");
    $("#root").innerHTML = shell(r.name + (r.arg ? "-" + r.arg : ""), html);
    if (!fresh) $("#page").classList.remove("fade");
    lastRoute = key;
    if (active) { const el = document.getElementById(active); if (el && el.matches("input[type=search],input[type=text],textarea")) { el.focus(); try { el.setSelectionRange(caret, caret); } catch (e) { } } }
    if (r.name === "espace") initSig();
    bindFile();
    if (fresh) window.scrollTo(0, 0);
  }

  function bindFile() {
    const f = $("#file"), drop = $("#drop");
    if (!f) return;
    const take = (file) => { if (!file) return; if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) { CR.imgErr = "Format non pris en charge : utilisez une image JPEG, PNG, WebP ou GIF."; render(); return; } CR.img = file; CR.imgName = file.name; if (CR.imgURL && CR.imgURL.startsWith("blob:")) URL.revokeObjectURL(CR.imgURL); CR.imgURL = URL.createObjectURL(file); CR.spec = null; CR.imgRes = null; CR.imgErr = ""; CR.imgPhase = "idle"; CR.imgApplied = false; render(); };
    f.onchange = () => take(f.files[0]);
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); };
    drop.ondragleave = () => drop.classList.remove("over");
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); take(e.dataTransfer.files[0]); };
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-a]");
    if (b && A[b.dataset.a] && !(b.matches("input,select,textarea") && b.type !== "checkbox")) {
      if (b.tagName === "A" && b.dataset.a === "dlg-close") { closeDlg(); return; }
      if (b.tagName !== "INPUT") e.preventDefault();
      if (b.disabled) return;
      A[b.dataset.a](b, e);
      return;
    }
    const tr = e.target.closest("tr[data-go]");
    if (tr && !e.target.closest("a,button,input")) location.hash = tr.dataset.go;
    if (e.target.closest(".side a")) { $("#side").classList.remove("open"); $("#scrim").classList.remove("on"); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && $("#side") && $("#side").classList.contains("open")) { $("#side").classList.remove("open"); $("#scrim").classList.remove("on"); const bg = $(".burger"); if (bg) bg.focus(); return; }
    const tr = e.target.closest && e.target.closest("tr[data-go]");
    if (tr && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); location.hash = tr.dataset.go; }
  });
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "q") { Q = t.value; const r = route().name; if (r !== "clients" && r !== "conformite") { location.hash = "#clients"; } else render(); return; }
    if (t.id === "jq") { JQ = t.value; render(); return; }
    const a = t.dataset.a;
    if (a === "w-nom") W.nom = t.value;
    if (a === "w-obj") W.drafts[t.dataset.c].objet = t.value;
    if (a === "w-txt") W.drafts[t.dataset.c].corps = t.value;
    if (a === "ep-edit") EP.edits[t.dataset.k] = t.value;
    if (a === "sig-txt") typeSig(t.value);
  });
  document.addEventListener("change", (e) => {
    const t = e.target; const a = t.dataset.a; const st = S.settings;
    if (t.id === "scope") { S.scope = t.value; SEL.clear(); commit(); return; }
    if (a === "cr-client") { location.hash = "#collecte-" + t.value; return; }
    if (a === "w-jours") { W.jours = Math.max(0, Number(t.value) || 0); render(); return; }
    if (a === "set-alerte") { st.alerte = Math.max(0, Number(t.value) || 0); log("Règle modifiée", null, "Alerte orange à " + st.alerte + " jours"); commit("Réglage enregistré"); return; }
    if (a === "set-mois") { st.docs[t.dataset.d].mois = Math.max(1, Number(t.value) || 24); log("Règle modifiée", null, rule(t.dataset.d).label + " : validité " + st.docs[t.dataset.d].mois + " mois"); commit("Réglage enregistré"); return; }
    if (a === "set-requis") { st.docs[t.dataset.d].requis = t.value; log("Règle modifiée", null, rule(t.dataset.d).label + " : " + t.options[t.selectedIndex].text.toLowerCase()); commit("Réglage enregistré"); return; }
    if (a === "set-seuil") { st.docs[t.dataset.d].seuil = Math.max(0, Number(t.value) || 0); commit("Réglage enregistré"); return; }
    if (a === "set-rel") { st.relances[Number(t.dataset.i)] = Math.max(1, Number(t.value) || 1); st.relances.sort((x, y) => x - y); commit("Réglage enregistré"); return; }
    if (a === "set-auto") { st.autoRelance = t.checked; commit(t.checked ? "Relances automatiques activées" : "Relances automatiques désactivées"); return; }
    if (a === "set-conn") { st.connexions[t.dataset.v] = t.checked; commit(t.checked ? "Connexion activée (simulée)" : "Connexion désactivée"); return; }
    if (a === "ep-file") { const f = t.files[0]; if (f) { EP.files[t.dataset.d] = f.name; render(); } return; }
  });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) closeDlg(); });
  document.addEventListener("pointerover", (e) => { const box = e.target.closest && e.target.closest("[data-dz]"); if (!box) return; const t = e.target.closest("[data-k]"); hl(box, t && box.contains(t) ? t.dataset.k : null); });
  document.addEventListener("pointerout", (e) => { const box = e.target.closest && e.target.closest("[data-dz]"); if (box && !box.contains(e.relatedTarget)) hl(box, null); });
  window.addEventListener("hashchange", render);
  window.addEventListener("claude:export", (e) => {
    try { e.detail.setRows("#page table", scoped().map((c) => ({ Client: fullName(c), Conseiller: consName(c.conseiller), "Encours conseillé": eur(encours(c)), Conformité: clientState(c).st, ...Object.fromEntries(docsOf(c).map((d) => [d.court, d.txt + (d.exp ? " (" + fshort(d.exp) + ")" : "")])) }))); } catch (err) { /* export facultatif */ }
  });

  load();
  // Rechargement à chaud : on garde l'écran en cours (assistant, collecte, espace client)
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ W, EP: Object.assign({}, EP, { signed: false }), MF, TAB }));
  const boot = (d) => { if (d) { if (d.W) W = d.W; if (d.EP) EP = d.EP; if (d.MF) MF = d.MF; if (d.TAB) TAB = d.TAB; } save(); render(); };
  if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
}
