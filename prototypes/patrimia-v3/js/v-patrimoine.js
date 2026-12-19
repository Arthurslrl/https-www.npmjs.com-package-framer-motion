/* Patrimia v3 - Patrimoine : consolidation du cabinet, concentrations, positions de tous les foyers. */
(function () {
  "use strict";
  const P = window.P;
  const { S, esc, eur, eurK, pct, pct1, plural, fshort, fullName } = P;
  const { ic, btn, barList } = P.UI;
  const st = (P.st = P.st || {});
  st.patType = st.patType || "";
  st.patQ = st.patQ || "";
  st.patAll = st.patAll || false;
  st.patSort = st.patSort || { k: "m", dir: -1 };
  // Sous-libellé d'un support : le type seulement s'il apporte une information, puis le suivi cabinet
  function supportSub(a) {
    const t = P.AT(a.type).label;
    const s = [t !== a.libelle ? t : "", a.gere ? "suivi cabinet" : ""].filter(Boolean).join(", ");
    return s ? '<small class="muted">' + esc(s.charAt(0).toUpperCase() + s.slice(1)) + "</small>" : "";
  }

  const TYPE_ORDER = ["rp", "locatif", "scpi", "av", "per", "pea", "cto", "ees", "liq", "pro"];

  P.V.patrimoine = function (arg) {
    const fam = arg ? decodeURIComponent(arg) : "";
    const cl = P.scoped();
    const pos = [];
    cl.forEach((c) => { const b = P.brut(c); c.actifs.forEach((a) => pos.push({ c, a, part: a.montant > 0 && b ? a.montant / b : 0 })); });
    const actifs = pos.filter((x) => x.a.montant > 0);
    const brut = P.sumOf(actifs.map((x) => x.a));
    const passif = -P.sumOf(pos.filter((x) => x.a.montant < 0).map((x) => x.a));
    const enc = cl.reduce((s, c) => s + P.encours(c), 0);
    const liq = cl.reduce((s, c) => s + P.liquidites(c), 0);
    const revM = cl.reduce((s, c) => s + c.revenus, 0) / 12;
    const byFam = {}, byType = {}, byEtab = {};
    actifs.forEach((x) => {
      const t = P.AT(x.a.type);
      byFam[t.famille] = (byFam[t.famille] || 0) + x.a.montant;
      byType[x.a.type] = (byType[x.a.type] || 0) + x.a.montant;
      if (P.FIN.includes(x.a.type) && x.a.etab) byEtab[x.a.etab] = (byEtab[x.a.etab] || 0) + x.a.montant;
    });
    const fin = Object.values(byEtab).reduce((s, x) => s + x, 0) || 1;
    const etabs = Object.keys(byEtab).map((k) => ({ k, m: byEtab[k] })).sort((a, b) => b.m - a.m);

    let list = actifs.slice();
    if (fam) list = list.filter((x) => P.AT(x.a.type).famille === fam);
    if (st.patType) list = list.filter((x) => x.a.type === st.patType);
    if (st.patQ) { const toks = P.norm(st.patQ).split(/\s+/).filter(Boolean); list = list.filter((x) => { const t = P.norm(fullName(x.c) + " " + x.a.libelle + " " + x.a.etab + " " + P.AT(x.a.type).label); return toks.every((k) => t.includes(k)); }); }
    const sk = st.patSort;
    const val = { m: (x) => x.a.montant, p: (x) => x.part, c: (x) => x.c.nom, d: (x) => x.a.maj || "" };
    list.sort((a, b) => { const va = val[sk.k](a), vb = val[sk.k](b); return (va < vb ? -1 : va > vb ? 1 : 0) * sk.dir; });
    const total = P.sumOf(list.map((x) => x.a));
    const LIMIT = 30;
    const vis = st.patAll ? list : list.slice(0, LIMIT);
    const th = (k, label, cls) => { const on = sk.k === k; return '<th scope="col" class="' + (cls || "") + '" aria-sort="' + (on ? (sk.dir > 0 ? "ascending" : "descending") : "none") + '"><button type="button" class="th-s" data-a="pat-sort" data-v="' + k + '">' + label + (on ? ic(sk.dir > 0 ? "caret-up" : "caret-down") : "") + "</button></th>"; };

    const sigs = P.signals.all().filter((s) => s.kind === "risque" || s.kind === "opportunite");
    const figs = [
      ["Patrimoine brut", eurK(brut), plural(cl.length, "foyer") + ", " + plural(actifs.length, "ligne", "lignes")],
      ["Passif", eurK(passif), pct(passif / Math.max(1, brut)) + " du brut"],
      ["Patrimoine net", eurK(brut - passif), "moyenne " + eurK((brut - passif) / Math.max(1, cl.length)) + " par foyer"],
      ["Encours conseillé", eurK(enc), pct(enc / Math.max(1, brut)) + " du brut"],
      ["Liquidités", eurK(liq), revM ? (liq / revM).toFixed(1).replace(".", ",") + " mois de revenus cumulés" : ""]
    ];
    return '<div class="page"><header class="phead"><div><h1>Patrimoine</h1><p class="sub">Vue consolidée des foyers suivis. Montants déclarés, mis à jour à chaque relevé lu ou validé.</p></div></header>' +
      '<dl class="figs">' + figs.map((f) => '<div class="fig"><dt>' + esc(f[0]) + '</dt><dd class="mono">' + esc(f[1]) + '</dd><dd class="sub">' + esc(f[2]) + "</dd></div>").join("") + "</dl>" +
      '<div class="grid3">' +
      '<section class="sec"><div class="sec-h"><h2>Par classe d\'actifs</h2>' + (fam ? '<a class="lnk small" href="#patrimoine">Tout afficher</a>' : "") + "</div>" + barList(P.FAM_ORDER.filter((f) => byFam[f]).map((f) => ({ label: f, value: byFam[f], share: byFam[f] / brut, href: fam === f ? "#patrimoine" : "#patrimoine-" + encodeURIComponent(f), on: fam === f }))) + "</section>" +
      '<section class="sec"><div class="sec-h"><h2>Par support</h2>' + (st.patType ? '<button type="button" class="lnk small" data-a="pat-type" data-v="">Tout afficher</button>' : "") + "</div>" + barList(TYPE_ORDER.filter((t) => byType[t] && (!fam || P.AT(t).famille === fam)).map((t) => ({ label: P.AT(t).label, value: byType[t], share: byType[t] / brut, act: { a: "pat-type", v: st.patType === t ? "" : t }, on: st.patType === t })), { compact: true }) + "</section>" +
      '<section class="sec"><div class="sec-h"><h2>Par établissement</h2><span class="muted small">avoirs financiers</span></div>' + barList(etabs.slice(0, 7).map((e) => ({ label: e.k, value: e.m, share: e.m / fin })), { compact: true }) + "</section>" +
      "</div>" +
      (sigs.length ? '<section class="sec"><div class="sec-h"><h2>Points patrimoniaux à examiner</h2><span class="muted small">' + plural(sigs.length, "point", "points") + "</span></div><ul class=\"sigs\">" + sigs.slice(0, 6).map(P.sigRow).join("") + "</ul>" + (sigs.length > 6 ? '<a class="more" href="#aujourdhui" data-a="feed-go" data-v="opportunite">' + ic("arrow-right") + "Voir les " + sigs.length + " points dans Aujourd'hui</a>" : "") + "</section>" : "") +
      '<section class="sec"><div class="sec-h"><h2>Positions</h2><div class="search-in sm">' + ic("magnifying-glass") + '<label class="sr" for="pq">Filtrer les positions</label><input type="search" id="pq" data-k="patQ" value="' + esc(st.patQ) + '" placeholder="Client, support, établissement…" autocomplete="off"></div></div>' +
      '<p class="muted small sum-line">' + plural(list.length, "ligne", "lignes") + (fam ? " en " + esc(fam.toLowerCase()) : "") + (st.patType ? ", " + esc(P.AT(st.patType).label) : "") + ", " + eur(total) + ".</p>" +
      (list.length ? '<div class="tbl-wrap"><table class="tbl stack"><thead><tr>' + th("c", "Client") + '<th scope="col">Support</th><th scope="col" class="hide-m">Établissement</th>' + th("m", "Montant", "r") + th("p", "Part du foyer", "r") + th("d", "Mis à jour", "r") + "</tr></thead><tbody>" +
        vis.map((x) => '<tr class="row-link" data-row="' + x.c.id + '" tabindex="0" aria-label="' + esc(fullName(x.c) + ", aperçu") + '"><td data-l="Client"><a class="who" href="#client-' + x.c.id + '-patrimoine">' + esc(fullName(x.c)) + '</a></td><td data-l="Support">' + esc(x.a.libelle) + supportSub(x.a) + '</td><td class="hide-m" data-l="Établissement">' + esc(x.a.etab || "Sans objet") + '</td><td class="r mono" data-l="Montant">' + eur(x.a.montant) + '</td><td class="r mono" data-l="Part du foyer">' + pct1(x.part) + '</td><td class="r mono small" data-l="Mis à jour">' + esc(fshort(x.a.maj)) + "</td></tr>").join("") +
        "</tbody></table></div>" + (list.length > vis.length ? '<button type="button" class="more" data-a="pat-all">' + ic("caret-down") + "Afficher les " + (list.length - vis.length) + " autres lignes</button>" : "")
        : '<div class="empty">' + ic("magnifying-glass") + "<p>Aucune position ne correspond.</p></div>") + "</section></div>";
  };

  Object.assign(P.A, {
    "pat-type": (b) => { st.patType = b.dataset.v; st.patAll = false; P.render(); },
    "pat-all": () => { st.patAll = true; P.render(); },
    "pat-sort": (b) => { const k = b.dataset.v; st.patSort = st.patSort.k === k ? { k, dir: -st.patSort.dir } : { k, dir: k === "c" ? 1 : -1 }; P.render(); },
    "feed-go": (b) => { P.st.feed = b.dataset.v; location.hash = "#aujourdhui"; }
  });
})();
