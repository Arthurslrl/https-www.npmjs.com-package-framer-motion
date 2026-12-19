/* Patrimia v3 - Conformité : échéancier, tableau (le fichier Excel du cabinet, en mieux), campagnes, journal. */
(function () {
  "use strict";
  const P = window.P;
  const PD = window.PD;
  const { S, esc, eur, eurK, pct, plural, fdate, fday, fshort, fmonth, rel, fullName, consName, TODAY, T } = P;
  const { ic, btn, status, glyph, legend, colChart, progress } = P.UI;
  const st = (P.st = P.st || {});
  st.confMonth = st.confMonth === undefined ? null : st.confMonth;
  st.mf = st.mf || "all";
  st.mq = st.mq || "";
  st.sel = st.sel || new Set();
  st.jq = st.jq || "";

  const SUB = [["", "Échéancier"], ["tableau", "Tableau"], ["campagnes", "Campagnes"], ["journal", "Journal"]];
  function head(cur, extra) {
    const states = P.scoped().map(P.clientState);
    const bad = states.reduce((s, x) => s + x.n.bad, 0), warn = states.reduce((s, x) => s + x.n.warn, 0), wait = states.reduce((s, x) => s + x.n.wait, 0);
    return '<header class="phead"><div><h1>Conformité</h1><p class="sub">' + plural(bad, "document expiré ou manquant", "documents expirés ou manquants") + ", " + plural(warn, "à renouveler", "à renouveler") + " sous " + S.settings.alerte + " jours, " + wait + " chez les clients.</p></div><div class=\"acts\">" + (extra || "") + '<a class="btn pri" href="#campagne-nouvelle">' + ic("paper-plane-tilt") + "<span>Nouvelle campagne</span></a></div></header>" +
      '<nav class="tabs" aria-label="Sections de la conformité">' + SUB.map((s) => '<a href="#conformite' + (s[0] ? "-" + s[0] : "") + '"' + (cur === s[0] ? ' aria-current="page"' : "") + ">" + s[1] + "</a>").join("") + "</nav>";
  }

  /* ---------- Échéancier ---------- */
  function echeancier() {
    const all = P.echeances(12);
    const months = [];
    for (let i = 0; i < 12; i++) { const d = P.addMonths(new Date(T.getFullYear(), T.getMonth(), 1), i); months.push(P.iso(d).slice(0, 7)); }
    const cols = [{ key: "retard", label: "Retard", value: all.filter((x) => x.overdue).length, hot: true }].concat(months.map((m) => ({ key: m, label: fmonth(m + "-01"), value: all.filter((x) => !x.overdue && x.date && x.date.slice(0, 7) === m).length })));
    cols.forEach((c) => { c.on = st.confMonth === c.key; c.act = { a: "conf-month", v: c.key }; const mois = c.key === "retard" ? "" : P.parse(c.key + "-01").toLocaleDateString("fr-FR", { month: "long", year: "numeric" }); c.tip = (mois || "En retard") + " : " + plural(c.value, "document"); c.aria = c.label + " " + plural(c.value, "document") + (mois ? " à renouveler en " + mois : " en retard"); });
    const sel = st.confMonth;
    const list = sel ? all.filter((x) => (sel === "retard" ? x.overdue : !x.overdue && x.date && x.date.slice(0, 7) === sel)) : all.filter((x) => x.overdue || P.daysBetween(TODAY, x.date) <= 62);
    const title = sel === "retard" ? "En retard" : sel ? P.parse(sel + "-01").toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : "En retard et deux prochains mois";
    const clients = [...new Set(list.map((x) => x.c.id))];
    return '<section class="sec"><div class="sec-h"><h2>Documents à renouveler sur douze mois</h2><span class="muted small">Cliquez une colonne pour filtrer</span></div>' +
      colChart(cols, { label: "Nombre de documents à renouveler par mois" }) + "</section>" +
      '<section class="sec"><div class="sec-h"><h2>' + esc(title.charAt(0).toUpperCase() + title.slice(1)) + ' <span class="mono muted">' + list.length + "</span></h2><div class=\"row\">" + (sel ? '<button type="button" class="btn sm ghost" data-a="conf-month" data-v="">Effacer le filtre</button>' : "") + (clients.length ? btn("Préparer une campagne (" + plural(clients.length, "client") + ")", { a: "camp-from-month" }, "sm", "paper-plane-tilt") : "") + "</div></div>" +
      (list.length ? '<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th scope="col">Échéance</th><th scope="col">Client</th><th scope="col">Document</th><th scope="col">Statut</th><th scope="col" class="r"><span class="sr">Action</span></th></tr></thead><tbody>' +
        list.slice(0, 80).map((x) => '<tr><td data-l="Échéance"><span class="mono' + (x.overdue ? " late" : "") + '">' + esc(x.date ? fshort(x.date) : "Jamais reçu") + '</span></td><td data-l="Client"><a class="who" href="#client-' + x.c.id + '-documents">' + esc(fullName(x.c)) + '</a></td><td data-l="Document"><button type="button" class="lnk-row" data-a="doc" data-c="' + x.c.id + '" data-d="' + x.d.key + '">' + esc(x.d.label) + '</button></td><td data-l="Statut">' + status(x.d.st, x.d.txt) + '</td><td class="r" data-l="Action">' + (P.GEN.includes(x.d.key) ? btn("Générer", { a: "generer", c: x.c.id, d: x.d.key }, "sm ghost") : btn("Demander", { a: "send-one", c: x.c.id, d: x.d.key }, "sm ghost")) + "</td></tr>").join("") +
        "</tbody></table></div>" : '<div class="empty">' + ic("check") + "<p>Aucun document à renouveler sur cette période.</p></div>") + "</section>";
  }

  /* ---------- Tableau (matrice clients x documents) ---------- */
  const MF = [["all", "Tous"], ["bad", "Expirés ou manquants"], ["warn", "À renouveler"], ["wait", "Chez le client"], ["ok", "À jour"]];
  function tableau() {
    let cl = P.scoped();
    const inF = (c, f) => { const s = P.clientState(c); return f === "all" || (f === "ok" ? s.st === "ok" : s.n[f] > 0); };
    const cnt = {}; MF.forEach((f) => (cnt[f[0]] = cl.filter((c) => inF(c, f[0])).length));
    cl = cl.filter((c) => inF(c, st.mf));
    if (st.mq) { const q = P.norm(st.mq); cl = cl.filter((c) => P.norm(fullName(c) + " " + consName(c.conseiller)).includes(q)); }
    const selN = [...st.sel].filter((id) => cl.some((c) => c.id === id)).length;
    return '<div class="toolbar"><div class="chips" role="group" aria-label="Filtrer par statut">' + MF.map((f) => '<button type="button" class="chip" data-a="mf" data-v="' + f[0] + '" aria-pressed="' + (st.mf === f[0]) + '">' + f[1] + '<span class="mono">' + cnt[f[0]] + "</span></button>").join("") + "</div>" +
      '<div class="search-in">' + ic("magnifying-glass") + '<label class="sr" for="mq">Filtrer par client</label><input type="search" id="mq" data-k="mq" value="' + esc(st.mq) + '" placeholder="Client ou conseiller…" autocomplete="off"></div></div>' +
      '<div class="matrix-top">' + legend() + (selN ? '<div class="selbar" role="status"><span>' + plural(selN, "client sélectionné", "clients sélectionnés") + "</span>" + btn("Créer une campagne", { a: "camp-from-sel" }, "sm pri", "paper-plane-tilt") + btn("Désélectionner", { a: "sel-none" }, "sm ghost") + "</div>" : "") + "</div>" +
      '<div class="tbl-wrap"><table class="tbl matrix"><caption class="sr">Statut des documents réglementaires par client. Chaque cellule ouvre le détail.</caption><thead><tr><th scope="col" class="cb"><input type="checkbox" data-a="sel-all" aria-label="Tout sélectionner" ' + (selN && selN === cl.length ? "checked" : "") + '></th><th scope="col">Client</th>' +
      PD.docTypes.map((t) => '<th scope="col" class="mx-h"><span title="' + esc(t.label) + '">' + esc(t.court) + "</span></th>").join("") + '<th scope="col">État</th></tr></thead><tbody>' +
      cl.map((c) => { const s = P.clientState(c); return '<tr><td class="cb"><input type="checkbox" data-a="sel" data-c="' + c.id + '" ' + (st.sel.has(c.id) ? "checked" : "") + ' aria-label="Sélectionner ' + esc(fullName(c)) + '"></td><th scope="row"><a class="who" href="#client-' + c.id + '-documents">' + esc(fullName(c)) + "</a><small class=\"muted\">" + esc(consName(c.conseiller)) + "</small></th>" +
        s.ds.map((d) => '<td class="mx"><button type="button" class="mx-b mx-' + d.st + '" data-a="doc" data-c="' + c.id + '" data-d="' + d.key + '" aria-label="' + esc(d.label + " : " + d.txt + (d.exp ? ", échéance " + fdate(d.exp) : "")) + '" data-tip="' + esc(d.court + " : " + d.txt + (d.exp ? ", " + fdate(d.exp) : "")) + '">' + glyph(d.st) + "</button></td>").join("") +
        "<td>" + status(s.st, s.txt) + "</td></tr>"; }).join("") +
      "</tbody></table></div>";
  }

  /* ---------- Campagnes ---------- */
  const STL = { envoye: ["wait", "Envoyé"], relance: ["warn", "Relancé"], ouvert: ["wait", "Lien ouvert"], signe: ["ok", "Signé, à classer"], classe: ["ok", "Classé"] };
  function campagnes() {
    const up = [];
    S.campagnes.forEach((k) => k.items.filter((i) => P.inScope(i.cid)).forEach((it) => { const nx = P.nextRelance(it); if (nx) up.push({ k, it, c: P.byId(it.cid), nx }); }));
    const key = (x) => (x.nx === "appel" ? "0" : x.nx);
    up.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
    const ks = S.campagnes.filter((k) => k.items.length).slice().reverse();
    return '<section class="sec"><div class="sec-h"><h2>Campagnes</h2><span class="muted small">Relances J+' + S.settings.relances.join(", J+") + ', puis appel. <a class="lnk" href="#reglages">Modifier</a></span></div>' +
      (ks.length ? '<ul class="camps">' + ks.map((k) => { const n = P.campStats(k); return '<li><a href="#campagne-' + k.id + '" class="camp-a"><span class="camp-t"><b>' + esc(k.nom) + "</b><small>Lancée le " + esc(fdate(k.cree)) + ", " + plural(n.total, "client") + ", " + plural(n.docs, "document") + "</small></span>" + '<span class="camp-p">' + progress(n) + "</span>" + ic("caret-right") + "</a></li>"; }).join("") + "</ul>" : '<div class="empty">' + ic("paper-plane-tilt") + "<p>Aucune campagne pour l'instant.</p></div>") + "</section>" +
      '<section class="sec"><div class="sec-h"><h2>Prochaines relances</h2>' + (S.settings.autoRelance ? status("ok", "Envoi automatique activé") : status("warn", "Envoi automatique en pause")) + "</div>" +
      (up.length ? '<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th scope="col">Client</th><th scope="col">Campagne</th><th scope="col">Statut</th><th scope="col">Prochaine étape</th><th scope="col" class="r"><span class="sr">Action</span></th></tr></thead><tbody>' +
        up.map((x) => { const s = STL[x.it.statut] || STL.envoye; const n = x.it.relances.length + 1; return '<tr><td data-l="Client"><a class="who" href="#client-' + x.c.id + '">' + esc(fullName(x.c)) + "</a><small class=\"muted\">" + esc(consName(x.c.conseiller)) + '</small></td><td data-l="Campagne">' + esc(x.k.nom) + '</td><td data-l="Statut">' + status(s[0], s[1]) + '</td><td data-l="Prochaine étape">' + (x.nx === "appel" ? status("bad", "Appeler le client") : x.nx <= TODAY ? status("warn", "Relance " + n + " à envoyer") : "Relance " + n + ", le " + esc(fday(x.nx))) + '</td><td class="r" data-l="Action">' + (x.nx === "appel" ? btn("Noter l'appel", { a: "note", c: x.c.id, type: "Appel" }, "sm") : btn("Relancer", { a: "relancer", k: x.k.id, c: x.c.id }, "sm ghost")) + "</td></tr>"; }).join("") +
        "</tbody></table></div>" : '<div class="empty">' + ic("check") + "<p>Aucune relance en attente.</p></div>") + "</section>";
  }
  P.V.campagne = function (id) {
    if (id === "nouvelle") return wizard();
    const k = S.campagnes.find((x) => x.id === id);
    if (!k) return P.V.notfound();
    const its = k.items.filter((i) => P.inScope(i.cid));
    const n = P.campStats(k);
    const dues = P.relancesDues().filter((x) => x.k.id === k.id).length;
    return '<div class="page"><nav class="crumb" aria-label="Fil d\'Ariane"><a href="#conformite-campagnes">Campagnes</a>' + ic("caret-right") + '<span aria-current="page">' + esc(k.nom) + "</span></nav>" +
      '<header class="phead"><div><h1>' + esc(k.nom) + '</h1><p class="sub">Lancée le ' + esc(fdate(k.cree)) + " par " + esc(k.par) + ". " + plural(n.total, "client") + ", " + plural(n.docs, "document") + ". " + esc(k.canal) + ".</p></div>" +
      '<div class="acts">' + btn("Simuler des réponses", { a: "simuler", k: k.id, title: "Démo : fait avancer quelques dossiers comme si les clients répondaient" }, "ghost", "cursor-click") + (dues ? btn("Relancer (" + dues + ")", { a: "relancer-dues" }, "", "envelope-simple") : "") + btn("Classer les signés (" + n.signe + ")", { a: "classer-tout", k: k.id }, "pri", "tray-arrow-down").replace("<button", n.signe ? "<button" : "<button disabled") + "</div></header>" +
      '<section class="sec">' + progress(n) + "</section>" +
      '<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th scope="col">Client</th><th scope="col">Documents</th><th scope="col">Statut</th><th scope="col" class="r">Envoyé le</th><th scope="col">Prochaine étape</th><th scope="col" class="r"><span class="sr">Actions</span></th></tr></thead><tbody>' +
      its.map((it) => {
        const c = P.byId(it.cid);
        const nx = P.nextRelance(it);
        const next = it.statut === "classe" ? "Terminé" : it.statut === "signe" ? "À classer" : nx === "appel" ? "Appeler le client" : nx ? (nx <= TODAY ? "Relance à envoyer" : "Relance le " + fday(nx)) : it.appel ? "Appel noté le " + fday(it.appel) : "";
        const s = STL[it.statut];
        return '<tr><td data-l="Client"><a class="who" href="#client-' + c.id + '">' + esc(fullName(c)) + "</a><small class=\"muted\">" + esc(consName(c.conseiller)) + '</small></td><td data-l="Documents">' + esc(it.docs.map((d) => P.rule(d).court).join(", ")) + '</td><td data-l="Statut">' + status(s[0], s[1]) + (it.relances.length ? '<small class="muted">' + plural(it.relances.length, "relance", "relances") + "</small>" : "") + '</td><td class="r mono" data-l="Envoyé le">' + esc(fshort(it.envoye)) + '</td><td data-l="Prochaine étape">' + esc(next) + '</td><td class="r" data-l="Actions"><span class="acts-r"><button type="button" class="btn sm ghost ico" data-a="voir-mail" data-k="' + k.id + '" data-c="' + c.id + '" aria-label="Voir le mail envoyé à ' + esc(fullName(c)) + '">' + ic("envelope-simple") + "</button>" +
          (["envoye", "relance", "ouvert"].includes(it.statut) ? btn("Relancer", { a: "relancer", k: k.id, c: c.id }, "sm ghost") : it.statut === "signe" ? btn("Classer", { a: "classer", k: k.id, c: c.id }, "sm pri") : "") + "</span></td></tr>";
      }).join("") + "</tbody></table></div></div>";
  };

  /* ---------- Assistant de campagne ---------- */
  let W = null;
  function resetW(preset) {
    W = { step: 1, bad: true, warn: true, jours: S.settings.alerte, docs: PD.docTypes.map((t) => t.key), sel: {}, ton: "cordial", drafts: {}, gen: "idle", err: "", nom: "Mise à jour " + T.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }), preset: null, init: false };
    if (preset) Object.assign(W, preset);
  }
  P.resetWizard = resetW;
  const crit = () => ({ bad: W.bad, warn: W.warn, jours: W.jours, docs: W.docs });
  function wizard() {
    if (!W) resetW();
    const cand = P.candidates(crit());
    if (!W.init) { cand.forEach((x) => { W.sel[x.c.id] = W.preset ? W.preset.includes(x.c.id) : true; }); W.init = true; }
    const chosen = cand.filter((x) => W.sel[x.c.id]);
    const steps = ["Clients", "Mails", "Envoi"];
    let body = "";
    if (W.step === 1) {
      body = '<section class="sec"><div class="sec-h"><h2>Critères</h2></div><div class="form-grid">' +
        '<div class="fld"><label for="w-nom">Nom de la campagne</label><input type="text" id="w-nom" data-k="w-nom" value="' + esc(W.nom) + '"></div>' +
        '<div class="fld"><label for="w-jours">Anticiper les échéances à (jours)</label><input type="number" class="w-num wide" id="w-jours" min="0" max="365" data-k="w-jours" value="' + W.jours + '" inputmode="numeric"></div>' +
        '<fieldset class="fld"><legend>Documents à reprendre</legend><label class="check"><input type="checkbox" data-a="w-bad" ' + (W.bad ? "checked" : "") + '> Expirés ou manquants</label><label class="check"><input type="checkbox" data-a="w-warn" ' + (W.warn ? "checked" : "") + "> Qui arrivent à échéance</label></fieldset></div>" +
        '<fieldset class="fld"><legend>Documents inclus</legend><div class="pick">' + PD.docTypes.map((t) => '<label class="check"><input type="checkbox" data-a="w-doc" data-d="' + t.key + '" ' + (W.docs.includes(t.key) ? "checked" : "") + "> " + esc(t.label) + "</label>").join("") + "</div></fieldset></section>" +
        '<section class="sec"><div class="sec-h"><h2>' + plural(cand.length, "client concerné", "clients concernés") + '</h2><label class="check"><input type="checkbox" data-a="w-all" ' + (chosen.length === cand.length && cand.length ? "checked" : "") + "> Tout sélectionner</label></div>" +
        (cand.length ? '<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th scope="col" class="cb"><span class="sr">Inclure</span></th><th scope="col">Client</th><th scope="col">Documents</th><th scope="col">Conseiller</th></tr></thead><tbody>' +
          cand.map((x) => '<tr><td class="cb" data-l="Inclure"><input type="checkbox" data-a="w-sel" data-c="' + x.c.id + '" ' + (W.sel[x.c.id] ? "checked" : "") + ' aria-label="Inclure ' + esc(fullName(x.c)) + '"></td><td data-l="Client"><b class="w5">' + esc(fullName(x.c)) + '</b></td><td data-l="Documents"><span class="st-list">' + x.keys.map((k) => { const d = P.docStatus(x.c, k); return status(d.st === "ok" ? "warn" : d.st, P.rule(k).court); }).join("") + '</span></td><td data-l="Conseiller">' + esc(consName(x.c.conseiller)) + "</td></tr>").join("") + "</tbody></table></div>"
          : '<div class="empty">' + ic("check") + "<p>Aucun client ne correspond à ces critères.</p></div>") + "</section>" +
        '<div class="wiz-foot">' + btn("Continuer avec " + plural(chosen.length, "client"), { a: "w-next" }, "pri").replace("<button", chosen.length ? "<button" : "<button disabled") + "</div>";
    }
    if (W.step === 2) {
      const ready = chosen.every((x) => W.drafts[x.c.id]);
      body = '<section class="sec"><div class="sec-h"><h2>Un mail par client</h2>' + P.aiBadge() + '</div><div class="row"><div class="seg" role="group" aria-label="Ton des mails">' + [["cordial", "Cordial"], ["formel", "Formel"], ["bref", "Très court"]].map((t) => '<button type="button" data-a="w-ton" data-v="' + t[0] + '" aria-pressed="' + (W.ton === t[0]) + '">' + t[1] + "</button>").join("") + "</div>" +
        btn(W.gen === "done" ? "Réécrire avec l'IA" : "Personnaliser avec l'IA", { a: "w-gen" }, "", "pencil-simple").replace("<button", W.gen === "run" ? "<button disabled" : "<button") + btn("Modèle standard", { a: "w-tpl" }, "ghost") + "</div>" +
        (W.gen === "run" ? '<p class="think" aria-live="polite"><span class="spin" aria-hidden="true"></span>Rédaction en cours pour ' + plural(chosen.length, "client") + "…</p>" : "") +
        (W.err ? '<p class="note warn">' + ic("info") + esc(W.err) + "</p>" : "") + "</section>" +
        '<div class="drafts">' + chosen.map((x) => { const d = W.drafts[x.c.id]; return '<article class="draft"><header><b>' + esc(fullName(x.c)) + '</b><span class="muted small">' + esc(x.c.email) + "</span></header>" + (d ? '<div class="fld"><label for="obj-' + x.c.id + '">Objet</label><input type="text" id="obj-' + x.c.id + '" data-k="w-obj" data-c="' + x.c.id + '" value="' + esc(d.objet) + '"></div><div class="fld"><label for="txt-' + x.c.id + '">Message</label><textarea id="txt-' + x.c.id + '" rows="9" data-k="w-txt" data-c="' + x.c.id + '">' + esc(d.corps) + "</textarea></div>" : '<p class="muted small">Pas encore rédigé.</p>') + "</article>"; }).join("") + "</div>" +
        '<p class="note">' + ic("link-simple") + "Le lien vers l'espace client sécurisé est ajouté sous la signature.</p>" +
        '<div class="wiz-foot">' + btn("Retour", { a: "w-back" }) + btn("Continuer", { a: "w-next" }, "pri").replace("<button", ready ? "<button" : "<button disabled") + "</div>";
    }
    if (W.step === 3) {
      const nd = chosen.reduce((s, x) => s + x.keys.length, 0);
      body = '<section class="sec"><div class="sec-h"><h2>Récapitulatif</h2></div><dl class="kv wide">' +
        [["Campagne", W.nom], ["Clients", String(chosen.length)], ["Documents pré-remplis", String(nd)], ["Canal", "Mail et espace client sécurisé"], ["Signature", "Électronique, ou papier scanné"], ["Relances", S.settings.autoRelance ? "J+" + S.settings.relances.join(", J+") + ", puis appel" : "Désactivées"]].map((f) => "<dt>" + f[0] + "</dt><dd>" + esc(f[1]) + "</dd>").join("") + "</dl></section>" +
        '<section class="sec"><div class="sec-h"><h2>Ensuite</h2></div><ol class="flow">' + [["Aujourd'hui", "Envoi des " + chosen.length + " mails avec le lien sécurisé"], ["À l'ouverture", "Le client vérifie ses informations pré-remplies et signe"], ["J+" + S.settings.relances[0], "Relance automatique si rien n'est signé"], ["J+" + S.settings.relances[S.settings.relances.length - 1], "Dernière relance, puis un appel apparaît dans Aujourd'hui"], ["À la signature", "Vous classez en un clic, les échéances se recalculent"]].map((x) => '<li><span class="mono">' + esc(x[0]) + "</span><span>" + esc(x[1]) + "</span></li>").join("") + "</ol>" +
        '<p class="note">' + ic("shield-check") + "Chaque client ne reçoit que ses propres documents. Chaque étape est tracée dans le journal.</p></section>" +
        '<div class="wiz-foot">' + btn("Retour", { a: "w-back" }) + btn("Lancer la campagne", { a: "w-launch" }, "pri", "paper-plane-tilt") + "</div>";
    }
    return '<div class="page"><nav class="crumb" aria-label="Fil d\'Ariane"><a href="#conformite-campagnes">Campagnes</a>' + ic("caret-right") + '<span aria-current="page">Nouvelle campagne</span></nav>' +
      '<header class="phead"><div><h1>Nouvelle campagne</h1></div><ol class="wsteps" aria-label="Étapes">' + steps.map((s, i) => '<li class="' + (W.step === i + 1 ? "on" : W.step > i + 1 ? "done" : "") + '"' + (W.step === i + 1 ? ' aria-current="step"' : "") + '><span class="mono">' + (i + 1) + "</span>" + s + "</li>").join("") + "</ol></header>" + body + "</div>";
  }
  function fillTemplates() { P.candidates(crit()).filter((x) => W.sel[x.c.id]).forEach((x) => (W.drafts[x.c.id] = P.templateMail(x.c, x.keys, W.ton))); }
  async function genDrafts() {
    const chosen = P.candidates(crit()).filter((x) => W.sel[x.c.id]);
    W.gen = "run"; W.err = ""; P.render();
    const r = await P.draftMails(chosen, W.ton);
    chosen.forEach((x) => {
      const o = r.out && r.out.find((y) => y && y.id === x.c.id);
      W.drafts[x.c.id] = o && o.corps ? { objet: String(o.objet || "Mise à jour de votre dossier"), corps: String(o.corps) } : P.templateMail(x.c, x.keys, W.ton);
    });
    W.err = r.err; W.gen = "done"; P.render();
  }

  /* ---------- Journal ---------- */
  function journal() {
    let j = S.journal.filter((x) => P.inScope(x.cid));
    if (st.jq) { const toks = P.norm(st.jq).split(/\s+/).filter(Boolean); j = j.filter((x) => { const t = P.norm(x.action + " " + x.detail + " " + x.who + " " + (x.cid ? fullName(P.byId(x.cid)) : "")); return toks.every((k) => t.includes(k)); }); }
    return '<div class="toolbar"><div class="search-in">' + ic("magnifying-glass") + '<label class="sr" for="jq">Filtrer le journal</label><input type="search" id="jq" data-k="jq" value="' + esc(st.jq) + '" placeholder="Client, action, auteur…" autocomplete="off"></div>' + btn("Copier le journal", { a: "copy-journal" }, "sm", "copy") + "</div>" +
      '<p class="muted small sum-line">' + plural(j.length, "entrée", "entrées") + ". Chaque action est horodatée, prête pour un contrôle.</p>" +
      '<div class="tbl-wrap"><table class="tbl stack journal"><thead><tr><th scope="col">Date</th><th scope="col">Action</th><th scope="col">Client</th><th scope="col">Auteur</th><th scope="col">Détail</th></tr></thead><tbody>' +
      j.slice(0, 250).map((x) => { const c = x.cid ? P.byId(x.cid) : null; return '<tr><td class="mono small" data-l="Date">' + esc(fshort(x.t) + " " + x.t.slice(11)) + '</td><td data-l="Action"><b class="w5">' + esc(x.action) + '</b></td><td data-l="Client">' + (c ? '<a href="#client-' + c.id + '">' + esc(fullName(c)) + "</a>" : '<span class="muted">Cabinet</span>') + '</td><td data-l="Auteur">' + esc(x.who) + '</td><td class="muted" data-l="Détail">' + esc(x.detail) + "</td></tr>"; }).join("") +
      "</tbody></table></div>";
  }

  P.V.conformite = function (arg) {
    const sub = SUB.some((s) => s[0] === arg) ? arg : "";
    const body = sub === "tableau" ? tableau() : sub === "campagnes" ? campagnes() : sub === "journal" ? journal() : echeancier();
    return '<div class="page">' + head(sub) + body + "</div>";
  };

  Object.assign(P.A, {
    "conf-month": (b) => { st.confMonth = b.dataset.v && st.confMonth !== b.dataset.v ? b.dataset.v : null; P.render(); },
    "camp-from-month": () => {
      const all = P.echeances(12); const m = st.confMonth;
      const list = m ? all.filter((x) => (m === "retard" ? x.overdue : !x.overdue && x.date && x.date.slice(0, 7) === m)) : all.filter((x) => x.overdue || P.daysBetween(TODAY, x.date) <= 62);
      const ids = [...new Set(list.map((x) => x.c.id))];
      let jours = 62;
      if (m && m !== "retard") { const end = new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0); jours = Math.max(0, Math.round((end - T) / 86400000)); }
      const label = m === "retard" ? "Régularisation des dossiers" : m ? "Échéances de " + P.parse(m + "-01").toLocaleDateString("fr-FR", { month: "long" }) : "Échéances des deux prochains mois";
      resetW({ preset: ids, jours: m === "retard" ? S.settings.alerte : jours, warn: m !== "retard", nom: label });
      location.hash = "#campagne-nouvelle";
    },
    mf: (b) => { st.mf = b.dataset.v; P.render(); },
    sel: (b) => { b.checked ? st.sel.add(b.dataset.c) : st.sel.delete(b.dataset.c); P.render(); },
    "sel-all": (b) => { P.UI.$$('[data-a="sel"]').forEach((x) => (b.checked ? st.sel.add(x.dataset.c) : st.sel.delete(x.dataset.c))); P.render(); },
    "sel-none": () => { st.sel.clear(); P.render(); },
    "camp-from-sel": () => { resetW({ preset: [...st.sel], nom: "Mise à jour ciblée" }); location.hash = "#campagne-nouvelle"; },
    // Passage aux mails : chaque client reçoit d'emblée le modèle standard, l'IA ne sert qu'à personnaliser
    "w-next": () => { if (W.step === 1) { W.drafts = {}; W.gen = "idle"; W.err = ""; W.edited = false; fillTemplates(); } W.step = Math.min(3, W.step + 1); P.render(); window.scrollTo(0, 0); },
    "w-back": () => { W.step = Math.max(1, W.step - 1); P.render(); },
    "w-all": (b) => { P.candidates(crit()).forEach((x) => (W.sel[x.c.id] = b.checked)); P.render(); },
    "w-sel": (b) => { W.sel[b.dataset.c] = b.checked; P.render(); },
    "w-bad": (b) => { W.bad = b.checked; P.render(); },
    "w-warn": (b) => { W.warn = b.checked; P.render(); },
    "w-doc": (b) => { const k = b.dataset.d; W.docs = b.checked ? W.docs.concat(k) : W.docs.filter((x) => x !== k); P.render(); },
    "w-ton": (b) => { W.ton = b.dataset.v; if (W.gen !== "done" && !W.edited) fillTemplates(); P.render(); },
    "w-gen": () => genDrafts(),
    "w-tpl": () => { fillTemplates(); W.gen = "idle"; W.edited = false; W.err = ""; P.render(); },
    "w-launch": () => {
      const chosen = P.candidates(crit()).filter((x) => W.sel[x.c.id]);
      const k = P.launchCampaign(W.nom, chosen, W.drafts);
      W = null; st.sel.clear(); P.save();
      location.hash = "#campagne-" + k.id;
      P.UI.toast("Campagne lancée : " + plural(chosen.length, "mail envoyé", "mails envoyés"));
    }
  });
  P.wizardInput = (k, el) => {
    if (!W) return false;
    if (k === "w-nom") W.nom = el.value;
    else if (k === "w-obj") { W.drafts[el.dataset.c].objet = el.value; W.edited = true; }
    else if (k === "w-txt") { W.drafts[el.dataset.c].corps = el.value; W.edited = true; }
    else if (k === "w-jours") { W.jours = Math.max(0, Math.min(365, Number(el.value) || 0)); return "render"; }
    else return false;
    return true;
  };
  P.wizardState = () => W;
  P.setWizard = (w) => { W = w; };
})();
