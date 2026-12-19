/* Patrimia v3 - Réglages, aperçu de l'espace client, page introuvable. */
(function () {
  "use strict";
  const P = window.P;
  const PD = window.PD;
  const { S, esc, eur, eurK, plural, fullName } = P;
  const { ic, btn, status } = P.UI;

  P.V.notfound = () => '<div class="page"><div class="empty big">' + ic("question") + '<h1>Cette page n\'existe pas</h1><p>Le lien est peut-être ancien, ou le client n\'est pas dans votre périmètre.</p><a class="btn" href="#aujourdhui">Revenir à Aujourd\'hui</a></div></div>';

  /* ---------- Réglages ---------- */
  const num = (id, k, v, o) => '<input type="number" id="' + id + '" data-set="' + k + '"' + (o && o.d ? ' data-d="' + o.d + '"' : "") + (o && o.i !== undefined ? ' data-i="' + o.i + '"' : "") + ' value="' + v + '" min="' + ((o && o.min) || 0) + '" max="' + ((o && o.max) || 999999999) + '" step="' + ((o && o.step) || 1) + '" inputmode="numeric" class="w-num' + (o && o.wide ? " wide" : "") + '">';
  P.V.reglages = function () {
    const s = S.settings, sg = s.seuils;
    const conn = [
      ["wealthcome", "Logiciel de gestion de patrimoine", "Fiches clients et patrimoine (ex. Wealthcome, Harvest)"],
      ["outlook", "Messagerie Microsoft 365", "Rattache les mails et pièces jointes à chaque client"],
      ["gmail", "Messagerie Google", "Alternative à Microsoft 365"],
      ["dossier", "Dossier partagé du cabinet", "Lit les fichiers rangés dans le dossier de chaque client"],
      ["yousign", "Signature électronique", "Envoi et suivi des signatures (prestataire certifié)"]
    ];
    return '<div class="page narrow"><header class="phead"><div><h1>Réglages</h1><p class="sub">Les règles du cabinet. Chaque modification est tracée dans le journal.</p></div></header>' +
      '<section class="sec"><div class="sec-h"><h2>Validité des documents</h2><div class="row"><label for="alerte">Alerter</label>' + num("alerte", "alerte", s.alerte, { max: 365 }) + '<span class="muted">jours avant l\'échéance</span></div></div>' +
      '<div class="tbl-wrap"><table class="tbl stack rules"><thead><tr><th scope="col">Document</th><th scope="col">Validité</th><th scope="col">Obligatoire</th><th scope="col">Seuil d\'encours</th></tr></thead><tbody>' +
      PD.docTypes.map((t) => { const r = s.docs[t.key]; return '<tr><td data-l="Document"><b class="w5">' + esc(t.label) + '</b></td><td data-l="Validité">' + (t.key === "cni" ? '<span class="muted">Date d\'expiration de la pièce</span>' : '<span class="row nowrap"><label class="sr" for="m-' + t.key + '">Validité en mois</label>' + num("m-" + t.key, "mois", r.mois, { d: t.key, min: 1, max: 120 }) + '<span class="muted">mois</span></span>') + '</td><td data-l="Obligatoire"><label class="sr" for="r-' + t.key + '">Obligatoire</label><select id="r-' + t.key + '" data-set="requis" data-d="' + t.key + '"><option value="toujours"' + (r.requis === "toujours" ? " selected" : "") + '>Toujours</option><option value="seuil"' + (r.requis === "seuil" ? " selected" : "") + '>Au-delà d\'un seuil</option><option value="jamais"' + (r.requis === "jamais" ? " selected" : "") + '>Non suivi</option></select></td><td data-l="Seuil">' + (r.requis === "seuil" ? '<span class="row nowrap"><label class="sr" for="s-' + t.key + '">Seuil d\'encours</label>' + num("s-" + t.key, "seuil", r.seuil, { d: t.key, step: 10000, wide: true }) + '<span class="muted">€</span></span>' : '<span class="muted">Sans objet</span>') + "</td></tr>"; }).join("") +
      "</tbody></table></div></section>" +
      '<section class="sec"><div class="sec-h"><h2>Seuils des signaux</h2><span class="muted small">Ce qui fait apparaître un point dans Aujourd\'hui</span></div><div class="set-grid">' +
      '<div class="fld"><label for="sg-liqMois">Liquidités : seuil en mois de revenus</label>' + num("sg-liqMois", "sg-liqMois", sg.liqMois, { min: 1, max: 60 }) + "</div>" +
      '<div class="fld"><label for="sg-liqMin">Liquidités : montant minimal (€)</label>' + num("sg-liqMin", "sg-liqMin", sg.liqMin, { step: 5000, wide: true }) + "</div>" +
      '<div class="fld"><label for="sg-concPart">Concentration : part sur un établissement (%)</label>' + num("sg-concPart", "sg-concPart", Math.round(sg.concPart * 100), { min: 10, max: 100 }) + "</div>" +
      '<div class="fld"><label for="sg-concMin">Concentration : montant minimal (€)</label>' + num("sg-concMin", "sg-concMin", sg.concMin, { step: 10000, wide: true }) + "</div>" +
      '<div class="fld"><label for="sg-transNet">Transmission : patrimoine net à partir de (€)</label>' + num("sg-transNet", "sg-transNet", sg.transNet, { step: 100000, wide: true }) + "</div>" +
      '<div class="fld"><label for="sg-bilanJours">Bilan : délai maximal entre deux rendez-vous (jours)</label>' + num("sg-bilanJours", "sg-bilanJours", sg.bilanJours, { min: 30, max: 1000 }) + "</div></div></section>" +
      '<section class="sec"><div class="sec-h"><h2>Relances automatiques</h2><label class="switch"><input type="checkbox" data-set="auto" ' + (s.autoRelance ? "checked" : "") + '><span class="sw-t" aria-hidden="true"></span><span>' + (s.autoRelance ? "Activées" : "En pause") + "</span></label></div>" +
      '<div class="set-grid three">' + s.relances.map((r, i) => '<div class="fld"><label for="rl-' + i + '">Relance ' + (i + 1) + " (jours après l'envoi)</label>" + num("rl-" + i, "rel", r, { i, min: 1, max: 90 }) + "</div>").join("") + "</div>" +
      '<p class="note">' + ic("info") + "Après la dernière relance, un appel à passer apparaît dans Aujourd'hui.</p></section>" +
      '<section class="sec"><div class="sec-h"><h2>Connexions</h2>' + status("warn", "Simulées dans cette démo") + '</div><ul class="conns">' + conn.map((x) => '<li><span class="cn-t"><b class="w5">' + esc(x[1]) + '</b><small class="muted">' + esc(x[2]) + '</small></span><label class="switch"><input type="checkbox" data-set="conn" data-v="' + x[0] + '" ' + (s.connexions[x[0]] ? "checked" : "") + ' aria-label="' + esc(x[1]) + '"><span class="sw-t" aria-hidden="true"></span></label></li>').join("") + "</ul>" +
      '<p class="note">' + ic("info") + "Aucune donnée ne quitte cette page : les connexions illustrent ce que ferait la version réelle.</p></section>" +
      '<section class="sec"><div class="sec-h"><h2>Démo</h2></div><div class="row spread"><p class="muted">Remet clients, opérations, campagnes, réglages et journal à leur état de départ.</p>' + btn("Réinitialiser la démo", { a: "reset" }, "", "arrow-counter-clockwise") + "</div></section></div>";
  };

  /* ---------- Espace client (aperçu de ce que voit le client) ---------- */
  P.V.espace = function (cid) {
    const c = P.byId(cid);
    if (!c) return P.V.notfound();
    const EP = P.EP;
    if (EP.cid !== cid) Object.assign(EP, { cid, step: 1, files: {}, ok: false, edits: {}, done: false, signed: false });
    const a = P.cons(c.conseiller);
    const ds = P.portalDocs(c);
    const toSign = ds.filter((d) => !["cni", "domicile"].includes(d.key));
    const pieces = ds.filter((d) => ["cni", "domicile"].includes(d.key));
    const steps = ["Informations", "Justificatifs", "Signature"];
    let body = "";
    if (EP.done) body = '<div class="ep-done">' + ic("check-circle") + "<h2>Merci, c'est terminé</h2><p>Vos documents ont été signés et transmis à " + esc(a.prenom + " " + a.nom) + ". Vous recevrez une copie par mail.</p></div>";
    else if (!ds.length) body = '<div class="ep-done">' + ic("check-circle") + "<h2>Votre dossier est à jour</h2><p>Aucun document n'est à mettre à jour pour le moment.</p></div>";
    else if (EP.step === 1) {
      const f = [["adresse", "Adresse", c.adresse + ", " + c.cp + " " + c.ville], ["situation", "Situation familiale", c.situation], ["enfants", "Enfants à charge", String(c.enfants)], ["profession", "Profession", c.profession], ["revenus", "Revenus annuels du foyer", eur(c.revenus)]];
      body = '<h2>Vérifiez vos informations</h2><p class="muted">Pré-remplies à partir de votre dossier. Corrigez ce qui a changé.</p><div class="stack-f">' + f.map((x) => '<div class="fld"><label for="ep-' + x[0] + '">' + x[1] + '</label><input type="text" id="ep-' + x[0] + '" data-k="ep-edit" data-f="' + x[0] + '" value="' + esc(EP.edits[x[0]] ?? x[2]) + '"' + (x[0] === "revenus" ? " readonly" : "") + "></div>").join("") + '</div><div class="ep-foot end">' + btn("Continuer", { a: "ep-next" }, "pri") + "</div>";
    } else if (EP.step === 2) {
      body = '<h2>Ajoutez vos justificatifs</h2><p class="muted">Une photo nette suffit.</p><ul class="ep-docs">' + (pieces.length ? pieces.map((p) => '<li><span><b>' + esc(p.label) + "</b><small class=\"muted\">" + (EP.files[p.key] ? "Reçu : " + esc(EP.files[p.key]) : p.key === "cni" ? "Carte d'identité ou passeport en cours de validité" : "Facture ou attestation de moins de 3 mois") + "</small></span>" + (EP.files[p.key] ? status("ok", "Ajouté") : '<label class="btn sm">' + ic("camera") + '<span>Ajouter</span><input type="file" class="sr" accept="image/*,application/pdf" data-k="ep-file" data-d="' + p.key + '"></label>') + "</li>").join("") : '<li class="muted">Aucun justificatif à fournir.</li>') + '</ul><div class="ep-foot">' + btn("Retour", { a: "ep-prev" }) + btn("Continuer", { a: "ep-next" }, "pri") + "</div>";
    } else {
      body = '<h2>Relisez et signez</h2><p class="muted">Documents préparés par ' + esc(a.prenom + " " + a.nom) + '.</p><ul class="ep-docs">' + (toSign.length ? toSign : ds).map((d) => '<li><span><b>' + esc(d.label) + '</b><small class="muted">Pré-rempli avec vos informations</small></span>' + btn("Lire", { a: "generer", c: c.id, d: P.GEN.includes(d.key) ? d.key : "recueil", ro: 1 }, "sm ghost") + "</li>").join("") + "</ul>" +
        '<div class="fld"><span class="lbl" id="sig-l">Votre signature</span><canvas class="sig-pad" id="sig" role="img" aria-labelledby="sig-l"></canvas><button type="button" class="lnk small" data-a="ep-clear">Effacer</button></div>' +
        '<div class="fld"><label for="sig-txt">Ou tapez votre nom complet</label><input id="sig-txt" type="text" data-k="sig-txt" autocomplete="name" spellcheck="false" placeholder="' + esc(fullName(c)) + '"></div>' +
        '<label class="check"><input type="checkbox" data-a="ep-ok" ' + (EP.ok ? "checked" : "") + "> J'ai lu les documents et je confirme l'exactitude de mes informations.</label>" +
        '<div class="ep-foot">' + btn("Retour", { a: "ep-prev" }) + btn("Signer les documents", { a: "ep-sign" }, "pri", "signature") + "</div>";
    }
    return '<div class="page portal"><nav class="crumb" aria-label="Fil d\'Ariane"><a href="#client-' + c.id + '">' + ic("arrow-left") + "<span>Retour à la fiche</span></a><span class=\"muted\">Aperçu de l'espace sécurisé de " + esc(fullName(c)) + "</span></nav>" +
      '<h1 class="sr">Espace client de ' + esc(fullName(c)) + '</h1><div class="device"><div class="dv-top"><span class="mono">' + esc(PD.cabinet.nom) + "</span>" + '<span class="dv-lock">' + ic("lock-simple") + "Espace sécurisé</span></div>" +
      '<div class="dv-b"><p class="muted">Bonjour ' + esc(c.civ + " " + c.nom) + ",</p><p>" + esc(a.prenom + " " + a.nom) + " vous demande de mettre à jour " + plural(ds.length, "élément") + " de votre dossier. Comptez environ 5 minutes.</p>" +
      (EP.done || !ds.length ? "" : '<ol class="wsteps sm">' + steps.map((s, i) => '<li class="' + (EP.step === i + 1 ? "on" : EP.step > i + 1 ? "done" : "") + '"' + (EP.step === i + 1 ? ' aria-current="step"' : "") + '><span class="mono">' + (i + 1) + "</span>" + s + "</li>").join("") + "</ol>") +
      body + "</div></div>" +
      '<p class="note center">' + ic("info") + "Aperçu de démonstration. La version réelle passerait par un prestataire de signature électronique certifié.</p></div>";
  };
  function initSig() {
    const cv = document.getElementById("sig"); if (!cv) return;
    const r = cv.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1;
    cv.width = r.width * dpr; cv.height = r.height * dpr;
    const g = cv.getContext("2d"); g.scale(dpr, dpr); g.lineWidth = 2; g.lineCap = "round"; g.strokeStyle = "#fafafa";
    let down = false;
    const pt = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.onpointerdown = (e) => { down = true; cv.setPointerCapture(e.pointerId); const [x, y] = pt(e); g.beginPath(); g.moveTo(x, y); P.EP.signed = true; };
    cv.onpointermove = (e) => { if (!down) return; const [x, y] = pt(e); g.lineTo(x, y); g.stroke(); };
    cv.onpointerup = () => { down = false; };
  }
  function typeSig(v) {
    const cv = document.getElementById("sig"); if (!cv) return;
    const g = cv.getContext("2d"); const b = cv.getBoundingClientRect();
    g.clearRect(0, 0, b.width, b.height);
    const name = v.trim(); P.EP.signed = !!name;
    if (!name) return;
    g.save(); g.fillStyle = "#fafafa"; g.font = "italic 30px Georgia, 'Times New Roman', serif"; g.textBaseline = "middle"; g.fillText(name.slice(0, 40), 20, b.height / 2, b.width - 40); g.restore();
  }
  P.initSig = initSig;
  P.typeSig = typeSig;

  Object.assign(P.A, {
    "ep-next": () => { P.EP.step++; P.render(); window.scrollTo(0, 0); },
    "ep-prev": () => { P.EP.step--; P.render(); },
    "ep-ok": (b) => { P.EP.ok = b.checked; },
    "ep-clear": () => { P.EP.signed = false; const t = document.getElementById("sig-txt"); if (t) t.value = ""; P.render(); },
    "ep-sign": () => {
      if (!P.EP.signed) { P.UI.toast("Signez dans le cadre, ou tapez votre nom"); return; }
      if (!P.EP.ok) { P.UI.toast("Cochez la case de confirmation"); return; }
      P.portalSign(); P.save(); P.render();
    }
  });
})();
