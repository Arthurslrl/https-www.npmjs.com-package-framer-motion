/* Patrimia v3 - composants d'interface : icônes, statuts, graphiques, dialogues,
   panneau contextuel, palette de commandes, menus, bulles d'aide. */
(function () {
  "use strict";
  const P = window.P;
  const { esc, eur, eurK, pct, plural } = P;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const onReady = (fn) => { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn); else fn(); };

  /* ================= Icônes et statuts ================= */
  const ic = (n, cls) => '<svg class="i' + (cls ? " " + cls : "") + '" viewBox="0 0 256 256" aria-hidden="true" fill="currentColor" focusable="false">' + (window.PICONS[n] || window.PICONS.circle) + "</svg>";
  // Glyphes de statut : la forme porte le sens, la couleur ne sert qu'à ce qui demande une action
  const GLYPH = {
    bad: '<circle cx="8" cy="8" r="5" fill="currentColor"/>',
    warn: '<circle cx="8" cy="8" r="4.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 3.4a4.6 4.6 0 0 1 0 9.2z" fill="currentColor"/>',
    wait: '<circle cx="8" cy="8" r="4.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2.2 1.9"/>',
    ok: '<path d="M3.8 8.4l2.7 2.6 5.7-6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    none: '<circle cx="8" cy="8" r="1.6" fill="currentColor"/>'
  };
  const glyph = (st) => '<svg class="g g-' + st + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' + (GLYPH[st] || GLYPH.none) + "</svg>";
  const status = (st, txt) => '<span class="st st-' + st + '">' + glyph(st) + "<span>" + esc(txt) + "</span></span>";
  const ST_LABEL = { bad: "Expiré ou manquant", warn: "À renouveler", wait: "Chez le client", ok: "À jour", none: "Non requis" };
  const legend = () => '<div class="legend" aria-label="Légende des statuts">' + ["bad", "warn", "wait", "ok", "none"].map((k) => status(k, ST_LABEL[k])).join("") + "</div>";
  const kindTag = (kind) => { const k = P.KINDS[kind]; return '<span class="kind kind-' + kind + '">' + ic(k.icon) + "<span>" + k.label + "</span></span>"; };
  const av = (c) => '<span class="av" aria-hidden="true">' + esc(P.initials(c)) + "</span>";
  const consTag = (id) => { const a = P.cons(id); return '<span class="cons" title="' + esc(a.prenom + " " + a.nom) + '"><span class="av sm" aria-hidden="true">' + esc(a.ini) + "</span><span>" + esc(a.prenom) + "</span></span>"; };

  /* Boutons d'action génériques : data-a + attributs de données */
  function attrs(o) {
    if (!o) return "";
    return Object.keys(o).filter((k) => k !== "label").map((k) => (k === "a" ? 'data-a="' : 'data-' + k + '="') + esc(o[k]) + '"').join(" ");
  }
  const btn = (label, o, cls, icon) => '<button type="button" class="btn' + (cls ? " " + cls : "") + '" ' + attrs(o) + ">" + (icon ? ic(icon) : "") + "<span>" + esc(label) + "</span></button>";

  /* ================= Graphiques ================= */
  /* Liste de barres horizontales : une seule encre, libellé et valeur écrits */
  function barList(rows, o) {
    o = o || {};
    const max = Math.max(1, ...rows.map((r) => r.value));
    return '<div class="bars' + (o.compact ? " compact" : "") + '">' + rows.map((r) => {
      const w = Math.max(0.6, (r.value / max) * 100);
      const inner = '<span class="bar-l">' + esc(r.label) + (r.sub ? '<small>' + esc(r.sub) + "</small>" : "") + '</span><span class="bar-t" aria-hidden="true"><span class="bar-f' + (r.hot ? " hot" : "") + '" style="width:' + w.toFixed(2) + '%"></span></span><span class="bar-v mono">' + esc(r.fmt || eurK(r.value)) + '</span><span class="bar-p mono">' + (r.share !== undefined ? esc(pct(r.share)) : "") + "</span>";
      const tip = ' data-tip="' + esc(r.label + " : " + (r.fmtLong || eur(r.value)) + (r.share !== undefined ? ", " + pct(r.share) : "")) + '"';
      if (r.href) return '<a class="bar-row' + (r.on ? " on" : "") + '" href="' + esc(r.href) + '"' + tip + ">" + inner + "</a>";
      if (r.act) return '<button type="button" class="bar-row' + (r.on ? " on" : "") + '" ' + attrs(r.act) + ' aria-pressed="' + (!!r.on) + '"' + tip + ">" + inner + "</button>";
      return '<div class="bar-row"' + tip + ">" + inner + "</div>";
    }).join("") + "</div>";
  }
  /* Colonnes (échéancier) : une encre, la colonne en retard seule en vermillon, valeurs écrites */
  function colChart(cols, o) {
    o = o || {};
    const max = Math.max(1, ...cols.map((c) => c.value));
    return '<div class="cc" role="group" aria-label="' + esc(o.label || "Graphique") + '"><div class="cc-plot">' + cols.map((c) => {
      const h = c.value ? Math.max(3, (c.value / max) * 100) : 0;
      return '<button type="button" class="cc-col' + (c.on ? " on" : "") + (c.hot ? " hot" : "") + '" ' + attrs(c.act) + ' aria-pressed="' + (!!c.on) + '" aria-label="' + esc(c.aria) + '" data-tip="' + esc(c.tip || c.aria) + '"><span class="cc-l">' + esc(c.label) + '</span> <span class="cc-v mono">' + (c.value || "") + '</span><span class="cc-w"><span class="cc-bar" style="height:' + h.toFixed(1) + '%"></span></span></button>';
    }).join("") + "</div></div>";
  }
  /* Avancement d'une campagne : étapes ordonnées, une seule teinte en paliers */
  function progress(n) {
    const tot = n.total || 1;
    const seg = [["classe", "Classés", n.classe], ["signe", "Signés, à classer", n.signe], ["ouvert", "Lien ouvert", n.ouvert], ["attente", "Sans réponse", n.attente]];
    return '<div class="prog" role="img" aria-label="' + esc(seg.map((s) => s[1] + " : " + s[2]).join(", ") + " sur " + n.total) + '">' + seg.map((s) => s[2] ? '<span class="p-' + s[0] + '" style="width:' + ((s[2] / tot) * 100).toFixed(2) + '%"></span>' : "").join("") + "</div>" +
      '<dl class="prog-lg">' + seg.map((s) => '<div><dt><span class="sw p-' + s[0] + '" aria-hidden="true"></span>' + s[1] + '</dt><dd class="mono">' + s[2] + "</dd></div>").join("") + "</dl>";
  }
  /* Étapes d'une opération */
  const stepper = (e) => '<span class="stepper" role="img" aria-label="Étape ' + (e + 1) + " sur 4 : " + esc(P.ETAPES[e]) + '">' + [0, 1, 2, 3].map((i) => '<span class="' + (i <= e ? "on" : "") + '"></span>').join("") + "</span>";

  /* ================= Bulles d'aide (graphiques) ================= */
  const tip = () => $("#tip");
  document.addEventListener("pointerover", (e) => {
    const t = e.target.closest && e.target.closest("[data-tip]");
    const el = tip(); if (!el) return;
    if (!t || e.pointerType === "touch") { el.hidden = true; return; }
    el.textContent = t.dataset.tip; el.hidden = false;
    const r = t.getBoundingClientRect(); const w = el.offsetWidth;
    el.style.left = Math.min(window.innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2)) + "px";
    el.style.top = Math.max(8, r.top - el.offsetHeight - 8) + "px";
  });
  document.addEventListener("scroll", () => { const el = tip(); if (el) el.hidden = true; }, true);

  /* ================= Dialogue ================= */
  let dlgReturn = null;
  function openDlg(title, body, foot, o) {
    const d = $("#dlg");
    dlgReturn = document.activeElement;
    d.className = o && o.wide ? "wide" : "";
    d.innerHTML = '<div class="dlg-in"><div class="dlg-h"><h2 id="dlg-t">' + esc(title) + '</h2><button type="button" class="btn ghost ico" data-a="dlg-close" aria-label="Fermer">' + ic("x") + '</button></div><div class="dlg-b">' + body + '</div><div class="dlg-f">' + (foot || btn("Fermer", { a: "dlg-close" })) + "</div></div>";
    d.setAttribute("aria-labelledby", "dlg-t");
    if (!d.open) d.showModal();
    const f = d.querySelector("[autofocus], .dlg-b input:not([type=checkbox]):not([type=radio]), .dlg-b select, .dlg-b textarea");
    if (f) f.focus();
  }
  function closeDlg() { const d = $("#dlg"); if (d.open) d.close(); }
  onReady(() => {
    const d = $("#dlg");
    d.addEventListener("close", () => { if (dlgReturn && document.contains(dlgReturn)) dlgReturn.focus(); dlgReturn = null; });
    d.addEventListener("click", (e) => { if (e.target === d) closeDlg(); });
  });

  /* ================= Message bref ================= */
  function toast(msg, undo) {
    const t = $("#toast");
    t.innerHTML = ic("check") + "<span>" + esc(msg) + "</span>" + (undo ? '<button type="button" class="lnk" data-a="' + esc(undo) + '">Annuler</button>' : "");
    t.classList.add("on");
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), undo ? 6000 : 3000);
  }

  /* ================= Panneau contextuel ================= */
  const panel = { open: false, type: null, id: null, ret: null };
  function openPanel(type, id, trigger) {
    const was = panel.open;
    Object.assign(panel, { open: true, type, id });
    if (!was) panel.ret = trigger || document.activeElement;
    renderPanel(true);
  }
  function renderPanel(focus) {
    const el = $("#panel");
    if (!panel.open) return;
    const view = P.PANELS[panel.type];
    const out = view ? view(panel.id) : null;
    if (!out) { closePanel(); return; }
    el.innerHTML = '<div class="pn-h"><div class="pn-t"><span class="pn-k">' + esc(out.kicker || "") + '</span><h2 id="pn-title" tabindex="-1">' + esc(out.title) + '</h2></div><button type="button" class="btn ghost ico" data-a="panel-close" aria-label="Fermer le panneau">' + ic("x") + '</button></div><div class="pn-b">' + out.body + "</div>" + (out.foot ? '<div class="pn-f">' + out.foot + "</div>" : "");
    el.classList.add("on"); el.setAttribute("aria-hidden", "false"); el.removeAttribute("inert");
    document.body.classList.add("has-panel");
    $("#scrim").classList.add("on");
    if (focus) { const h = $("#pn-title"); if (h) h.focus({ preventScroll: true }); }
  }
  function closePanel() {
    const el = $("#panel");
    panel.open = false; panel.type = null; panel.id = null;
    el.classList.remove("on"); el.setAttribute("aria-hidden", "true"); el.setAttribute("inert", "");
    document.body.classList.remove("has-panel");
    $("#scrim").classList.remove("on");
    if (panel.ret && document.contains(panel.ret)) panel.ret.focus({ preventScroll: true });
    panel.ret = null;
  }

  /* ================= Menu contextuel ================= */
  let menuFor = null;
  function openMenu(trigger, items) {
    const m = $("#menu");
    menuFor = trigger;
    m.innerHTML = items.map((it) => it === "-" ? '<hr>' : '<button type="button" role="menuitem" class="mi" ' + attrs(it) + ">" + (it.icon ? ic(it.icon) : "") + "<span>" + esc(it.label) + "</span></button>").join("");
    m.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    const r = trigger.getBoundingClientRect();
    const w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = Math.min(window.innerWidth - w - 8, Math.max(8, r.right - w)) + "px";
    m.style.top = (r.bottom + h + 8 > window.innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + "px";
    const f = m.querySelector(".mi"); if (f) f.focus();
  }
  function closeMenu(refocus) {
    const m = $("#menu"); if (m.hidden) return;
    m.hidden = true;
    if (menuFor) { menuFor.setAttribute("aria-expanded", "false"); if (refocus && document.contains(menuFor)) menuFor.focus(); }
    menuFor = null;
  }
  document.addEventListener("keydown", (e) => {
    const m = $("#menu"); if (!m || m.hidden) return;
    const items = $$(".mi", m); const i = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); (items[i + 1] || items[0]).focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); (items[i - 1] || items[items.length - 1]).focus(); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeMenu(true); }
    else if (e.key === "Tab") closeMenu(false);
  }, true);
  document.addEventListener("pointerdown", (e) => { const m = $("#menu"); if (m && !m.hidden && !m.contains(e.target) && e.target !== menuFor && !(menuFor && menuFor.contains(e.target))) closeMenu(false); });

  /* ================= Palette de commandes ================= */
  const cmd = { q: "", sel: 0, flat: [] };
  function openCmd(q) {
    const d = $("#cmdk");
    cmd.q = q || ""; cmd.sel = 0;
    d.innerHTML = '<div class="cmdk-box"><div class="cmdk-top">' + ic("magnifying-glass") + '<label class="sr" for="cmdk-in">Rechercher ou agir</label><input id="cmdk-in" type="text" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-autocomplete="list" placeholder="Client, support, document, action… ou « > 1 M »" value="' + esc(cmd.q) + '"><kbd>Échap</kbd></div><div id="cmdk-list" class="cmdk-list" role="listbox" aria-label="Résultats"></div><div class="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> naviguer</span><span><kbd>Entrée</kbd> ouvrir</span><span>Astuce : « encours > 500k »</span></div></div>';
    if (!d.open) d.showModal();
    const inp = $("#cmdk-in");
    inp.focus(); inp.setSelectionRange(cmd.q.length, cmd.q.length);
    drawCmd();
  }
  function drawCmd() {
    const list = $("#cmdk-list"); if (!list) return;
    const groups = P.search(cmd.q) || P.suggestions();
    cmd.flat = [];
    if (!groups.length) { list.innerHTML = '<p class="cmdk-empty">Aucun résultat pour « ' + esc(cmd.q) + ' ». Essayez un nom, une ville, un type de support ou un montant.</p>'; $("#cmdk-in").removeAttribute("aria-activedescendant"); return; }
    list.innerHTML = groups.map((g) => '<div class="cmdk-g" role="group" aria-label="' + esc(g.grp) + '"><div class="cmdk-gl" aria-hidden="true">' + esc(g.grp) + "</div>" + g.items.map((it) => {
      const i = cmd.flat.push(it) - 1;
      return '<div class="cmdk-it" role="option" id="ck-' + i + '" data-i="' + i + '" aria-selected="' + (i === cmd.sel) + '">' + ic(it.icon || "arrow-right") + '<span class="ck-l">' + esc(it.label) + "</span>" + (it.sub ? '<span class="ck-s">' + esc(it.sub) + "</span>" : "") + "</div>";
    }).join("") + "</div>").join("");
    cmd.sel = Math.min(cmd.sel, cmd.flat.length - 1);
    syncCmd();
  }
  function syncCmd() {
    $$(".cmdk-it").forEach((el) => el.setAttribute("aria-selected", String(Number(el.dataset.i) === cmd.sel)));
    const cur = $("#ck-" + cmd.sel);
    $("#cmdk-in").setAttribute("aria-activedescendant", cur ? cur.id : "");
    if (cur) cur.scrollIntoView({ block: "nearest" });
  }
  function closeCmd() { const d = $("#cmdk"); if (d.open) d.close(); }
  function runCmd(i) {
    const it = cmd.flat[i]; if (!it) return;
    closeCmd();
    P.go(it.target);
  }
  onReady(() => {
    const d = $("#cmdk");
    d.addEventListener("input", (e) => { if (e.target.id === "cmdk-in") { cmd.q = e.target.value; cmd.sel = 0; drawCmd(); } });
    d.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); cmd.sel = (cmd.sel + 1) % Math.max(1, cmd.flat.length); syncCmd(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); cmd.sel = (cmd.sel - 1 + cmd.flat.length) % Math.max(1, cmd.flat.length); syncCmd(); }
      else if (e.key === "Enter") { e.preventDefault(); runCmd(cmd.sel); }
    });
    d.addEventListener("click", (e) => { if (e.target === d) { closeCmd(); return; } const it = e.target.closest(".cmdk-it"); if (it) runCmd(Number(it.dataset.i)); });
    d.addEventListener("pointermove", (e) => { const it = e.target.closest(".cmdk-it"); if (it && Number(it.dataset.i) !== cmd.sel) { cmd.sel = Number(it.dataset.i); syncCmd(); } });
  });

  P.UI = { $, $$, ic, glyph, status, ST_LABEL, legend, kindTag, av, consTag, attrs, btn, barList, colChart, progress, stepper, openDlg, closeDlg, toast, panel, openPanel, renderPanel, closePanel, openMenu, closeMenu, openCmd, closeCmd };
  P.PANELS = {};
  P.V = {};
  P.A = {};
})();
