/* Patrimia v3 - coquille : barre haute, navigation mobile, routage, rendu, événements, raccourcis. */
(function () {
  "use strict";
  const P = window.P;
  const PD = window.PD;
  const { S, esc, fullName, consName } = P;
  const U = P.UI;
  const { ic, $, $$ } = U;
  const st = (P.st = P.st || {});

  const NAV = [
    ["aujourdhui", "Aujourd'hui", "house"],
    ["clients", "Clients", "users-three"],
    ["patrimoine", "Patrimoine", "chart-bar"],
    ["conformite", "Conformité", "shield-check"],
    ["operations", "Opérations", "kanban"],
    ["documents", "Documents", "files"]
  ];
  const SECTION = { client: "clients", campagne: "conformite", espace: "clients", reglages: "", aujourdhui: "aujourdhui" };
  const TITLES = { aujourdhui: "Aujourd'hui", clients: "Clients", client: "Fiche client", patrimoine: "Patrimoine", conformite: "Conformité", campagne: "Campagne", operations: "Opérations", documents: "Documents", reglages: "Réglages", espace: "Espace client" };

  const MARK = '<svg class="mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><defs><linearGradient id="mk-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34d399"/><stop offset="1" stop-color="#10b981"/></linearGradient></defs><rect width="24" height="24" rx="6" fill="url(#mk-g)"/><rect x=".5" y=".5" width="23" height="23" rx="5.5" fill="none" stroke="#ffffff" stroke-opacity=".18"/><path d="M9 17.5V6.5h3.9a3.3 3.3 0 0 1 0 6.6H9" fill="none" stroke="#03140d" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function route() {
    let h = decodeURIComponent((location.hash || "#aujourdhui").slice(1));
    if (h === "" || h === "tableau") h = "aujourdhui";
    const m = h.match(/^(client|campagne|collecte|espace|conformite|documents|patrimoine)-(.+)$/);
    if (m) return { name: m[1] === "collecte" ? "client" : m[1], arg: m[2] };
    return { name: h, arg: null };
  }

  /* Barre de l'application. Sur ordinateur (1280 px et plus) elle devient un panneau latéral
     graphite : cabinet et périmètre, recherche, rubriques avec compteurs, vues enregistrées, compte.
     En dessous, la même structure s'affiche en barre haute, et sur téléphone en barre d'onglets. */
  function railData() {
    const sigs = P.signals.all();
    const list = P.scoped();
    const retard = sigs.filter((s) => s.h === "retard").length;
    const action = list.filter((c) => sigs.some((s) => s.cid === c.id && (s.h === "retard" || s.h === "semaine"))).length;
    const contact = list.filter((c) => { const d = P.dernierContact(c); return d && P.daysBetween(d, P.TODAY) >= 365; }).length;
    const gros = list.filter((c) => P.amountMatch(c, { champ: "net", op: ">", v: 1000000 })).length;
    const echus = P.echeances(12).filter((x) => x.overdue).length;
    const camp = S.campagnes.slice().reverse().find((k) => P.campStats(k).classe < P.campStats(k).total);
    return { retard, action, contact, gros, echus, camp, ops: P.opsEnCours().length, clients: list.length };
  }
  function top(r) {
    const sec = SECTION[r.name] !== undefined ? SECTION[r.name] : r.name;
    const d = railData();
    const n = (v, sr, hot) => (v ? '<span class="nav-n mono' + (hot ? " hot" : "") + '">' + v + '<span class="sr"> ' + sr + "</span></span>" : "");
    const COUNT = { aujourdhui: n(d.retard, "en retard", true), clients: n(d.clients, "foyers"), conformite: n(d.echus, "documents échus"), operations: n(d.ops, "en cours") };
    const scopeOpts = '<option value="all"' + (S.scope === "all" ? " selected" : "") + ">Tout le cabinet</option>" + PD.conseillers.map((a) => '<option value="' + a.id + '"' + (S.scope === a.id ? " selected" : "") + ">" + esc(a.prenom + " " + a.nom) + "</option>").join("");
    const onClients = r.name === "clients";
    const views = [
      { label: "Action requise", icon: "lightning", attrs: 'data-a="view" data-v="action"', n: d.action, on: onClients && st.seg === "action" && !st.amount },
      { label: "Patrimoine net > 1 M€", icon: "stack", attrs: 'data-a="clients-filtre" data-f="net>1000000"', n: d.gros, on: onClients && st.amount && st.amount.champ === "net" && st.amount.v === 1000000 },
      { label: "Sans contact depuis 1 an", icon: "clock-counter-clockwise", attrs: 'data-a="view" data-v="contact"', n: d.contact, on: onClients && st.seg === "contact" && !st.amount }
    ];
    const viewItems = views.map((v) => '<li><button type="button" class="rail-it' + (v.on ? " on" : "") + '" ' + v.attrs + (v.on ? ' aria-current="true"' : "") + ">" + ic(v.icon) + '<span class="nav-l">' + esc(v.label) + "</span>" + n(v.n, "foyers") + "</button></li>").join("") +
      (d.camp ? '<li><a class="rail-it' + (r.name === "campagne" && r.arg === d.camp.id ? " on" : "") + '" href="#campagne-' + d.camp.id + '"' + (r.name === "campagne" && r.arg === d.camp.id ? ' aria-current="page"' : "") + ">" + ic("paper-plane-tilt") + '<span class="nav-l">' + esc(d.camp.nom) + "</span></a></li>" : "");
    const mac = navigator.platform && /Mac/.test(navigator.platform);
    return '<div class="top-in">' +
      '<div class="brand-row"><a class="brand" href="#aujourdhui" aria-label="Patrimia, retour à Aujourd\'hui">' + MARK + '<span class="wm">Patrimia</span></a><span class="demo" title="Toutes les données sont inventées">Démo</span></div>' +
      '<div class="ws"><span class="ws-k">' + esc(PD.cabinet.nom) + '</span><label class="sr" for="scope">Périmètre</label><select id="scope" class="scope" title="Périmètre affiché">' + scopeOpts + "</select></div>" +
      '<button type="button" class="search-btn" data-a="cmdk" aria-keyshortcuts="Control+K Meta+K">' + ic("magnifying-glass") + '<span class="sb-t">Rechercher ou agir</span><kbd class="sb-k">' + (mac ? "⌘K" : "Ctrl K") + "</kbd></button>" +
      '<nav class="nav" aria-label="Navigation principale">' + NAV.map((x) => '<a href="#' + x[0] + '"' + (sec === x[0] ? ' aria-current="page"' : "") + ">" + ic(x[2]) + '<span class="nav-l">' + x[1] + "</span>" + (COUNT[x[0]] || "") + "</a>").join("") + "</nav>" +
      '<div class="views"><p class="rail-h" id="views-h">Vues</p><ul aria-labelledby="views-h">' + viewItems + "</ul></div>" +
      '<div class="rail-foot"><a class="rail-it rail-set" href="#reglages"' + (r.name === "reglages" ? ' aria-current="page"' : "") + ">" + ic("gear-six") + '<span class="nav-l">Réglages</span></a>' +
      '<button type="button" class="me" data-a="user-menu" aria-haspopup="menu" aria-expanded="false" title="Compte et réglages"><span class="av" aria-hidden="true">' + esc(PD.utilisateur.ini) + '</span><span class="me-t"><b>' + esc(P.me) + "</b><small>" + esc(PD.utilisateur.role + ", " + PD.cabinet.nom) + "</small></span></button>" +
      '<p class="rail-kbd" aria-hidden="true"><kbd>' + (mac ? "⌘K" : "Ctrl K") + "</kbd> rechercher <kbd>?</kbd> raccourcis</p></div></div>";
  }
  function tabbar(r) {
    const sec = SECTION[r.name] !== undefined ? SECTION[r.name] : r.name;
    const items = [["aujourdhui", "Aujourd'hui", "house"], ["clients", "Clients", "users-three"], ["operations", "Opérations", "kanban"], ["conformite", "Conformité", "shield-check"]];
    const more = ["patrimoine", "documents", "reglages"].includes(sec) || r.name === "reglages";
    return items.map((n) => '<a href="#' + n[0] + '"' + (sec === n[0] ? ' aria-current="page"' : "") + ">" + ic(n[2]) + "<span>" + n[1] + "</span></a>").join("") +
      '<button type="button" data-a="more-menu" aria-haspopup="menu" aria-expanded="false"' + (more ? ' class="on"' : "") + ">" + ic("dots-three") + "<span>Plus</span></button>";
  }

  /* Clé de focus : retrouver l'élément équivalent après un nouveau rendu */
  function focusKey(el) {
    if (!el || el === document.body || !$("#main").contains(el)) return null;
    if (el.id) return "#" + CSS.escape(el.id);
    const d = el.dataset || {};
    const parts = ["a", "c", "d", "id", "v", "k", "i", "row", "op"].filter((k) => d[k] !== undefined).map((k) => "[data-" + k + '="' + CSS.escape(d[k]) + '"]');
    return parts.length ? el.tagName.toLowerCase() + parts.join("") : null;
  }

  let lastKey = "";
  /* Un rendu peut en déclencher un autre (un champ modifié qui perd le focus pendant le
     remplacement du contenu) : on le reporte à la fin du rendu en cours au lieu de l'imbriquer. */
  let rendering = false, again = false;
  function render() {
    if (rendering) { again = true; return; }
    rendering = true;
    try { draw(); } finally { rendering = false; }
    if (again) { again = false; render(); }
  }
  function draw() {
    const r = route();
    if (r.name === "collecte") r.name = "client";
    const view = P.V[r.name] || P.V.notfound;
    const key = r.name + "-" + (r.arg || "");
    const fresh = key !== lastKey;
    const act = document.activeElement;
    const fk = fresh ? null : focusKey(act);
    const caret = act && act.matches && act.matches("input[type=text],input[type=search],textarea") ? [act.selectionStart, act.selectionEnd] : null;
    const scrollY = window.scrollY;

    let html;
    try { html = view(r.arg); }
    catch (err) { console.error(err); html = '<div class="page"><div class="empty big">' + ic("warning") + "<h1>Un problème est survenu sur cette page</h1><p>" + esc(err.message) + '</p><a class="btn" href="#aujourdhui">Revenir à Aujourd\'hui</a></div></div>'; }
    $("#top").innerHTML = top(r);
    $("#tabbar").innerHTML = tabbar(r);
    const main = $("#main");
    main.innerHTML = html;
    main.classList.toggle("enter", fresh);
    document.title = (TITLES[r.name] || "Patrimia") + (r.name === "client" && r.arg ? " : " + fullName(P.byId(String(r.arg).split("-")[0])) : "") + " | Patrimia";
    lastKey = key;

    if (fresh) {
      window.scrollTo(0, 0);
      if (U.panel.open && !["client", "sig"].includes(U.panel.type)) U.closePanel();
      if (act && act !== document.body && !$("#dlg").open && !$("#cmdk").open && !(U.panel.open && $("#panel").contains(act))) { const h = main.querySelector("h1"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } }
    } else {
      window.scrollTo(0, scrollY);
      if (fk) { const el = main.querySelector(fk); if (el) { el.focus({ preventScroll: true }); if (caret && el.setSelectionRange) try { el.setSelectionRange(caret[0], caret[1]); } catch (e) { /* type sans sélection */ } } }
    }
    if (U.panel.open) U.renderPanel(false);
    if (r.name === "espace") P.initSig();
    bindFile();
  }
  P.render = render;
  P.route = route;

  /* Exécuter une cible (palette, liens d'action) */
  P.go = function (t) {
    if (!t) return;
    if (t.go) { if (location.hash === t.go) render(); else location.hash = t.go; return; }
    if (t.a && P.A[t.a]) { const ds = {}; Object.keys(t).forEach((k) => { if (k !== "a") ds[k] = String(t[k]); }); ds.a = t.a; P.A[t.a]({ dataset: ds, checked: false }); }
  };

  function bindFile() {
    const f = $("#file"), drop = $("#drop");
    if (!f) return;
    const take = (file) => { if (P.takeFile(file)) render(); };
    f.onchange = () => take(f.files[0]);
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); };
    drop.ondragleave = () => drop.classList.remove("over");
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); take(e.dataTransfer.files[0]); };
  }

  /* ================= Actions de la coquille ================= */
  Object.assign(P.A, {
    cmdk: () => U.openCmd(""),
    skip: () => { const h = $("#main h1") || $("#main"); h.setAttribute("tabindex", "-1"); h.focus(); },
    "user-menu": (b) => U.openMenu(b, [
      { label: "Réglages", a: "goto", h: "#reglages", icon: "gear-six" },
      { label: "Journal de conformité", a: "goto", h: "#conformite-journal", icon: "list-bullets" },
      { label: "Raccourcis clavier", a: "keys", icon: "keyboard" },
      "-",
      { label: "Réinitialiser la démo", a: "reset", icon: "arrow-counter-clockwise" }
    ]),
    // Vue enregistrée du panneau latéral : un segment de la liste des clients, filtres remis à zéro
    view: (b) => { st.seg = b.dataset.v; st.amount = null; st.cq = ""; if (location.hash !== "#clients") location.hash = "#clients"; else render(); },
    "more-menu": (b) => U.openMenu(b, [
      { label: "Patrimoine", a: "goto", h: "#patrimoine", icon: "chart-bar" },
      { label: "Documents", a: "goto", h: "#documents", icon: "files" },
      { label: "Rechercher ou agir", a: "cmdk", icon: "magnifying-glass" },
      "-",
      { label: "Réglages", a: "goto", h: "#reglages", icon: "gear-six" },
      { label: "Journal", a: "goto", h: "#conformite-journal", icon: "list-bullets" }
    ]),
    keys: () => U.openDlg("Raccourcis clavier", '<dl class="keys"><dt><kbd>Ctrl</kbd> <kbd>K</kbd> ou <kbd>/</kbd></dt><dd>Rechercher ou agir</dd><dt><kbd>G</kbd> puis <kbd>A</kbd></dt><dd>Aujourd\'hui</dd><dt><kbd>G</kbd> puis <kbd>C</kbd></dt><dd>Clients</dd><dt><kbd>G</kbd> puis <kbd>P</kbd></dt><dd>Patrimoine</dd><dt><kbd>G</kbd> puis <kbd>K</kbd></dt><dd>Conformité</dd><dt><kbd>G</kbd> puis <kbd>O</kbd></dt><dd>Opérations</dd><dt><kbd>G</kbd> puis <kbd>D</kbd></dt><dd>Documents</dd><dt><kbd>Échap</kbd></dt><dd>Fermer le panneau, le menu ou la fenêtre</dd><dt><kbd>?</kbd></dt><dd>Afficher cette aide</dd></dl>')
  });

  /* ================= Événements ================= */
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-a]");
    if (b && P.A[b.dataset.a]) {
      if (b.matches("input,select,textarea") && b.type !== "checkbox" && b.type !== "radio") return;
      if (b.tagName !== "INPUT") e.preventDefault();
      if (b.disabled || b.getAttribute("aria-disabled") === "true") return;
      if ($("#menu").contains(b)) U.closeMenu(false);
      P.A[b.dataset.a](b, e);
      return;
    }
    const tr = e.target.closest("tr[data-row], tr[data-op]");
    if (tr && !e.target.closest("a,button,input,select,label")) {
      if (tr.dataset.row) U.openPanel("client", tr.dataset.row, tr); else U.openPanel("op", tr.dataset.op, tr);
      return;
    }
    if (e.target.id === "scrim") U.closePanel();
  });
  document.addEventListener("submit", (e) => {
    const f = e.target.closest("form[data-form]");
    if (!f) return;
    e.preventDefault();
    const d = {}; new FormData(f).forEach((v, k) => (d[k] = v));
    if (P.F[f.dataset.form]) P.F[f.dataset.form](f, d);
  });
  let typing = null;
  document.addEventListener("input", (e) => {
    const t = e.target; const k = t.dataset && t.dataset.k;
    if (!k) return;
    if (["cq", "patQ", "mq", "dq", "jq"].includes(k)) { st[k] = t.value; if (k === "patQ") st.patAll = false; if (k === "dq") st.dAll = false; clearTimeout(typing); typing = setTimeout(render, 120); return; }
    if (k === "ep-edit") { P.EP.edits[t.dataset.f] = t.value; return; }
    if (k === "sig-txt") { P.typeSig(t.value); return; }
    const w = P.wizardInput(k, t);
    if (w === "render") { clearTimeout(typing); typing = setTimeout(render, 250); }
  });
  document.addEventListener("change", (e) => {
    const t = e.target; const s = S.settings;
    if (t.id === "scope") { S.scope = t.value; if (st.sel) st.sel.clear(); P.commit("Périmètre : " + P.scopeLabel()); return; }
    if (t.dataset.k === "ep-file") { const f = t.files[0]; if (f) { P.EP.files[t.dataset.d] = f.name; render(); } return; }
    const k = t.dataset.set; if (!k) return;
    const n = Number(t.value);
    const say = (detail) => { P.log("Règle modifiée", null, detail); P.commit("Réglage enregistré"); };
    if (k === "alerte") { s.alerte = Math.max(0, Math.min(365, n || 0)); say("Alerte à " + s.alerte + " jours avant l'échéance"); }
    else if (k === "mois") { s.docs[t.dataset.d].mois = Math.max(1, Math.min(120, n || 24)); say(P.rule(t.dataset.d).label + " : validité " + s.docs[t.dataset.d].mois + " mois"); }
    else if (k === "requis") { s.docs[t.dataset.d].requis = t.value; say(P.rule(t.dataset.d).label + " : " + t.options[t.selectedIndex].text.toLowerCase()); }
    else if (k === "seuil") { s.docs[t.dataset.d].seuil = Math.max(0, n || 0); say(P.rule(t.dataset.d).label + " : seuil de " + P.eurK(s.docs[t.dataset.d].seuil)); }
    else if (k.startsWith("sg-")) { const f = k.slice(3); s.seuils[f] = f === "concPart" ? Math.max(0.1, Math.min(1, (n || 40) / 100)) : Math.max(0, n || 0); say("Seuil des signaux modifié (" + t.labels[0].textContent + ")"); }
    else if (k === "rel") { s.relances[Number(t.dataset.i)] = Math.max(1, Math.min(90, n || 1)); s.relances.sort((a, b) => a - b); say("Relances à J+" + s.relances.join(", J+")); }
    else if (k === "auto") { s.autoRelance = t.checked; P.log("Règle modifiée", null, t.checked ? "Relances automatiques activées" : "Relances automatiques en pause"); P.commit(t.checked ? "Relances automatiques activées" : "Relances automatiques en pause"); }
    else if (k === "conn") { s.connexions[t.dataset.v] = t.checked; P.commit(t.checked ? "Connexion activée (simulée)" : "Connexion désactivée (simulée)"); }
  });

  let gPending = 0;
  document.addEventListener("keydown", (e) => {
    const t = e.target;
    const inField = t.matches && t.matches("input,select,textarea,[contenteditable]");
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if ($("#cmdk").open) U.closeCmd(); else U.openCmd(""); return; }
    if (e.key === "Escape" && U.panel.open && !$("#dlg").open && !$("#cmdk").open && $("#menu").hidden) { e.preventDefault(); U.closePanel(); return; }
    const row = t.closest && t.closest("tr[data-row], tr[data-op]");
    if (row && t === row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); if (row.dataset.row) U.openPanel("client", row.dataset.row, row); else U.openPanel("op", row.dataset.op, row); return; }
    if (inField || e.metaKey || e.ctrlKey || e.altKey || $("#dlg").open || $("#cmdk").open) return;
    if (e.key === "/") { e.preventDefault(); U.openCmd(""); return; }
    if (e.key === "?") { e.preventDefault(); P.A.keys(); return; }
    if (e.key.toLowerCase() === "g") { gPending = Date.now(); return; }
    if (gPending && Date.now() - gPending < 1200) {
      const dest = { a: "#aujourdhui", c: "#clients", p: "#patrimoine", k: "#conformite", o: "#operations", d: "#documents" }[e.key.toLowerCase()];
      gPending = 0;
      if (dest) { e.preventDefault(); location.hash = dest; }
    }
  });
  window.addEventListener("hashchange", () => { U.closeMenu(false); if ($("#cmdk").open) U.closeCmd(); render(); });
  window.addEventListener("claude:export", (e) => {
    try { e.detail.setRows("#main table", P.scoped().map((c) => ({ Client: fullName(c), Conseiller: consName(c.conseiller), "Patrimoine net": P.eur(P.actifNet(c)), "Encours conseillé": P.eur(P.encours(c)), Conformité: P.clientState(c).txt, ...Object.fromEntries(P.docsOf(c).map((d) => [d.court, d.txt + (d.exp ? " (" + P.fshort(d.exp) + ")" : "")])) }))); } catch (err) { /* export facultatif */ }
  });

  /* ================= Démarrage ================= */
  P.load();
  P.ai.listeners.push(() => { $$("[data-ai-badge]").forEach((el) => (el.outerHTML = P.aiBadge())); });
  P.ai.init();
  const hot = window.claude && window.claude.hot;
  const snapshot = () => ({ W: P.wizardState(), EP: Object.assign({}, P.EP, { signed: false }), st: Object.assign({}, st, { sel: [...(st.sel || [])] }) });
  if (hot && hot.snapshot) hot.snapshot(snapshot);
  const boot = (d) => {
    if (d) { if (d.W) P.setWizard(d.W); if (d.EP) Object.assign(P.EP, d.EP); if (d.st) { Object.assign(st, d.st); st.sel = new Set(d.st.sel || []); } }
    P.save(); render();
  };
  const start = () => { if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
