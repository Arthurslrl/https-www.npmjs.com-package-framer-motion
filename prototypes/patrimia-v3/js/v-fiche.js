/* Patrimia v3 - Fiche foyer : la relation patrimoniale complète, reliée aux signaux et aux opérations. */
(function () {
  "use strict";
  // Coupe un extrait au dernier mot entier et signale la coupure
  const clip = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n) > n * 0.6 ? s.lastIndexOf(" ", n) : n).replace(/[\s,;:.]+$/, "") + "…");
  const P = window.P;
  const PD = window.PD;
  const { S, esc, eur, eurK, pct, pct1, plural, fdate, fday, fshort, rel, fullName, consName, TODAY } = P;
  const { ic, btn, status, glyph, barList, stepper, consTag } = P.UI;

  const TABS = [["", "Vue d'ensemble"], ["patrimoine", "Patrimoine"], ["documents", "Documents"], ["relation", "Relation"]];

  function header(c, tab) {
    const cs = P.clientState(c);
    const net = P.actifNet(c), enc = P.encours(c), liq = P.liquidites(c);
    const since = P.parse(c.depuis).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    const needs = cs.n.bad || cs.n.warn;
    const figs = [
      ["Patrimoine net", eurK(net), "Brut " + eurK(P.brut(c)) + (P.passif(c) ? ", passif " + eurK(P.passif(c)) : "")],
      ["Encours conseillé", eurK(enc), net > 0 ? pct(enc / Math.max(1, P.brut(c))) + " du patrimoine brut" : ""],
      ["Liquidités", eurK(liq), c.revenus ? Math.round(liq / (c.revenus / 12)) + " mois de revenus" : ""],
      ["Revenus annuels", eurK(c.revenus), "Profil " + c.profil.toLowerCase()],
      ["Conformité", cs.txt, cs.st === "ok" ? "8 documents suivis" : plural(cs.n.ok, "document à jour", "documents à jour")]
    ];
    return '<nav class="crumb" aria-label="Fil d\'Ariane"><a href="#clients">Clients</a>' + ic("caret-right") + '<span aria-current="page">' + esc(fullName(c)) + "</span></nav>" +
      '<header class="fhead"><div class="fhead-t"><h1>' + esc(fullName(c)) + '</h1><p class="sub">' + esc(P.situationLine(c)) + ". " + esc(c.profession) + ", " + esc(c.ville) + ". Client depuis " + esc(since) + ", suivi par " + esc(consName(c.conseiller)) + ".</p></div>" +
      '<div class="acts">' + (needs ? btn("Envoyer au client", { a: "maj-client", c: c.id }, "", "paper-plane-tilt") : "") + btn("Préparer une opération", { a: "op-new", c: c.id }, "pri", "plus") +
      '<button type="button" class="btn ico" data-a="fiche-menu" data-c="' + c.id + '" aria-haspopup="menu" aria-expanded="false" aria-label="Autres actions pour ce foyer">' + ic("dots-three") + "</button></div></header>" +
      '<dl class="figs">' + figs.map((f, i) => '<div class="fig' + (i === 4 ? " st-" + cs.st : "") + '"><dt>' + esc(f[0]) + "</dt><dd class=\"" + (i === 4 ? "fig-st" : "mono") + '">' + (i === 4 ? glyph(cs.st) : "") + esc(f[1]) + '</dd><dd class="sub">' + esc(f[2]) + "</dd></div>").join("") + "</dl>" +
      '<nav class="tabs" aria-label="Sections de la fiche">' + TABS.map((t) => '<a href="#client-' + c.id + (t[0] ? "-" + t[0] : "") + '"' + (tab === t[0] ? ' aria-current="page"' : "") + ">" + t[1] + (t[0] === "documents" && (cs.n.bad + cs.n.warn) ? '<span class="cnt mono">' + (cs.n.bad + cs.n.warn) + "</span>" : "") + "</a>").join("") + "</nav>";
  }

  /* ---------- Lecture IA du dossier, directement sur la fiche ---------- */
  const conf = { haute: "Fiable", moyenne: "À confirmer", faible: "Incertain" };
  function lecture(c) {
    if (!c.mails.length && !c.fichiers.length && !S.results[c.id]) return "";
    const CR = P.CR;
    const res = S.results[c.id];
    const running = CR.cid === c.id && CR.phase === "run";
    let body = "";
    if (running) {
      body = '<ol class="steps" aria-live="polite">' + P.COLLECTE_STEPS.map((s, i) => '<li class="' + (i < CR.step ? "done" : i === CR.step ? "cur" : "") + '">' + (i < CR.step ? ic("check") : i === CR.step ? '<span class="spin" aria-hidden="true"></span>' : ic("circle")) + "<span>" + esc(s) + "</span></li>").join("") + "</ol>";
    } else if (S.collected[c.id]) {
      body = '<p class="done-line">' + ic("check") + "<span>Propositions validées et reportées dans le dossier. " + (res && res.sim ? "Résultat simulé." : "") + "</span></p>";
    } else if (res) {
      const ch = res.champs || [], ac = res.actifs || [];
      const nSel = ch.filter((x, i) => !(CR.cid === c.id && CR.acc[i] === false)).length + ac.filter((x, i) => !(CR.cid === c.id && CR.accA[i] === false)).length;
      body = (res.sim ? '<p class="note">' + ic("info") + "Résultat simulé : l'IA n'est pas disponible dans cette vue.</p>" : "") +
        (CR.err && CR.cid === c.id ? '<p class="note warn">' + ic("warning") + esc(CR.err) + "</p>" : "") +
        (res.alertes || []).map((a) => '<p class="alert">' + ic("warning") + "<span>" + esc(a) + "</span></p>").join("") +
        (ch.length || ac.length ? '<ul class="props">' + ch.map((x, i) => '<li><input type="checkbox" id="acc-' + i + '" data-a="acc" data-i="' + i + '" ' + (CR.cid === c.id && CR.acc[i] === false ? "" : "checked") + '><label for="acc-' + i + '" class="pr-l">' + esc(x.libelle) + '<small>' + esc(conf[x.confiance] || "À confirmer") + '</small></label><span class="pr-v">' + esc(x.valeur) + (x.ancienne ? "<s>" + esc(x.ancienne) + "</s>" : "") + '</span><span class="pr-s">' + ic(x.source && x.source.type === "fichier" ? "file-pdf" : "envelope-simple") + esc((x.source && x.source.ref) || "") + "</span></li>").join("") +
          ac.map((x, i) => '<li><input type="checkbox" id="accA-' + i + '" data-a="accA" data-i="' + i + '" ' + (CR.cid === c.id && CR.accA[i] === false ? "" : "checked") + '><label for="accA-' + i + '" class="pr-l">' + esc(x.libelle) + "<small>" + esc(P.AT(x.type).label) + '</small></label><span class="pr-v mono">' + eur(x.montant) + '</span><span class="pr-s">' + ic("envelope-simple") + esc(x.source || "") + "</span></li>").join("") + "</ul>" : "") +
        ((res.manquants || []).length ? '<p class="note">' + ic("question") + "Encore introuvable : " + esc(res.manquants.join(" ")) + "</p>" : "") +
        '<div class="row">' + btn("Reporter dans le dossier (" + nSel + ")", { a: "cr-apply", c: c.id }, "pri", "check").replace("<button", nSel ? "<button" : "<button disabled") + btn("Relire", { a: "collecte", c: c.id }, "ghost") + "</div>";
    } else {
      const rp = PD.reperes[c.id];
      body = '<p class="muted">' + esc(plural(c.mails.length, "mail relié", "mails reliés") + " et " + plural(c.fichiers.length, "fichier") + " dans le dossier.") + (rp ? " Repéré : " + esc(rp) : "") + "</p>" +
        '<div class="row">' + btn("Lire avec l'IA", { a: "collecte", c: c.id }, "", "files") + '<span class="muted small">L\'IA propose, vous validez. Rien n\'est modifié sans vous.</span></div>';
    }
    return '<section class="sec" id="lecture"><div class="sec-h"><h2>Lecture IA du dossier</h2>' + P.aiBadge() + "</div>" + body + "</section>";
  }

  function opsBlock(c, compact) {
    const ops = P.opsOf(c.id).slice().sort((a, b) => a.etape - b.etape || (a.echeance < b.echeance ? -1 : 1));
    return '<section class="sec"><div class="sec-h"><h2>Opérations</h2>' + btn("Nouvelle", { a: "op-new", c: c.id }, "sm ghost", "plus") + "</div>" +
      (ops.length ? '<ul class="oplist">' + ops.map((o) => '<li><button type="button" class="op-m" data-a="op" data-id="' + o.id + '"><b>' + esc(o.libelle) + "</b><small>" + esc(P.ETAPES[o.etape]) + (o.etape < 3 ? ", échéance " + fday(o.echeance) : ", " + fdate(o.hist[o.hist.length - 1].d)) + "</small></button>" + stepper(o.etape) + '<span class="mono r">' + (o.montant ? eurK(o.montant) : "") + "</span></li>").join("") + "</ul>"
        : '<p class="muted small">Aucune opération pour ce foyer.</p>') + "</section>";
  }

  function compactDocs(c) {
    const ds = P.docsOf(c);
    return '<section class="sec"><div class="sec-h"><h2>Conformité</h2><a class="lnk small" href="#client-' + c.id + '-documents">Documents</a></div><ul class="mini-docs">' +
      ds.map((d) => '<li><button type="button" data-a="doc" data-c="' + c.id + '" data-d="' + d.key + '">' + glyph(d.st) + '<span class="md-l">' + esc(d.court) + '</span><span class="md-v">' + esc(d.st === "ok" || d.st === "warn" ? fshort(d.exp) : d.txt) + "</span></button></li>").join("") + "</ul></section>";
  }

  function overview(c) {
    const sigs = P.signals.ofClient(c.id);
    const fy = P.foyer(c);
    const obj = PD.plus.objectifs[c.id] || [];
    const info = (c.infos || []).filter((i) => /objectif/i.test(i.libelle));
    const rdv = S.rdv[c.id] && S.rdv[c.id].date >= TODAY ? S.rdv[c.id] : null;
    return '<div class="cols">' +
      '<div class="main">' +
      '<section class="sec"><div class="sec-h"><h2>À traiter</h2><span class="muted small">' + plural(sigs.length, "point", "points") + "</span></div>" +
      (sigs.length ? '<ul class="sigs">' + sigs.map(P.sigRow).join("") + "</ul>" : '<p class="muted">Rien en attente pour ce foyer.</p>') + "</section>" +
      lecture(c) + opsBlock(c) +
      "</div>" +
      '<aside class="side">' +
      '<section class="sec"><div class="sec-h"><h2>Foyer</h2></div><ul class="people"><li><span>' + esc(fullName(c)) + '</span><small>' + esc(c.civ === "M." ? "Titulaire" : "Titulaire") + '</small><span class="mono">' + P.age(c) + " ans</span></li>" +
      fy.map((m) => "<li><span>" + esc(m.prenom + " " + m.nom) + "</span><small>" + esc(m.role) + '</small><span class="mono">' + m.age + " ans</span></li>").join("") + "</ul></section>" +
      '<section class="sec"><div class="sec-h"><h2>Objectifs</h2></div><ul class="plain">' + info.map((i) => "<li>" + esc(i.valeur) + ' <span class="tag">IA</span></li>').join("") + obj.map((o) => "<li>" + esc(o) + "</li>").join("") + "</ul></section>" +
      '<section class="sec"><div class="sec-h"><h2>Rendez-vous</h2>' + btn(rdv ? "Déplacer" : "Planifier", { a: "rdv-plan", c: c.id }, "sm ghost") + "</div>" +
      (rdv ? '<p class="rdv"><span class="mono">' + esc(fdate(rdv.date)) + "</span><span>" + esc(rdv.objet) + "</span></p>" + btn("Préparer le rendez-vous", { a: "brief", c: c.id }, "sm") : '<p class="muted small">Aucun rendez-vous planifié.</p>') +
      '<p class="muted small last">Dernier contact : ' + esc(fdate(P.dernierContact(c))) + ", " + esc(rel(P.dernierContact(c))) + "</p></section>" +
      compactDocs(c) +
      "</aside></div>";
  }

  function patrimoine(c) {
    const actifs = c.actifs.filter((a) => a.montant > 0).sort((a, b) => b.montant - a.montant);
    const dettes = c.actifs.filter((a) => a.montant < 0);
    const b = P.brut(c);
    const fam = P.familles(c);
    const pe = P.parEtab(c);
    const row = (a) => '<tr><td data-l="Support"><b class="w5">' + esc(a.libelle) + "</b>" + (a.ia ? ' <span class="tag" title="Ajouté ou mis à jour par la lecture IA">IA</span>' : "") + (a.op ? ' <span class="tag">Opération</span>' : "") + (P.AT(a.type).label !== a.libelle ? '<small class="muted">' + esc(P.AT(a.type).label) + "</small>" : "") + "</td>" +
      '<td data-l="Établissement">' + esc(a.etab || "Sans objet") + "</td>" +
      '<td class="r mono" data-l="Montant">' + eur(a.montant) + "</td>" +
      '<td class="r mono" data-l="Part">' + (a.montant > 0 ? pct1(a.montant / b) : "") + "</td>" +
      '<td data-l="Suivi">' + (a.gere ? '<span class="st st-ok">' + glyph("ok") + "<span>Cabinet</span></span>" : '<span class="muted">Hors cabinet</span>') + "</td>" +
      '<td class="r" data-l="Mis à jour"><span class="mono small">' + esc(fshort(a.maj)) + "</span></td></tr>";
    return '<div class="cols wide-main"><div class="main"><section class="sec"><div class="sec-h"><h2>Actifs et passif</h2>' + btn("Ajouter une ligne", { a: "add-actif", c: c.id }, "sm", "plus") + "</div>" +
      '<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th scope="col">Support</th><th scope="col">Établissement</th><th scope="col" class="r">Montant</th><th scope="col" class="r">Part du brut</th><th scope="col">Suivi</th><th scope="col" class="r">Mis à jour</th></tr></thead><tbody>' +
      actifs.map(row).join("") + (dettes.length ? '<tr class="sep-row"><td colspan="6">Passif</td></tr>' + dettes.map(row).join("") : "") +
      '</tbody><tfoot><tr><th scope="row">Patrimoine net</th><td></td><td class="r mono">' + eur(P.actifNet(c)) + '</td><td></td><td></td><td></td></tr></tfoot></table></div></section></div>' +
      '<aside class="side"><section class="sec"><div class="sec-h"><h2>Répartition</h2><span class="muted small">du brut</span></div>' + barList(fam.map((f) => ({ label: f.k, value: f.m, share: f.m / b }))) + "</section>" +
      (pe.list.length ? '<section class="sec"><div class="sec-h"><h2>Par établissement</h2><span class="muted small">avoirs financiers</span></div>' + barList(pe.list.slice(0, 6).map((e) => ({ label: e.k, value: e.m, share: e.p, hot: e.p > S.settings.seuils.concPart && e.m > S.settings.seuils.concMin }))) + "</section>" : "") +
      "</aside></div>";
  }

  function documents(c) {
    const cs = P.clientState(c);
    const ds = cs.ds;
    const todo = ds.filter((d) => d.st === "bad" || d.st === "warn").length;
    const pj = [];
    c.mails.forEach((m) => m.pj.forEach((n) => pj.push({ nom: n, date: m.date, src: "Pièce jointe : " + m.objet, a: { a: "mail", c: c.id, m: m.id } })));
    c.fichiers.forEach((f) => pj.push({ nom: f.nom, date: f.date, src: "Dossier du client", a: { a: "file", c: c.id, f: f.nom } }));
    const action = (d) => {
      if (d.signe) return btn("Classer", { a: "classer-doc", c: c.id, d: d.key }, "sm pri");
      if (d.st === "wait") return '<span class="muted small">Envoyé</span>';
      if (d.st === "none") return "";
      if (d.st === "ok") return btn("Aperçu", { a: P.GEN.includes(d.key) ? "generer" : "doc", c: c.id, d: d.key }, "sm ghost");
      return P.GEN.includes(d.key) ? btn("Générer", { a: "generer", c: c.id, d: d.key }, "sm") : btn("Demander", { a: "send-one", c: c.id, d: d.key }, "sm");
    };
    return '<section class="sec"><div class="sec-h"><h2>Documents réglementaires</h2><div class="row">' + (cs.signe ? btn("Classer les signés (" + cs.signe + ")", { a: "classer-client", c: c.id }, "sm pri", "tray-arrow-down") : "") + (todo ? btn("Tout envoyer au client (" + todo + ")", { a: "maj-client", c: c.id }, "sm", "paper-plane-tilt") : "") + "</div></div>" +
      '<div class="tbl-wrap"><table class="tbl stack"><thead><tr><th scope="col">Document</th><th scope="col">Statut</th><th scope="col" class="r">Signé ou reçu le</th><th scope="col" class="r">Valable jusqu\'au</th><th scope="col" class="r"><span class="sr">Action</span></th></tr></thead><tbody>' +
      ds.map((d) => '<tr><td data-l="Document"><button type="button" class="lnk-row" data-a="doc" data-c="' + c.id + '" data-d="' + d.key + '">' + esc(d.label) + '</button></td><td data-l="Statut">' + status(d.st, d.txt) + '</td><td class="r mono" data-l="Signé ou reçu le">' + esc(fshort(d.date) || "") + '</td><td class="r mono" data-l="Valable jusqu\'au">' + esc(d.exp ? fshort(d.exp) : "") + '</td><td class="r" data-l="Action">' + action(d) + "</td></tr>").join("") + "</tbody></table></div></section>" +
      '<section class="sec"><div class="sec-h"><h2>Pièces et fichiers</h2><a class="lnk small" href="#documents-lecture" data-a="lecture-for" data-c="' + c.id + '">Lire un document avec l\'IA</a></div>' +
      (pj.length ? '<ul class="files">' + pj.map((f) => '<li><button type="button" ' + P.UI.attrs(f.a) + ">" + ic(/\.pdf$/i.test(f.nom) ? "file-pdf" : "file-text") + '<span class="f-n">' + esc(f.nom) + '</span><span class="f-s muted">' + esc(f.src) + '</span><span class="mono small">' + esc(fshort(f.date)) + "</span></button></li>").join("") + "</ul>" : '<p class="muted small">Aucune pièce reliée à ce client dans la démo.</p>') + "</section>";
  }

  /* ---------- Relation : un fil unique (échanges, mails, opérations, conformité) ---------- */
  const JIC = (a) => /Mail envoyé/.test(a) ? "paper-plane-tilt" : /Relance/.test(a) ? "envelope-simple" : /Signature/.test(a) ? "signature" : /classé/i.test(a) ? "tray-arrow-down" : /Opération|Patrimoine/.test(a) ? "kanban" : /Rendez-vous/.test(a) ? "calendar-check" : /IA|lu par/.test(a) ? "files" : /consulté/.test(a) ? "eye" : /Signal|vérifié/.test(a) ? "flag" : "dot-outline";
  function timeline(c) {
    const items = [];
    S.journal.filter((j) => j.cid === c.id && !/^(Appel noté|Rendez-vous noté|Note ajoutée)$/.test(j.action)).forEach((j) => items.push({ d: j.t, icon: JIC(j.action), t: j.action, x: j.detail, who: j.who }));
    c.mails.forEach((m) => items.push({ d: m.date + " 08:00", icon: "envelope-simple", t: "Mail reçu : " + m.objet, x: clip(m.corps.split("\n").filter(Boolean).slice(1, 2).join(" "), 170), who: fullName(c), a: { a: "mail", c: c.id, m: m.id } }));
    S.notes.filter((n) => n.cid === c.id).forEach((n) => items.push({ d: n.date + " 12:00", icon: n.type === "Appel" ? "phone" : n.type === "Rendez-vous" ? "calendar-check" : n.type === "Mail" ? "envelope-simple" : "chat-text", t: n.type, x: n.texte, who: n.who }));
    items.sort((a, b) => (a.d < b.d ? 1 : -1));
    let month = "";
    const rdv = S.rdv[c.id] && S.rdv[c.id].date >= TODAY ? S.rdv[c.id] : null;
    return (rdv ? '<div class="tl-next">' + ic("calendar-blank") + "<span><b>À venir</b> " + esc(fdate(rdv.date)) + ", " + esc(rdv.objet) + "</span>" + btn("Préparer", { a: "brief", c: c.id }, "sm ghost") + "</div>" : "") +
      '<ol class="tl">' + items.map((it) => {
        const m = P.parse(it.d.slice(0, 10)).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
        const head = m !== month ? '<li class="tl-m" aria-hidden="true">' + esc(m.charAt(0).toUpperCase() + m.slice(1)) + "</li>" : "";
        month = m;
        const inner = '<span class="tl-d mono">' + esc(fday(it.d)) + '</span><span class="tl-i">' + ic(it.icon) + '</span><span class="tl-c"><b>' + esc(it.t) + "</b>" + (it.x ? "<span>" + esc(it.x) + "</span>" : "") + '<small class="muted">' + esc(it.who) + "</small></span>";
        return head + "<li>" + (it.a ? '<button type="button" class="tl-b" ' + P.UI.attrs(it.a) + ">" + inner + "</button>" : '<div class="tl-b">' + inner + "</div>") + "</li>";
      }).join("") + "</ol>";
  }
  function relation(c) {
    return '<div class="cols"><div class="main"><section class="sec"><div class="sec-h"><h2>Historique de la relation</h2></div>' + timeline(c) + "</section></div>" +
      '<aside class="side"><section class="sec"><div class="sec-h"><h2>Noter un échange</h2></div><form class="stack-f" data-form="note" data-c="' + c.id + '">' +
      '<div class="fld"><label for="nt-type">Type</label><select id="nt-type" name="type"><option>Appel</option><option>Rendez-vous</option><option>Mail</option><option>Note</option></select></div>' +
      '<div class="fld"><label for="nt-txt">Compte rendu</label><textarea id="nt-txt" name="texte" rows="4" placeholder="Ce qui a été dit, décidé ou demandé…" required></textarea></div>' +
      '<button type="submit" class="btn pri">Enregistrer</button></form></section>' +
      '<section class="sec"><div class="sec-h"><h2>Coordonnées</h2></div><dl class="kv"><dt>Mail</dt><dd>' + esc(c.email) + "</dd><dt>Téléphone</dt><dd class=\"mono\">" + esc(c.tel) + "</dd><dt>Adresse</dt><dd>" + esc(c.adresse + ", " + c.cp + " " + c.ville) + "</dd></dl>" +
      '<a class="btn sm kv-after" href="#espace-' + c.id + '">' + ic("device-mobile") + "<span>Voir son espace client</span></a></section></aside></div>";
  }

  P.V.client = function (arg) {
    const parts = String(arg || "").split("-");
    const c = P.byId(parts[0]);
    if (!c || !P.inScope(c.id)) return P.V.notfound();
    const tab = TABS.some((t) => t[0] === parts[1]) ? parts[1] : "";
    S.seen = S.seen || {}; S.seen[c.id] = Date.now();
    const body = tab === "patrimoine" ? patrimoine(c) : tab === "documents" ? documents(c) : tab === "relation" ? relation(c) : overview(c);
    return '<div class="page fiche">' + header(c, tab) + body + "</div>";
  };

  Object.assign(P.A, {
    "fiche-menu": (b) => {
      const c = P.byId(b.dataset.c);
      const items = [{ label: "Noter un échange", a: "note", c: c.id, icon: "note-pencil" }, { label: "Planifier un rendez-vous", a: "rdv-plan", c: c.id, icon: "calendar-blank" }, { label: "Préparer le rendez-vous", a: "brief", c: c.id, icon: "list-bullets" }];
      if (c.mails.length || c.fichiers.length) items.push({ label: "Lire le dossier avec l'IA", a: "collecte", c: c.id, icon: "files" });
      items.push({ label: "Ajouter une ligne de patrimoine", a: "add-actif", c: c.id, icon: "plus" }, "-", { label: "Voir son espace client", a: "goto", h: "#espace-" + c.id, icon: "device-mobile" });
      P.UI.openMenu(b, items);
    },
    acc: (b) => { P.CR.acc[b.dataset.i] = b.checked; P.render(); },
    accA: (b) => { P.CR.accA[b.dataset.i] = b.checked; P.render(); },
    "lecture-for": (b) => { P.IM.target = b.dataset.c; location.hash = "#documents-lecture"; }
  });
})();
