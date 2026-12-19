/* Patrimia v3 - Documents : bibliothèque unique (réglementaire, pièces jointes, fichiers) et lecture IA. */
(function () {
  "use strict";
  const P = window.P;
  const PD = window.PD;
  const { S, esc, eur, eurK, plural, fdate, fshort, rel, fullName, TODAY } = P;
  const { ic, btn, status, glyph } = P.UI;
  const st = (P.st = P.st || {});
  st.dt = st.dt || "all";
  st.dq = st.dq || "";
  st.dAll = st.dAll || false;

  const TYPES = [["all", "Tout"], ["reg", "Réglementaires"], ["pj", "Pièces jointes"], ["fic", "Fichiers du dossier"]];
  function items() {
    const out = [];
    P.scoped().forEach((c) => {
      P.docsOf(c).forEach((d) => { if (d.st !== "none") out.push({ t: "reg", c, nom: d.label, st: d.st, txt: d.txt, date: d.date || "", sub: d.exp ? "Valable jusqu'au " + fdate(d.exp) : d.txt, a: { a: "doc", c: c.id, d: d.key }, icon: "file-text" }); });
      c.mails.forEach((m) => m.pj.forEach((n) => out.push({ t: "pj", c, nom: n, date: m.date, sub: "Mail : " + m.objet, a: { a: "mail", c: c.id, m: m.id }, icon: /\.pdf$/i.test(n) ? "file-pdf" : "paperclip" })));
      c.fichiers.forEach((f) => out.push({ t: "fic", c, nom: f.nom, date: f.date, sub: "Dossier du client", a: { a: "file", c: c.id, f: f.nom }, icon: /\.pdf$/i.test(f.nom) ? "file-pdf" : "file-text" }));
    });
    return out;
  }
  function biblio() {
    const all = items();
    const cnt = {}; TYPES.forEach((t) => (cnt[t[0]] = t[0] === "all" ? all.length : all.filter((x) => x.t === t[0]).length));
    let list = st.dt === "all" ? all : all.filter((x) => x.t === st.dt);
    if (st.dq) { const toks = P.norm(st.dq).split(/\s+/).filter(Boolean); list = list.filter((x) => { const s = P.norm(x.nom + " " + fullName(x.c) + " " + x.sub + " " + (x.txt || "")); return toks.every((k) => s.includes(k)); }); }
    list.sort((a, b) => ({ bad: 0, warn: 1, wait: 2 }[a.st] ?? 3) - ({ bad: 0, warn: 1, wait: 2 }[b.st] ?? 3) || (a.date < b.date ? 1 : -1));
    const LIMIT = 40;
    const vis = st.dAll ? list : list.slice(0, LIMIT);
    return '<div class="toolbar"><div class="chips" role="group" aria-label="Type de document">' + TYPES.map((t) => '<button type="button" class="chip" data-a="dt" data-v="' + t[0] + '" aria-pressed="' + (st.dt === t[0]) + '">' + t[1] + '<span class="mono">' + cnt[t[0]] + "</span></button>").join("") + "</div>" +
      '<div class="search-in">' + ic("magnifying-glass") + '<label class="sr" for="dq">Rechercher un document</label><input type="search" id="dq" data-k="dq" value="' + esc(st.dq) + '" placeholder="Nom, client, statut…" autocomplete="off"></div></div>' +
      (list.length ? '<div class="tbl-wrap"><table class="tbl stack docs"><thead><tr><th scope="col">Document</th><th scope="col">Client</th><th scope="col">État ou source</th><th scope="col" class="r">Date</th></tr></thead><tbody>' +
        vis.map((x) => '<tr><td data-l="Document"><button type="button" class="lnk-row doc-n" ' + P.UI.attrs(x.a) + ">" + ic(x.icon) + "<span>" + esc(x.nom) + '</span></button></td><td data-l="Client"><a class="who" href="#client-' + x.c.id + '-documents">' + esc(fullName(x.c)) + '</a></td><td data-l="État">' + (x.t === "reg" ? status(x.st, x.txt) : '<span class="muted">' + esc(x.sub) + "</span>") + '</td><td class="r mono small" data-l="Date">' + esc(fshort(x.date)) + "</td></tr>").join("") +
        "</tbody></table></div>" + (list.length > vis.length ? '<button type="button" class="more" data-a="d-all">' + ic("caret-down") + "Afficher les " + (list.length - vis.length) + " autres documents</button>" : "")
        : '<div class="empty">' + ic("magnifying-glass") + "<p>Aucun document ne correspond.</p></div>");
  }

  function lecture() {
    const IM = P.IM;
    const r = IM.res;
    const target = IM.target || (IM.spec ? P.SPECS.find((s) => s.id === IM.spec).client : "");
    let out = "";
    if (!IM.blob && !IM.err) out = '<div class="placeholder">' + ic("image") + "<p>Choisissez un spécimen ou déposez une image. Les informations lues s'affichent ici, prêtes à rattacher au bon dossier.</p></div>";
    else {
      out = '<div class="rd-head"><b>' + esc(IM.name || "Document") + "</b>" + (IM.blob ? btn(r ? "Relire" : "Lire le document", { a: "img-run" }, r ? "sm ghost" : "sm pri", "files").replace("<button", IM.phase === "run" ? "<button disabled" : "<button") : "") + "</div>" +
        (IM.phase === "run" ? '<p class="think" aria-live="polite"><span class="spin" aria-hidden="true"></span>Lecture du document…</p>' : "") +
        (IM.err ? '<p class="note warn">' + ic("warning") + esc(IM.err) + "</p>" : "") +
        (r ? '<div class="rd-res">' + (r.sim ? '<p class="note">' + ic("info") + "Résultat simulé : l'IA n'est pas disponible dans cette vue.</p>" : "") + '<p class="rd-type">' + esc(r.type_document || "Document") + "</p>" +
          ((r.champs || []).length ? '<dl class="kv">' + r.champs.map((f) => "<dt>" + esc(f.libelle) + "</dt><dd>" + esc(f.valeur) + "</dd>").join("") + "</dl>" : "") +
          ((r.actifs || []).length ? '<ul class="plain rd-a">' + r.actifs.map((a) => "<li><span>" + esc(a.libelle) + '<small class="muted">' + esc(P.AT(a.type).label + (a.etab ? ", " + a.etab : "")) + '</small></span><span class="mono">' + eur(a.montant) + "</span></li>").join("") + "</ul>" : "") +
          (r.remarques ? '<p class="note">' + ic("info") + esc(r.remarques) + "</p>" : "") +
          '<form class="rd-attach" data-form="img-apply"><div class="fld"><label for="img-target">Rattacher au dossier de</label><select id="img-target" name="cid">' + P.scoped().slice().sort((a, b) => a.nom.localeCompare(b.nom)).map((c) => '<option value="' + c.id + '"' + (c.id === target ? " selected" : "") + ">" + esc(fullName(c)) + "</option>").join("") + "</select></div>" +
          '<button type="submit" class="btn pri"' + (IM.applied ? " disabled" : "") + ">" + ic("check") + "<span>" + (IM.applied ? "Ajouté au dossier" : "Ajouter au dossier") + "</span></button></form></div>"
          : IM.url ? '<img class="rd-img" src="' + esc(IM.url) + '" alt="Aperçu du document choisi : ' + esc(IM.name) + '">' : "");
    }
    return '<div class="reader"><section class="sec"><div class="sec-h"><h2>Choisir un document</h2>' + P.aiBadge() + "</div>" +
      '<div class="specs">' + P.SPECS.map((s) => '<button type="button" class="spec" data-a="spec" data-v="' + s.id + '" aria-pressed="' + (IM.spec === s.id) + '"><img alt="" src="' + P.specimenURL(s.id) + '" width="90" height="120"><span>' + esc(s.label) + "</span></button>").join("") + "</div>" +
      '<label class="drop" id="drop">' + ic("upload-simple") + "<span>Ou déposez une image (photo ou capture d'écran)</span><input type=\"file\" id=\"file\" accept=\"image/jpeg,image/png,image/webp,image/gif\" class=\"sr\"></label>" +
      '<p class="note">' + ic("lock-simple") + "Les images sont seulement lues pour l'analyse, rien n'est conservé. Les spécimens sont des documents fictifs.</p></section>" +
      '<section class="sec rd-out" aria-live="polite"><div class="sec-h"><h2>Lecture</h2></div>' + out + "</section></div>";
  }

  P.V.documents = function (arg) {
    const sub = arg === "lecture" ? "lecture" : "";
    const all = items();
    return '<div class="page"><header class="phead"><div><h1>Documents</h1><p class="sub">' + plural(all.length, "document") + " : réglementaires, pièces jointes des mails et fichiers des dossiers, au même endroit.</p></div></header>" +
      '<nav class="tabs" aria-label="Sections des documents"><a href="#documents"' + (sub ? "" : ' aria-current="page"') + '>Bibliothèque</a><a href="#documents-lecture"' + (sub ? ' aria-current="page"' : "") + ">Lecture IA</a></nav>" +
      (sub ? lecture() : biblio()) + "</div>";
  };

  Object.assign(P.A, {
    dt: (b) => { st.dt = b.dataset.v; st.dAll = false; P.render(); },
    "d-all": () => { st.dAll = true; P.render(); },
    spec: async (b) => { await P.pickSpec(b.dataset.v); P.render(); },
    "img-run": () => P.runImg(() => P.render())
  });
})();
