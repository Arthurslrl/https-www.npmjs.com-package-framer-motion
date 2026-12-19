/* Patrimia v3 - actions partagées : envois, classement, opérations, échanges, signaux, dialogues. */
(function () {
  "use strict";
  const P = window.P;
  const PD = window.PD;
  const { S, esc, eur, eurK, plural, fdate, fday, fullName, consName, TODAY } = P;
  const U = P.UI;
  const { ic, btn, status } = U;
  const commit = (msg, undo) => { P.save(); P.render(); if (msg) U.toast(msg, undo); };
  P.commit = commit;

  P.aiBadge = () => {
    const s = P.ai.state;
    return '<span class="ai-b' + (s === "on" ? " on" : "") + '" data-ai-badge>' + (s === "on" ? ic("check") + "IA connectée" : s === "pending" ? ic("hourglass-medium") + "Connexion à l'IA…" : ic("info") + "IA simulée") + "</span>";
  };

  /* Annulation des décisions sur les signaux */
  let lastSig = null;
  const keepSig = (id) => { lastSig = { id, prev: S.sig[id] ? Object.assign({}, S.sig[id]) : null }; };

  /* Liste des documents à renouveler d'un client */
  const todoDocs = (c) => P.docsOf(c).filter((d) => d.st === "bad" || d.st === "warn");

  Object.assign(P.A, {
    "dlg-close": () => U.closeDlg(),
    "panel-close": () => U.closePanel(),
    goto: (b) => { location.hash = b.dataset.h; },

    /* ---------- Signaux ---------- */
    "sig-open": (b) => U.openPanel("sig", b.dataset.id, b.closest ? b : null),
    "sig-menu": (b) => {
      const s = P.signals.find(b.dataset.id); if (!s) return;
      const items = [{ label: "Reporter d'une semaine", a: "sig-snooze", id: s.id, j: 7, icon: "clock" }, { label: "Reporter d'un mois", a: "sig-snooze", id: s.id, j: 30, icon: "calendar-blank" }, { label: "Écarter…", a: "sig-dismiss", id: s.id, icon: "x" }];
      if (s.cid) items.push("-", { label: "Ouvrir la fiche", a: "goto", h: "#client-" + s.cid, icon: "arrow-right" });
      U.openMenu(b, items);
    },
    "sig-snooze": (b) => {
      const s = P.signals.find(b.dataset.id); if (!s) return;
      const j = Number(b.dataset.j) || 7;
      keepSig(s.id); U.closeMenu(); if (U.panel.type === "sig") U.closePanel();
      P.signals.snooze(s.id, j, s.title);
      commit("Reporté au " + fday(P.iso(P.addDays(P.T, j))), "sig-undo");
    },
    "sig-dismiss": (b) => {
      const s = P.signals.find(b.dataset.id); if (!s) return;
      U.closeMenu();
      U.openDlg("Écarter ce signal ?", '<p><b>' + esc(s.title) + "</b>" + (s.cid ? ", " + esc(fullName(P.byId(s.cid))) : "") + '</p><form id="f-dismiss" data-form="dismiss" data-id="' + esc(s.id) + '"><fieldset class="fld"><legend>Motif, conservé dans le journal</legend>' +
        ["Déjà traité hors de Patrimia", "Non pertinent pour ce client", "Décision du client", "Autre"].map((m, i) => '<label class="check"><input type="radio" name="motif" value="' + esc(m) + '"' + (i === 0 ? " checked" : "") + "> " + esc(m) + "</label>").join("") + "</fieldset></form>",
        btn("Annuler", { a: "dlg-close" }) + '<button type="submit" form="f-dismiss" class="btn pri">Écarter</button>');
    },
    "sig-done": (b) => {
      const s = P.signals.find(b.dataset.id); if (!s) return;
      keepSig(s.id); if (U.panel.type === "sig") U.closePanel();
      P.signals.done(s.id, s.title);
      commit("Marqué comme vérifié", "sig-undo");
    },
    "sig-undo": () => {
      if (!lastSig) return;
      if (lastSig.prev) S.sig[lastSig.id] = lastSig.prev; else delete S.sig[lastSig.id];
      P.log("Décision annulée", (lastSig.id.match(/c\d\d/) || [null])[0], "Signal rétabli");
      lastSig = null; commit("Signal rétabli");
    },

    /* ---------- Documents et envois ---------- */
    doc: (b) => U.openPanel("doc", b.dataset.c + ":" + b.dataset.d, b),
    "maj-client": (b) => {
      const c = P.byId(b.dataset.c);
      const ds = todoDocs(c);
      if (!ds.length) { U.openDlg("Dossier à jour", "<p>Aucun document de " + esc(fullName(c)) + " n'est à renouveler pour le moment.</p>"); return; }
      const m = P.templateMail(c, ds.map((d) => d.key), "cordial");
      U.openDlg("Envoyer à " + fullName(c), "<p>" + plural(ds.length, "document pré-rempli", "documents pré-remplis") + ", avec un lien sécurisé pour vérifier et signer :</p><ul class=\"plain\">" + ds.map((d) => "<li>" + status(d.st, d.label) + "</li>").join("") + '</ul><p class="muted small">À ' + esc(c.email) + ", objet : " + esc(m.objet) + '</p><div class="mail-body">' + esc(m.corps) + "</div>",
        btn("Annuler", { a: "dlg-close" }) + btn("Envoyer", { a: "maj-ok", c: c.id }, "pri", "paper-plane-tilt"), { wide: true });
    },
    "maj-ok": (b) => { const c = P.byId(b.dataset.c); P.sendOne(c.id, todoDocs(c).map((d) => d.key)); U.closeDlg(); commit("Demande envoyée à " + fullName(c)); },
    "send-one": (b) => { P.sendOne(b.dataset.c, [b.dataset.d]); U.closeDlg(); commit(P.rule(b.dataset.d).court + " envoyé pour signature"); },
    generer: (b) => {
      const c = P.byId(b.dataset.c); const key = b.dataset.d;
      const r = P.rule(key); const d = P.docStatus(c, key); const f = P.docFields(c, key);
      const ro = !!b.dataset.ro;
      const body = (ro ? "" : '<p class="row spread"><span class="tag">' + f.pct + " % pré-rempli</span>" + status(d.st, d.txt) + "</p>") +
        '<div class="paper"><div class="paper-h"><span>' + esc(PD.cabinet.nom) + "</span><span>" + esc(PD.cabinet.orias) + "</span></div><h3>" + esc(r.label) + '</h3><dl class="paper-f">' +
        f.fields.map((x) => "<dt>" + esc(x[0]) + "</dt><dd>" + (x[1] ? esc(x[1]) : '<span class="todo">À compléter</span>') + "</dd>").join("") + "</dl><p class=\"paper-n\">Document généré le " + esc(fdate(TODAY)) + ", à signer par le client et le conseiller.</p></div>" +
        (f.miss && !ro ? '<p class="note">' + ic("info") + plural(f.miss, "champ manque", "champs manquent") + " : le client les complétera dans son espace, ou l'IA peut les chercher dans ses mails.</p>" : "");
      const canSend = d.st !== "wait";
      U.openDlg(r.label, body, ro ? btn("Fermer", { a: "dlg-close" }) : (f.miss && (c.mails.length || c.fichiers.length) ? btn("Compléter avec l'IA", { a: "collecte", c: c.id }, "ghost", "files") : "") + btn(canSend ? "Envoyer pour signature" : "Déjà chez le client", { a: "send-one", c: c.id, d: key }, "pri", "paper-plane-tilt").replace("<button", canSend ? "<button" : "<button disabled"), { wide: true });
    },
    recu: (b) => { const c = P.byId(b.dataset.c); const k = b.dataset.d; P.stamp(c, k); P.log("Document reçu", c.id, P.rule(k).label + " ajouté au dossier"); commit(P.rule(k).court + " marqué comme reçu"); },
    "classer-doc": (b) => {
      const c = P.byId(b.dataset.c); const k = b.dataset.d; P.stamp(c, k);
      S.campagnes.forEach((kk) => kk.items.forEach((it) => { if (it.cid === c.id && it.statut === "signe" && it.docs.every((x) => !(c.docs[x] || {}).signe)) { it.statut = "classe"; it.classe = TODAY; } }));
      P.log("Document classé", c.id, P.rule(k).label); commit(P.rule(k).court + " classé");
    },
    "classer-client": (b) => { const n = P.classerClient(b.dataset.c); commit(plural(n, "document classé", "documents classés")); },
    classer: (b) => { const k = S.campagnes.find((x) => x.id === b.dataset.k); const it = k && k.items.find((i) => i.cid === b.dataset.c && i.statut === "signe"); if (it) { P.classerItem(it); commit("Documents classés"); } },
    "classer-tout": (b) => { const n = P.classerTout(b.dataset.k); commit(n ? plural(n, "dossier classé", "dossiers classés") + ", échéances recalculées" : "Aucun dossier signé à classer"); },
    relancer: (b) => { if (P.relancer(b.dataset.k, b.dataset.c)) commit("Relance envoyée à " + fullName(P.byId(b.dataset.c))); },
    "relancer-dues": () => { const n = P.relancerDues(); commit(n ? plural(n, "relance envoyée", "relances envoyées") : "Aucune relance à envoyer aujourd'hui"); },
    simuler: (b) => { const n = P.simuler(b.dataset.k); commit(n ? plural(n, "dossier a avancé", "dossiers ont avancé") + " (simulation)" : "Aucun changement cette fois, réessayez"); },
    "voir-mail": (b) => {
      const k = S.campagnes.find((x) => x.id === b.dataset.k); const it = k.items.find((i) => i.cid === b.dataset.c); const c = P.byId(it.cid);
      U.openDlg(it.objet || "Mail envoyé", '<p class="muted small">À ' + esc(c.email) + ", le " + esc(fdate(it.envoye)) + (it.relances.length ? ". Relances : " + esc(it.relances.map(P.fshort).join(", ")) : "") + '</p><div class="mail-body">' + esc(it.corps) + "\n\nVotre espace sécurisé : lien personnel joint à ce mail</div>", null, { wide: true });
    },
    mail: (b) => U.openPanel("mail", b.dataset.c + ":" + b.dataset.m, b),
    file: (b) => U.openPanel("file", b.dataset.c + ":" + b.dataset.f, b),

    /* ---------- Opérations ---------- */
    op: (b) => U.openPanel("op", b.dataset.id, b),
    "op-new": (b) => {
      const d = b.dataset || {};
      const cid = d.c || "";
      const type = d.type || "placement";
      // Une opération proposée par un signal y reste reliée (le signal sort d'Aujourd'hui tant qu'elle existe)
      const fromRow = b.closest && b.closest("[data-sig]");
      const sig = !d.type ? "" : fromRow ? fromRow.dataset.sig : U.panel.type === "sig" ? U.panel.id : (d.sig || "");
      const clients = P.scoped().slice().sort((x, y) => x.nom.localeCompare(y.nom));
      U.closeMenu();
      U.openDlg("Nouvelle opération", '<form id="f-op" data-form="op" class="form-grid"' + (sig ? ' data-sig="' + esc(sig) + '"' : "") + ">" +
        '<div class="fld"><label for="op-c">Client</label><select id="op-c" name="cid" required>' + (cid ? "" : '<option value="">Choisir un client</option>') + clients.map((c) => '<option value="' + c.id + '"' + (c.id === cid ? " selected" : "") + ">" + esc(fullName(c)) + "</option>").join("") + "</select></div>" +
        '<div class="fld"><label for="op-t">Type</label><select id="op-t" name="type">' + Object.keys(P.OP_TYPES).map((k) => '<option value="' + k + '"' + (k === type ? " selected" : "") + ">" + esc(P.OP_TYPES[k]) + "</option>").join("") + "</select></div>" +
        '<div class="fld span2"><label for="op-l">Intitulé</label><input id="op-l" name="libelle" type="text" maxlength="90" value="' + esc(P.OP_TYPES[type]) + '" required></div>' +
        '<div class="fld"><label for="op-m">Montant (€)</label><input id="op-m" name="montant" type="number" min="0" step="1000" inputmode="numeric" value="' + esc(d.montant || "") + '"></div>' +
        '<div class="fld"><label for="op-e">Échéance</label><input id="op-e" name="echeance" type="date" value="' + P.iso(P.addDays(P.T, 21)) + '" min="' + TODAY + '"></div>' +
        '<div class="fld"><label for="op-s">Support créé à l\'exécution</label><select id="op-s" name="support">' + Object.keys(P.SUPPORTS).map((k) => '<option value="' + k + '"' + (k === (d.support || "") ? " selected" : "") + ">" + esc(P.SUPPORTS[k]) + "</option>").join("") + "</select></div>" +
        '<label class="check fld-check"><input type="checkbox" name="liq"' + (d.liq ? " checked" : "") + "> Financé par les liquidités du foyer</label>" +
        '<div class="fld span2"><label for="op-n">Note</label><textarea id="op-n" name="note" rows="3" maxlength="400" placeholder="Contexte, répartition envisagée, points à valider…"></textarea></div>' +
        (sig ? '<p class="note span2">' + ic("link-simple") + "Reliée au signal : il disparaîtra d'Aujourd'hui tant que l'opération existe.</p>" : "") + "</form>",
        btn("Annuler", { a: "dlg-close" }) + '<button type="submit" form="f-op" class="btn pri">Ouvrir l\'opération</button>', { wide: true });
    },
    "op-next": (b) => { const o = P.moveOp(b.dataset.id, 1); if (o) commit(o.etape === 3 ? "Opération exécutée" + (o.support ? ", patrimoine mis à jour" : "") : "Étape : " + P.ETAPES[o.etape].toLowerCase()); },
    "op-prev": (b) => { const o = P.moveOp(b.dataset.id, -1); if (o) commit("Revenue à l'étape " + P.ETAPES[o.etape].toLowerCase()); },
    "op-del": (b) => { const o = S.ops.find((x) => x.id === b.dataset.id); if (!o) return; U.openDlg("Abandonner l'opération ?", "<p>« " + esc(o.libelle) + " » sera retirée. Le journal en garde la trace." + (o.etape === 3 ? " Le patrimoine déjà mis à jour n'est pas modifié." : "") + "</p>", btn("Garder", { a: "dlg-close" }) + btn("Abandonner", { a: "op-del-ok", id: o.id }, "pri danger")); },
    "op-del-ok": (b) => { P.deleteOp(b.dataset.id); U.closeDlg(); if (U.panel.type === "op") U.closePanel(); commit("Opération abandonnée"); },

    /* ---------- Relation ---------- */
    note: (b) => {
      const c = P.byId(b.dataset.c); const t = b.dataset.type || "Appel";
      U.closeMenu();
      U.openDlg("Noter un échange avec " + fullName(c), '<form id="f-note" data-form="note" data-c="' + c.id + '" class="stack-f">' + (t === "Appel" ? '<p class="muted small">Téléphone : <span class="mono">' + esc(c.tel) + "</span></p>" : "") +
        '<div class="fld"><label for="dn-type">Type</label><select id="dn-type" name="type">' + ["Appel", "Rendez-vous", "Mail", "Note"].map((x) => "<option" + (x === t ? " selected" : "") + ">" + x + "</option>").join("") + "</select></div>" +
        '<div class="fld"><label for="dn-txt">Compte rendu</label><textarea id="dn-txt" name="texte" rows="5" required placeholder="Ce qui a été dit, décidé ou demandé…"></textarea></div></form>',
        btn("Annuler", { a: "dlg-close" }) + '<button type="submit" form="f-note" class="btn pri">Enregistrer</button>');
    },
    "rdv-plan": (b) => {
      const c = P.byId(b.dataset.c); const r = S.rdv[c.id];
      U.closeMenu();
      U.openDlg("Rendez-vous avec " + fullName(c), '<form id="f-rdv" data-form="rdv" data-c="' + c.id + '" class="form-grid"><div class="fld"><label for="rv-d">Date</label><input id="rv-d" name="date" type="date" required min="' + TODAY + '" value="' + esc(r && r.date >= TODAY ? r.date : P.iso(P.addDays(P.T, 14))) + '"></div><div class="fld"><label for="rv-o">Objet</label><input id="rv-o" name="objet" type="text" maxlength="80" value="' + esc(r && r.date >= TODAY ? r.objet : "Bilan annuel") + '"></div></form>',
        btn("Annuler", { a: "dlg-close" }) + '<button type="submit" form="f-rdv" class="btn pri">Planifier</button>');
    },
    brief: (b) => U.openPanel("brief", b.dataset.c, b),
    "brief-copy": (b) => {
      const txt = P.briefText(P.byId(b.dataset.c));
      const manual = () => U.openDlg("Copier la fiche", '<p class="muted small">La copie automatique est bloquée ici : sélectionnez le texte puis copiez-le.</p><label class="sr" for="bt">Fiche</label><textarea id="bt" readonly rows="14">' + esc(txt) + "</textarea>");
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => U.toast("Fiche copiée"), manual); else manual();
    },

    /* ---------- Lecture IA du dossier ---------- */
    collecte: (b) => {
      const cid = b.dataset.c;
      U.closeDlg(); U.closeMenu(); if (U.panel.open) U.closePanel();
      const go = "#client-" + cid;
      const run = () => { P.runCollecte(cid, true, () => P.render()); setTimeout(() => { const el = document.getElementById("lecture"); if (el) el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }, 60); };
      if (location.hash !== go) { location.hash = go; setTimeout(run, 30); } else run();
    },
    "cr-apply": (b) => { const r = P.applyCollecte(b.dataset.c); if (r) commit("Dossier de " + fullName(P.byId(b.dataset.c)) + " mis à jour"); },

    /* ---------- Patrimoine ---------- */
    "add-actif": (b) => {
      U.closeMenu();
      U.openDlg("Ajouter une ligne de patrimoine", '<form id="f-actif" data-form="actif" data-c="' + b.dataset.c + '" class="form-grid"><div class="fld"><label for="na-type">Type</label><select id="na-type" name="type">' + Object.keys(PD.actifTypes).map((k) => '<option value="' + k + '">' + esc(PD.actifTypes[k].label) + "</option>").join("") + '</select></div><div class="fld"><label for="na-lib">Libellé</label><input type="text" id="na-lib" name="libelle" required maxlength="80" placeholder="Ex. Contrat Horizon Vie"></div><div class="fld"><label for="na-etab">Établissement</label><input type="text" id="na-etab" name="etab" maxlength="60"></div><div class="fld"><label for="na-mt">Montant (€, négatif pour une dette)</label><input type="number" id="na-mt" name="montant" step="100" required></div><label class="check fld-check span2"><input type="checkbox" name="gere"> Suivi par le cabinet (compte dans l\'encours conseillé)</label></form>',
        btn("Annuler", { a: "dlg-close" }) + '<button type="submit" form="f-actif" class="btn pri">Ajouter</button>');
    },

    /* ---------- Journal et démo ---------- */
    "copy-journal": () => {
      const rows = S.journal.filter((x) => P.inScope(x.cid)).map((x) => [x.t, x.action, x.cid ? fullName(P.byId(x.cid)) : "Cabinet", x.who, x.detail].join("\t"));
      const txt = ["Date\tAction\tClient\tAuteur\tDétail"].concat(rows).join("\n");
      const manual = () => U.openDlg("Copier le journal", '<p class="muted small">La copie automatique est bloquée ici : sélectionnez le texte puis copiez-le.</p><label class="sr" for="jt">Journal</label><textarea id="jt" readonly rows="12">' + esc(txt) + "</textarea>");
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => U.toast(plural(rows.length, "ligne copiée", "lignes copiées")), manual); else manual();
    },
    reset: () => { U.closeMenu(); U.openDlg("Réinitialiser la démo ?", "<p>Clients, opérations, campagnes, réglages et journal reviennent à leur état de départ. Les modifications faites pendant la démo sont effacées.</p>", btn("Annuler", { a: "dlg-close" }) + btn("Réinitialiser", { a: "reset-ok" }, "pri")); },
    "reset-ok": () => {
      P.wipe();
      Object.assign(P.CR, { cid: null, phase: "idle", step: 0, err: "", acc: {}, accA: {} });
      Object.assign(P.IM, { blob: null, name: "", url: "", res: null, phase: "idle", err: "", spec: null, target: null, applied: false });
      P.setWizard(null); if (P.st.sel) P.st.sel.clear();
      U.closeDlg(); U.closePanel(); P.save();
      if (location.hash !== "#aujourdhui") location.hash = "#aujourdhui"; else P.render();
      U.toast("Démo réinitialisée");
    }
  });

  /* ================= Formulaires ================= */
  P.F = {
    dismiss: (f, d) => { const s = P.signals.find(f.dataset.id); if (!s) return; keepSig(s.id); P.signals.dismiss(s.id, d.motif || "Autre", s.title); U.closeDlg(); if (U.panel.type === "sig") U.closePanel(); commit("Signal écarté, motif tracé dans le journal", "sig-undo"); },
    op: (f, d) => {
      if (!d.cid) { f.querySelector("#op-c").focus(); return; }
      const sig = f.dataset.sig || null;
      const o = P.createOp({ cid: d.cid, type: d.type, libelle: d.libelle, montant: d.montant, echeance: d.echeance, note: d.note, support: d.support, depuisLiq: !!d.liq, origine: sig });
      U.closeDlg(); if (U.panel.type === "sig") U.closePanel();
      commit("Opération ouverte pour " + fullName(P.byId(o.cid)));
    },
    note: (f, d) => {
      const txt = String(d.texte || "").trim(); if (!txt) { f.querySelector("textarea").focus(); return; }
      P.addNote(f.dataset.c, d.type, txt); U.closeDlg();
      const inline = f.closest && !f.closest("dialog");
      commit(d.type + " enregistré" + (d.type === "Note" ? "e" : ""));
      if (inline) { const t = document.getElementById("nt-txt"); if (t) t.value = ""; }
    },
    rdv: (f, d) => { if (!d.date) return; P.planRdv(f.dataset.c, d.date, String(d.objet || "")); U.closeDlg(); commit("Rendez-vous planifié le " + fdate(d.date)); },
    actif: (f, d) => {
      const lib = String(d.libelle || "").trim(); const mt = Number(d.montant);
      if (!lib || !mt) { f.querySelector(lib ? "#na-mt" : "#na-lib").focus(); return; }
      const c = P.byId(f.dataset.c);
      c.actifs.push({ id: P.uid("u"), type: d.type, libelle: lib.slice(0, 80), etab: String(d.etab || "").trim().slice(0, 60), montant: mt, gere: !!d.gere, maj: TODAY });
      P.log("Patrimoine modifié", c.id, "Ajout : " + lib + ", " + eur(mt)); U.closeDlg(); commit("Ligne ajoutée");
    },
    "img-apply": (f, d) => { if (P.applyImg(d.cid)) commit("Ajouté au dossier de " + fullName(P.byId(d.cid))); }
  };
})();
