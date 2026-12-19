/* Patrimia v3 - Opérations : ce qui est en préparation, proposé, en signature, exécuté. */
(function () {
  "use strict";
  const P = window.P;
  const { S, esc, eur, eurK, plural, fdate, fday, rel, fullName, consName, TODAY } = P;
  const { ic, btn, stepper } = P.UI;
  const st = (P.st = P.st || {});
  st.opsDone = st.opsDone || false;

  P.V.operations = function () {
    const ops = S.ops.filter((o) => P.inScope(o.cid));
    const by = [0, 1, 2, 3].map((e) => ops.filter((o) => o.etape === e));
    const monthStart = TODAY.slice(0, 8) + "01";
    const doneRecent = by[3].filter((o) => o.hist[o.hist.length - 1].d >= P.iso(P.addDays(P.T, -60)));
    const lists = P.ETAPES.map((l, e) => (e === 3 ? doneRecent : by[e]));
    const sums = lists.map((list) => list.reduce((s, o) => s + o.montant, 0));
    const maxSum = Math.max(1, ...sums);
    const strip = '<ol class="stages">' + P.ETAPES.map((l, e) => {
      const m = sums[e];
      return '<li class="stg-' + e + '"><span class="stg-k"><span class="mono">' + (e + 1) + "</span>" + esc(l) + '</span><span class="stg-v mono">' + lists[e].length + '</span><span class="stg-m mono">' + (m ? eurK(m) : "Aucun montant") + (e === 3 ? "<small>, 60 derniers jours</small>" : "") + '</span><span class="stg-t" aria-hidden="true"><span class="stg-f" style="width:' + (m ? Math.max(2, (m / maxSum) * 100).toFixed(1) : 0) + '%"></span></span></li>';
    }).join("") + "</ol>";
    const groups = [2, 1, 0].concat(st.opsDone ? [3] : []);
    const row = (o) => {
      const c = P.byId(o.cid);
      const late = o.etape < 3 && o.echeance < TODAY;
      return '<tr class="row-link" data-op="' + o.id + '" tabindex="0" aria-label="' + esc(o.libelle + ", " + fullName(c) + ", détail") + '"><td data-l="Opération"><b class="w5">' + esc(o.libelle) + "</b><small class=\"muted\">" + esc(P.OP_TYPES[o.type] || "") + (o.origine ? ", née d'un signal" : "") + '</small></td><td data-l="Client"><a class="who" href="#client-' + c.id + '">' + esc(fullName(c)) + "</a><small class=\"muted\">" + esc(consName(c.conseiller)) + '</small></td><td class="r mono" data-l="Montant">' + (o.montant ? eur(o.montant) : "") + '</td><td data-l="Étape">' + stepper(o.etape) + '<small class="muted stp-l">' + esc(P.ETAPES[o.etape]) + '</small></td><td class="r" data-l="Échéance"><span class="mono' + (late ? " late" : "") + '">' + esc(o.etape === 3 ? fday(o.hist[o.hist.length - 1].d) : fday(o.echeance)) + "</span><small class=\"muted\">" + esc(o.etape === 3 ? "exécutée" : rel(o.echeance)) + '</small></td><td class="r" data-l="Action">' + (o.etape < 3 ? btn(o.etape === 2 ? "Marquer exécutée" : "Étape suivante", { a: "op-next", id: o.id }, "sm" + (o.etape === 2 ? " pri" : "")) : "") + "</td></tr>";
    };
    return '<div class="page"><header class="phead"><div><h1>Opérations</h1><p class="sub">' + plural(ops.filter((o) => o.etape < 3).length, "opération en cours", "opérations en cours") + ", " + eurK(ops.filter((o) => o.etape < 3).reduce((s, o) => s + o.montant, 0)) + " en jeu.</p></div><div class=\"acts\">" + btn("Nouvelle opération", { a: "op-new" }, "pri", "plus") + "</div></header>" +
      strip +
      (ops.length ? '<div class="tbl-wrap"><table class="tbl stack ops"><thead><tr><th scope="col">Opération</th><th scope="col">Client</th><th scope="col" class="r">Montant</th><th scope="col">Étape</th><th scope="col" class="r">Échéance</th><th scope="col" class="r"><span class="sr">Action</span></th></tr></thead>' +
        groups.map((e) => { const list = by[e].slice().sort((a, b) => a.echeance < b.echeance ? -1 : 1); return '<tbody><tr class="grp-row"><th scope="rowgroup" colspan="6">' + esc(P.ETAPES[e]) + ' <span class="mono muted">' + list.length + "</span></th></tr>" + (list.length ? list.map(row).join("") : '<tr><td colspan="6" class="muted small">Aucune opération à cette étape.</td></tr>') + "</tbody>"; }).join("") +
        "</table></div>" : '<div class="empty">' + ic("kanban") + "<p>Aucune opération. Les signaux d'Aujourd'hui en proposent.</p></div>") +
      '<button type="button" class="more" data-a="ops-done">' + ic(st.opsDone ? "caret-up" : "caret-down") + (st.opsDone ? "Masquer les opérations exécutées" : "Afficher les " + plural(by[3].length, "opération exécutée", "opérations exécutées")) + "</button></div>";
  };

  Object.assign(P.A, {
    "ops-done": () => { st.opsDone = !st.opsDone; P.render(); }
  });
})();
