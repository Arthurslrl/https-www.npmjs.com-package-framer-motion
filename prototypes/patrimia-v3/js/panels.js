/* Patrimia v3 - contenus du panneau contextuel : aperçu d'un foyer, d'un signal, d'un document,
   d'une opération, d'un mail, d'un fichier, et la fiche de préparation de rendez-vous. */
(function () {
  "use strict";
  const P = window.P;
  const PD = window.PD;
  const { S, esc, eur, eurK, pct, plural, fdate, fday, fshort, rel, fullName, consName, TODAY } = P;
  const { ic, btn, status, glyph, stepper, kindTag } = P.UI;

  /* Le foyer en une grille de données : trois montants, la conformité et l'état des pièces */
  const miniFigs = (c) => {
    const cs = P.clientState(c);
    const req = P.docsOf(c).filter((d) => d.req && d.st !== "none");
    const ok = req.filter((d) => d.st === "ok" || d.st === "warn").length;
    return '<dl class="pn-figs"><div><dt>Patrimoine net</dt><dd class="mono">' + eurK(P.actifNet(c)) + '</dd></div><div><dt>Encours</dt><dd class="mono">' + eurK(P.encours(c)) + '</dd></div><div><dt>Liquidités</dt><dd class="mono">' + eurK(P.liquidites(c)) + '</dd></div>' +
      '<div class="span2"><dt>Conformité</dt><dd>' + status(cs.st, cs.txt) + '</dd></div><div><dt>Pièces à jour</dt><dd class="mono">' + ok + "<small>sur " + req.length + "</small></dd></div></dl>";
  };
  const sigMini = (s) => '<li><button type="button" class="pn-sig" data-a="sig-open" data-id="' + esc(s.id) + '">' + ic(P.KINDS[s.kind].icon) + "<span><b>" + esc(s.title) + "</b><small>" + esc(s.detail) + "</small></span></button></li>";

  P.PANELS.client = function (cid) {
    const c = P.byId(cid); if (!c) return null;
    const sigs = P.signals.ofClient(c.id);
    const ops = P.opsOf(c.id).filter((o) => o.etape < 3);
    const rdv = S.rdv[c.id] && S.rdv[c.id].date >= TODAY ? S.rdv[c.id] : null;
    return {
      kicker: "Foyer", title: fullName(c),
      body: '<p class="pn-sub">' + esc(P.situationLine(c)) + ". " + esc(c.profession) + ", " + esc(c.ville) + ". Suivi par " + esc(consName(c.conseiller)) + ".</p>" + miniFigs(c) +
        '<h3 class="pn-h3">À traiter <span class="mono muted">' + sigs.length + "</span></h3>" + (sigs.length ? '<ul class="pn-list">' + sigs.map(sigMini).join("") + "</ul>" : '<p class="muted small">Rien en attente.</p>') +
        (ops.length ? '<h3 class="pn-h3">Opérations en cours</h3><ul class="pn-list">' + ops.map((o) => '<li><button type="button" class="pn-sig" data-a="op" data-id="' + o.id + '">' + ic("kanban") + "<span><b>" + esc(o.libelle) + "</b><small>" + esc(P.ETAPES[o.etape]) + (o.montant ? ", " + eur(o.montant) : "") + "</small></span></button></li>").join("") + "</ul>" : "") +
        '<h3 class="pn-h3">Documents</h3><ul class="mini-docs">' + P.docsOf(c).map((d) => '<li><button type="button" data-a="doc" data-c="' + c.id + '" data-d="' + d.key + '">' + glyph(d.st) + '<span class="md-l">' + esc(d.court) + '</span><span class="md-v">' + esc(d.st === "ok" || d.st === "warn" ? fshort(d.exp) : d.txt) + "</span></button></li>").join("") + "</ul>" +
        '<p class="muted small pn-last">' + (rdv ? "Prochain rendez-vous : " + esc(fdate(rdv.date)) + ", " + esc(rdv.objet) + "." : "Dernier contact : " + esc(fdate(P.dernierContact(c))) + ", " + esc(rel(P.dernierContact(c))) + ".") + "</p>",
      foot: '<a class="btn pri" href="#client-' + c.id + '">Ouvrir la fiche' + ic("arrow-right") + "</a>" + btn("Préparer une opération", { a: "op-new", c: c.id }, "", "plus")
    };
  };

  P.PANELS.sig = function (id) {
    const s = P.signals.find(id);
    if (!s) return null;
    const c = s.cid ? P.byId(s.cid) : null;
    return {
      kicker: P.KINDS[s.kind].label + (s.due ? ", " + rel(s.due) : ""), title: s.title,
      body: (c ? '<p class="pn-who"><a href="#client-' + c.id + '">' + esc(fullName(c)) + "</a><span class=\"muted\">" + esc(consName(c.conseiller)) + "</span></p>" : '<p class="pn-who"><span>Cabinet</span></p>') +
        '<p class="pn-detail">' + esc(s.detail) + "</p>" + (s.due ? '<p class="muted small">Échéance : ' + esc(fdate(s.due)) + "</p>" : "") +
        '<h3 class="pn-h3">Pourquoi ce signal</h3><ul class="pn-why">' + s.why.map((w) => "<li>" + esc(w) + "</li>").join("") + "</ul>" +
        (c ? '<h3 class="pn-h3">Le foyer</h3>' + miniFigs(c) : "") +
        '<div class="pn-later"><span class="muted small">Plus tard :</span>' + btn("Reporter d'une semaine", { a: "sig-snooze", id: s.id, j: 7 }, "sm ghost") + btn("Écarter", { a: "sig-dismiss", id: s.id }, "sm ghost") + "</div>",
      foot: btn(s.act.label, s.act, "pri") + (c ? '<a class="btn" href="#client-' + c.id + '">Ouvrir la fiche</a>' : "")
    };
  };

  P.PANELS.doc = function (ref) {
    const [cid, key] = ref.split(":");
    const c = P.byId(cid); if (!c) return null;
    const d = P.docStatus(c, key);
    const r = P.rule(key);
    const gen = P.GEN.includes(key);
    let foot = "";
    if (d.signe) foot = btn("Classer", { a: "classer-doc", c: c.id, d: key }, "pri", "tray-arrow-down");
    else if (d.st === "wait") foot = '<span class="muted small">Envoyé au client, en attente de signature.</span>';
    else if (gen) foot = btn(d.st === "ok" ? "Aperçu pré-rempli" : "Générer et envoyer", { a: "generer", c: c.id, d: key }, d.st === "ok" ? "" : "pri", "file-text");
    else foot = btn("Demander au client", { a: "send-one", c: c.id, d: key }, d.st === "ok" ? "" : "pri", "paper-plane-tilt") + btn("Marquer reçu", { a: "recu", c: c.id, d: key });
    return {
      kicker: fullName(c), title: d.label,
      body: '<p>' + status(d.st, d.txt) + '</p><dl class="kv"><dt>Signé ou reçu le</dt><dd>' + esc(d.date ? fdate(d.date) : "Jamais") + "</dd><dt>Valable jusqu'au</dt><dd>" + esc(d.exp ? fdate(d.exp) + " (" + rel(d.exp) + ")" : "Sans objet") + "</dd><dt>Règle</dt><dd>" + esc(key === "cni" ? "Date d'expiration de la pièce" : r.mois + " mois") + (r.requis === "seuil" ? ", obligatoire au-delà de " + esc(eurK(r.seuil)) + " d'encours" : "") + "</dd><dt>Conseiller</dt><dd>" + esc(consName(c.conseiller)) + "</dd></dl>" +
        '<p class="muted small">' + esc(r.aide) + "</p>" + '<p><a class="lnk small" href="#client-' + c.id + '-documents">Tous les documents de ' + esc(fullName(c)) + "</a></p>",
      foot
    };
  };

  P.PANELS.op = function (id) {
    const o = S.ops.find((x) => x.id === id); if (!o) return null;
    const c = P.byId(o.cid);
    const orig = o.origine ? o.origine.split("-")[0] : null;
    const origLbl = { liq: "Liquidités au-delà de l'épargne de précaution", conc: "Concentration sur un établissement", trans: "Transmission à préparer", a70: "70 ans : versements en assurance-vie", doc: "Dossier à régulariser", bilan: "Bilan annuel" }[orig];
    return {
      kicker: P.OP_TYPES[o.type] || "Opération", title: o.libelle,
      body: '<p class="pn-who"><a href="#client-' + c.id + '">' + esc(fullName(c)) + "</a><span class=\"muted\">" + esc(consName(c.conseiller)) + "</span></p>" +
        '<div class="pn-step">' + stepper(o.etape) + "<b>" + esc(P.ETAPES[o.etape]) + "</b></div>" +
        '<dl class="kv"><dt>Montant</dt><dd class="mono">' + (o.montant ? eur(o.montant) : "Sans montant") + "</dd><dt>Échéance</dt><dd>" + esc(fdate(o.echeance)) + "</dd>" +
        (o.support ? "<dt>Support</dt><dd>" + esc(P.SUPPORTS[o.support]) + (o.depuisLiq ? ", financé par les liquidités" : "") + "</dd>" : "") +
        "<dt>Origine</dt><dd>" + esc(origLbl ? "Signal : " + origLbl : "Saisie manuelle") + "</dd></dl>" +
        (o.note ? '<p class="pn-note">' + esc(o.note) + "</p>" : "") +
        '<h3 class="pn-h3">Historique</h3><ol class="pn-hist">' + o.hist.map((h) => '<li><span class="mono">' + esc(fshort(h.d)) + "</span><span>" + esc(P.ETAPES[h.e]) + "</span></li>").join("") + "</ol>" +
        (o.support && o.etape < 3 ? '<p class="note">' + ic("info") + "À l'exécution, la ligne « " + esc(P.SUPPORTS[o.support]) + " » est ajoutée au patrimoine du foyer" + (o.depuisLiq ? " et les liquidités sont débitées." : ".") + "</p>" : ""),
      foot: (o.etape > 0 ? btn("Étape précédente", { a: "op-prev", id: o.id }, "ghost") : "") + (o.etape < 3 ? btn(o.etape === 2 ? "Marquer exécutée" : "Étape suivante", { a: "op-next", id: o.id }, "pri") : "") + btn("Abandonner", { a: "op-del", id: o.id }, "ghost danger")
    };
  };

  P.PANELS.mail = function (ref) {
    const [cid, mid] = ref.split(":");
    const c = P.byId(cid); const m = c && c.mails.find((x) => x.id === mid); if (!m) return null;
    return {
      kicker: "Mail reçu, " + fdate(m.date), title: m.objet,
      body: '<p class="pn-who"><span>De ' + esc(m.de) + '</span><a href="#client-' + c.id + '">' + esc(fullName(c)) + "</a></p>" + (m.pj.length ? '<p class="pn-pj">' + ic("paperclip") + esc(m.pj.join(", ")) + "</p>" : "") + '<div class="mail-body">' + esc(m.corps) + "</div>",
      foot: (PD.reperes[c.id] && !S.collected[c.id] ? btn("Lire le dossier avec l'IA", { a: "collecte", c: c.id }, "pri", "files") : "") + '<a class="btn" href="#client-' + c.id + '-relation">Relation avec le client</a>'
    };
  };

  P.PANELS.file = function (ref) {
    const i = ref.indexOf(":"); const cid = ref.slice(0, i), nom = ref.slice(i + 1);
    const c = P.byId(cid); const f = c && c.fichiers.find((x) => x.nom === nom);
    if (!c) return null;
    const pj = !f ? c.mails.find((m) => m.pj.includes(nom)) : null;
    return {
      kicker: f ? "Fichier du dossier, " + fdate(f.date) : "Pièce jointe", title: nom,
      body: '<p class="pn-who"><a href="#client-' + c.id + '">' + esc(fullName(c)) + "</a></p>" + (f ? '<div class="mail-body">' + esc(f.texte) + "</div>" : pj ? '<p class="muted">Jointe au mail « ' + esc(pj.objet) + " » du " + esc(fdate(pj.date)) + ". Le contenu de la pièce n'est pas reproduit dans la démo.</p>" : "") +
        '<p class="note">' + ic("info") + "Contenu fictif, résumé en texte pour la démonstration.</p>",
      foot: '<a class="btn" href="#client-' + c.id + '-documents">Documents du client</a>'
    };
  };

  /* Fiche de préparation de rendez-vous : tout ce qu'il faut avoir en tête, en une page */
  function briefText(c) {
    const rdv = S.rdv[c.id];
    const sigs = P.signals.ofClient(c.id);
    const docs = P.docsOf(c).filter((d) => d.st === "bad" || d.st === "warn");
    const ops = P.opsOf(c.id).filter((o) => o.etape < 3);
    const last = S.notes.filter((n) => n.cid === c.id).sort((a, b) => a.date < b.date ? 1 : -1)[0];
    const L = ["Préparation du rendez-vous : " + fullName(c), rdv ? fdate(rdv.date) + ", " + rdv.objet : "", "",
      "Patrimoine net " + eur(P.actifNet(c)) + ", encours conseillé " + eur(P.encours(c)) + ", liquidités " + eur(P.liquidites(c)) + ".",
      "Foyer : " + P.situationLine(c) + ". Objectifs : " + (PD.plus.objectifs[c.id] || []).join(", ") + ".", ""];
    if (sigs.length) { L.push("Sujets à aborder :"); sigs.forEach((s) => L.push("- " + s.title + " : " + s.detail)); L.push(""); }
    if (docs.length) { L.push("Documents à faire signer :"); docs.forEach((d) => L.push("- " + d.label + " (" + d.txt.toLowerCase() + ")")); L.push(""); }
    if (ops.length) { L.push("Opérations en cours :"); ops.forEach((o) => L.push("- " + o.libelle + ", " + P.ETAPES[o.etape].toLowerCase() + (o.montant ? ", " + eur(o.montant) : ""))); L.push(""); }
    if (last) L.push("Dernier échange (" + fdate(last.date) + ") : " + last.texte);
    return L.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  P.briefText = briefText;
  P.PANELS.brief = function (cid) {
    const c = P.byId(cid); if (!c) return null;
    const rdv = S.rdv[c.id] && S.rdv[c.id].date >= TODAY ? S.rdv[c.id] : null;
    const sigs = P.signals.ofClient(c.id);
    const docs = P.docsOf(c).filter((d) => d.st === "bad" || d.st === "warn");
    const ops = P.opsOf(c.id).filter((o) => o.etape < 3);
    const last = S.notes.filter((n) => n.cid === c.id).sort((a, b) => a.date < b.date ? 1 : -1)[0];
    const fam = P.familles(c); const b = P.brut(c);
    return {
      kicker: "Préparation du rendez-vous", title: fullName(c),
      body: (rdv ? '<p class="pn-rdv"><span class="mono">' + esc(fdate(rdv.date)) + "</span><span>" + esc(rdv.objet) + "</span></p>" : '<p class="muted small">Aucun rendez-vous planifié. ' + '<button type="button" class="lnk" data-a="rdv-plan" data-c="' + c.id + '">Planifier</button></p>') +
        miniFigs(c) +
        '<h3 class="pn-h3">Répartition</h3><p class="small">' + fam.map((f) => esc(f.k) + ' <span class="mono">' + pct(f.m / b) + "</span>").join(", ") + "</p>" +
        '<h3 class="pn-h3">Objectifs</h3><ul class="plain small">' + (PD.plus.objectifs[c.id] || []).map((o) => "<li>" + esc(o) + "</li>").join("") + "</ul>" +
        '<h3 class="pn-h3">Sujets à aborder <span class="mono muted">' + sigs.length + "</span></h3>" + (sigs.length ? '<ul class="pn-list">' + sigs.map(sigMini).join("") + "</ul>" : '<p class="muted small">Aucun point ouvert.</p>') +
        '<h3 class="pn-h3">À faire signer pendant le rendez-vous</h3>' + (docs.length ? '<ul class="plain small">' + docs.map((d) => "<li>" + status(d.st, d.label) + "</li>").join("") + "</ul>" : '<p class="muted small">Dossier à jour.</p>') +
        (ops.length ? '<h3 class="pn-h3">Opérations en cours</h3><ul class="plain small">' + ops.map((o) => "<li>" + esc(o.libelle) + ", " + esc(P.ETAPES[o.etape].toLowerCase()) + (o.montant ? ' <span class="mono">' + eur(o.montant) + "</span>" : "") + "</li>").join("") + "</ul>" : "") +
        (last ? '<h3 class="pn-h3">Dernier échange</h3><p class="small"><span class="mono muted">' + esc(fshort(last.date)) + "</span> " + esc(last.texte) + "</p>" : ""),
      foot: btn("Copier la fiche", { a: "brief-copy", c: c.id }, "", "copy") + btn("Noter le compte rendu", { a: "note", c: c.id, type: "Rendez-vous" }, "pri", "note-pencil")
    };
  };
})();
