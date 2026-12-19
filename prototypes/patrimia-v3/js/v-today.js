/* Patrimia v3 - Aujourd'hui : ce qui mérite l'attention, et l'état du cabinet en un coup d'œil. */
(function () {
  "use strict";
  const P = window.P;
  const { S, esc, eur, eurK, pct, plural, fdate, fday, rel, fullName, TODAY } = P;
  const { ic, btn, status } = P.UI;
  const st = (P.st = P.st || {});
  st.feed = st.feed || "all";
  st.more = st.more || {};

  const greet = () => { const h = new Date().getHours(); return h >= 18 || h < 5 ? "Bonsoir" : "Bonjour"; };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* Une ligne de signal : qui, quoi, quand, et l'action qui va avec */
  function sigRow(s) {
    const c = s.cid ? P.byId(s.cid) : null;
    const k = P.KINDS[s.kind];
    const late = s.h === "retard";
    const due = s.due ? '<span class="sig-d"><span class="mono' + (late ? " late" : "") + '">' + esc(fday(s.due)) + "</span><small>" + esc(rel(s.due)) + "</small></span>" : '<span class="sig-d"><small>Sans échéance</small></span>';
    return '<li class="sig k-' + esc(s.kind) + (late ? " is-late" : "") + '" data-sig="' + esc(s.id) + '">' +
      '<span class="sig-k" title="' + esc(k.label) + '">' + ic(k.icon) + '<span class="sr">' + esc(k.label) + "</span></span>" +
      '<button type="button" class="sig-m" data-a="sig-open" data-id="' + esc(s.id) + '"><span class="sig-t"><b>' + esc(c ? fullName(c) : "Cabinet") + "</b><span>" + esc(s.title) + '</span></span><span class="sig-x">' + esc(s.detail) + "</span></button>" +
      due +
      '<span class="sig-a">' + btn(s.act.label, s.act, "sm") + '<button type="button" class="btn ghost ico sm" data-a="sig-menu" data-id="' + esc(s.id) + '" aria-haspopup="menu" aria-expanded="false" aria-label="Autres actions pour ce signal">' + ic("dots-three") + "</button></span></li>";
  }

  function feed(list) {
    const n = P.signals.counts(list);
    const chips = [["all", "Tout", n.total]].concat(Object.keys(P.KINDS).map((k) => [k, P.KINDS[k].plural, n[k]]));
    const shown = st.feed === "all" ? list : list.filter((s) => s.kind === st.feed);
    const groups = P.HORIZONS.map((h) => ({ h, items: shown.filter((s) => s.h === h.k) })).filter((g) => g.items.length);
    const LIMIT = 6;
    return '<section class="sec feed" aria-labelledby="feed-h"><div class="sec-h"><h2 id="feed-h">À traiter</h2>' +
      '<div class="seg" role="group" aria-label="Filtrer les signaux">' + chips.map((x) => '<button type="button" data-a="feed" data-v="' + x[0] + '" aria-pressed="' + (st.feed === x[0]) + '">' + esc(x[1]) + '<span class="mono">' + x[2] + "</span></button>").join("") + "</div></div>" +
      (groups.length ? groups.map((g) => {
        const open = st.more[g.h.k] || g.items.length <= LIMIT + 1;
        const vis = open ? g.items : g.items.slice(0, LIMIT);
        return '<div class="hz"><h3 class="hz-h"><span>' + g.h.label + '</span><span class="mono">' + g.items.length + "</span></h3><ul class=\"sigs\">" + vis.map(sigRow).join("") + "</ul>" +
          (g.items.length > vis.length ? '<button type="button" class="more" data-a="feed-more" data-v="' + g.h.k + '">' + ic("caret-down") + "Afficher " + plural(g.items.length - vis.length, "autre point", "autres points") + "</button>" : "") + "</div>";
      }).join("") : '<div class="empty">' + ic("check") + "<p>Rien à traiter dans cette catégorie. Les signaux reportés reviendront à leur date.</p></div>") +
      "</section>";
  }

  function cabinet() {
    const cl = P.scoped();
    const enc = cl.reduce((s, c) => s + P.encours(c), 0);
    const net = cl.reduce((s, c) => s + P.actifNet(c), 0);
    const states = cl.map(P.clientState);
    const ok = states.filter((x) => x.st === "ok").length;
    const bad = states.filter((x) => x.st === "bad").length;
    const wait = states.filter((x) => x.st === "wait").length;
    const ops = P.opsEnCours();
    const opsM = ops.reduce((s, o) => s + o.montant, 0);
    const sign = ops.filter((o) => o.etape === 2).length;
    const k = S.campagnes.filter((x) => x.id !== "k0").slice(-1)[0];
    const ag = P.agenda(14);
    const fam = {};
    cl.forEach((c) => P.familles(c).forEach((f) => (fam[f.k] = (fam[f.k] || 0) + f.m)));
    const tot = Object.values(fam).reduce((s, x) => s + x, 0) || 1;
    const figs = [
      ["Encours conseillé", eurK(enc), "sur " + eurK(net) + " de patrimoine net suivi", "#patrimoine"],
      ["Dossiers à jour", ok + " sur " + cl.length, plural(bad, "à régulariser", "à régulariser") + ", " + wait + " chez le client", "#conformite-tableau"],
      ["Opérations en cours", String(ops.length), eurK(opsM) + (sign ? ", " + plural(sign, "en signature", "en signature") : ""), "#operations"]
    ];
    return '<aside class="side" aria-label="Le cabinet">' +
      '<section class="sec"><div class="sec-h"><h2>Le cabinet</h2><span class="muted small">' + esc(P.scopeLabel()) + "</span></div>" +
      '<div class="ruled">' + figs.map((f) => '<a class="ruled-it" href="' + f[3] + '"><span class="rk">' + esc(f[0]) + '</span><span class="rv mono">' + esc(f[1]) + '</span><span class="sub">' + esc(f[2]) + "</span></a>").join("") + "</div></section>" +
      (k ? '<section class="sec"><div class="sec-h"><h2>Campagne en cours</h2><a class="lnk small" href="#campagne-' + k.id + '">Ouvrir</a></div><p class="muted small camp-n">' + esc(k.nom) + ", lancée " + esc(rel(k.cree)) + "</p>" + P.UI.progress(P.campStats(k)) + "</section>" : "") +
      '<section class="sec"><div class="sec-h"><h2>Agenda</h2><span class="muted small">14 prochains jours</span></div>' +
      (ag.length ? '<ul class="agenda">' + ag.map((x) => '<li><span class="ag-d mono">' + esc(P.parse(x.r.date).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" })) + '</span><span class="ag-m"><a href="#client-' + x.c.id + '">' + esc(fullName(x.c)) + "</a><small>" + esc(x.r.objet) + "</small></span>" + btn("Préparer", { a: "brief", c: x.c.id }, "sm ghost") + "</li>").join("") + "</ul>" : '<p class="muted small">Aucun rendez-vous planifié.</p>') + "</section>" +
      '<section class="sec"><div class="sec-h"><h2>Allocation consolidée</h2><a class="lnk small" href="#patrimoine">Détail</a></div>' +
      P.UI.barList(P.FAM_ORDER.filter((f) => fam[f]).map((f) => ({ label: f, value: fam[f], share: fam[f] / tot, href: "#patrimoine-" + encodeURIComponent(f) })), { compact: true }) + "</section>" +
      "</aside>";
  }

  P.V.aujourdhui = function () {
    const list = P.signals.all();
    const by = (h) => list.filter((s) => s.h === h).length;
    const late = by("retard"), week = by("semaine"), month = by("mois"), later = by("tard") + by("examiner");
    const kpi = (v, label, cls) => '<li class="kpi' + (cls ? " " + cls : "") + '"><b>' + v + "</b><span>" + label + "</span></li>";
    const kpis = late || week
      ? kpi(late, "en retard", late ? "is-late" : "") + kpi(week, "à traiter cette semaine") + (month ? kpi(month, "ce mois-ci") : "") + (later ? kpi(later, "plus tard") : "")
      : kpi(0, "urgence cette semaine") + kpi(list.length, plural(list.length, "point", "points").replace(/^\d+\s/, "") + " à examiner");
    return '<div class="page today"><header class="hero"><div class="hello"><h1>' + greet() + " " + esc(PD_first()) + '</h1><p class="date">' + esc(cap(P.flong(TODAY))) + '</p></div><ul class="kpis" aria-label="Points à traiter">' + kpis + "</ul></header>" +
      '<div class="cols">' + feed(list) + cabinet() + "</div></div>";
  };
  const PD_first = () => window.PD.utilisateur.prenom;

  P.sigRow = sigRow;
  Object.assign(P.A, {
    feed: (b) => { st.feed = b.dataset.v; P.render(); },
    "feed-more": (b) => { st.more[b.dataset.v] = true; P.render(); }
  });
})();
