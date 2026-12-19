/* Patrimia v3 - Clients : liste dense des foyers, triable et filtrable, aperçu dans le panneau. */
(function () {
  "use strict";
  const P = window.P;
  const { S, esc, eur, eurK, pct, plural, fdate, fshort, rel, fullName, consName, TODAY } = P;
  const { ic, glyph, status, consTag } = P.UI;
  const st = (P.st = P.st || {});
  st.seg = st.seg || "all";
  st.cq = st.cq || "";
  st.sort = st.sort || { k: "net", dir: -1 };
  st.amount = st.amount || null;

  const SEGS = [
    ["all", "Tous"],
    ["action", "Action requise"],
    ["opportunite", "Opportunité"],
    ["contact", "Sans contact depuis un an"]
  ];
  function rowData(c, sigs) {
    const cs = P.clientState(c);
    const mine = sigs.filter((s) => s.cid === c.id);
    const next = mine.filter((s) => s.due).sort((a, b) => a.due < b.due ? -1 : 1)[0] || mine[0];
    return { c, cs, sigs: mine, next, net: P.actifNet(c), enc: P.encours(c), dom: P.dominante(c), last: P.dernierContact(c) };
  }
  function filterRows(rows) {
    let r = rows;
    if (st.seg === "action") r = r.filter((x) => x.sigs.some((s) => s.h === "retard" || s.h === "semaine"));
    if (st.seg === "opportunite") r = r.filter((x) => x.sigs.some((s) => s.kind === "opportunite"));
    if (st.seg === "contact") r = r.filter((x) => x.last && P.daysBetween(x.last, TODAY) >= 365);
    if (st.amount) r = r.filter((x) => P.amountMatch(x.c, st.amount));
    if (st.cq) { const toks = P.norm(st.cq).split(/\s+/).filter(Boolean); r = r.filter((x) => { const t = P.norm(fullName(x.c) + " " + x.c.ville + " " + x.c.profession + " " + consName(x.c.conseiller)); return toks.every((k) => t.includes(k)); }); }
    const k = st.sort.k, d = st.sort.dir;
    const val = { nom: (x) => x.c.nom, enc: (x) => x.enc, net: (x) => x.net, last: (x) => x.last || "", conf: (x) => ({ bad: 0, warn: 1, wait: 2, ok: 3 }[x.cs.st]), sig: (x) => -x.sigs.length };
    return r.slice().sort((a, b) => { const va = val[k](a), vb = val[k](b); return (va < vb ? -1 : va > vb ? 1 : 0) * d; });
  }
  const th = (k, label, cls) => { const on = st.sort.k === k; return '<th scope="col" class="' + (cls || "") + '" aria-sort="' + (on ? (st.sort.dir > 0 ? "ascending" : "descending") : "none") + '"><button type="button" class="th-s" data-a="sort" data-v="' + k + '">' + esc(label) + (on ? ic(st.sort.dir > 0 ? "caret-up" : "caret-down") : "") + "</button></th>"; };

  P.V.clients = function () {
    const sigs = P.signals.all();
    const all = P.scoped().map((c) => rowData(c, sigs));
    const rows = filterRows(all);
    const cnt = {
      all: all.length,
      action: all.filter((x) => x.sigs.some((s) => s.h === "retard" || s.h === "semaine")).length,
      opportunite: all.filter((x) => x.sigs.some((s) => s.kind === "opportunite")).length,
      contact: all.filter((x) => x.last && P.daysBetween(x.last, TODAY) >= 365).length
    };
    const totNet = rows.reduce((s, x) => s + x.net, 0), totEnc = rows.reduce((s, x) => s + x.enc, 0);
    return '<div class="page"><header class="phead"><div><h1>Clients</h1><p class="sub">' + plural(rows.length, "foyer") + ", " + eurK(totNet) + " de patrimoine net, " + eurK(totEnc) + " d'encours conseillé.</p></div></header>" +
      '<div class="toolbar"><div class="chips" role="group" aria-label="Segments">' + SEGS.map((s) => '<button type="button" class="chip" data-a="seg" data-v="' + s[0] + '" aria-pressed="' + (st.seg === s[0]) + '">' + s[1] + '<span class="mono">' + cnt[s[0]] + "</span></button>").join("") +
      (st.amount ? '<button type="button" class="chip on-filter" data-a="amount-clear" aria-label="Retirer le filtre de montant">' + esc((st.amount.champ === "encours" ? "Encours " : "Patrimoine net ") + st.amount.op + " " + eurK(st.amount.v)) + ic("x") + "</button>" : "") + "</div>" +
      '<div class="search-in">' + ic("magnifying-glass") + '<label class="sr" for="cq">Filtrer les clients</label><input type="search" id="cq" data-k="cq" value="' + esc(st.cq) + '" placeholder="Nom, ville, profession…" autocomplete="off"></div></div>' +
      (rows.length ? '<div class="tbl-wrap"><table class="tbl clients stack"><caption class="sr">Clients, triés par ' + esc({ nom: "nom", enc: "encours", net: "patrimoine net", last: "dernier contact", conf: "conformité", sig: "signaux" }[st.sort.k]) + "</caption><thead><tr>" +
        th("nom", "Foyer") + '<th scope="col" class="hide-m">Conseiller</th>' + th("enc", "Encours", "r") + th("net", "Patrimoine net", "r") + '<th scope="col" class="hide-l">Allocation dominante</th>' + th("conf", "Conformité") + th("sig", "Prochain point") + th("last", "Dernier contact", "r") +
        "</tr></thead><tbody>" + rows.map((x) => {
          const c = x.c;
          return '<tr class="row-link" data-row="' + c.id + '" tabindex="0" aria-label="' + esc(fullName(c) + ", aperçu") + '">' +
            '<td data-l="Foyer"><a class="who" href="#client-' + c.id + '">' + esc(fullName(c)) + '</a><small class="muted">' + esc(P.situationLine(c)) + "</small></td>" +
            '<td class="hide-m" data-l="Conseiller">' + consTag(c.conseiller) + "</td>" +
            '<td class="r mono" data-l="Encours">' + eurK(x.enc) + "</td>" +
            '<td class="r mono" data-l="Patrimoine net">' + eurK(x.net) + "</td>" +
            '<td class="hide-l" data-l="Allocation">' + esc(x.dom.k) + ' <span class="mono muted">' + pct(x.dom.p) + "</span></td>" +
            '<td data-l="Conformité">' + status(x.cs.st, x.cs.txt) + "</td>" +
            '<td data-l="Prochain point">' + (x.next ? '<span class="nxt' + (x.next.h === "retard" ? " late" : "") + '">' + esc(x.next.title) + "</span>" + (x.sigs.length > 1 ? '<small class="muted">' + (x.sigs.length === 2 ? "et 1 autre point" : "et " + (x.sigs.length - 1) + " autres points") + "</small>" : "") : '<span class="muted">Rien en attente</span>') + "</td>" +
            '<td class="r" data-l="Dernier contact"><span class="mono' + (x.last && P.daysBetween(x.last, TODAY) >= 365 ? " late" : "") + '">' + esc(fshort(x.last)) + "</span></td></tr>";
        }).join("") + "</tbody></table></div>"
        : '<div class="empty">' + ic("magnifying-glass") + '<p>Aucun foyer ne correspond. </p><button type="button" class="btn sm" data-a="clients-reset">Effacer les filtres</button></div>');
  };

  Object.assign(P.A, {
    seg: (b) => { st.seg = b.dataset.v; P.render(); },
    sort: (b) => { const k = b.dataset.v; st.sort = st.sort.k === k ? { k, dir: -st.sort.dir } : { k, dir: k === "nom" ? 1 : -1 }; P.render(); },
    "amount-clear": () => { st.amount = null; P.render(); },
    "clients-reset": () => { st.amount = null; st.cq = ""; st.seg = "all"; P.render(); },
    "clients-filtre": (b) => { const m = String(b.dataset.f).match(/^(net|encours)([<>])(\d+)/); if (m) st.amount = { champ: m[1], op: m[2], v: Number(m[3]) }; st.seg = "all"; st.cq = ""; if (location.hash !== "#clients") location.hash = "#clients"; else P.render(); }
  });
})();
