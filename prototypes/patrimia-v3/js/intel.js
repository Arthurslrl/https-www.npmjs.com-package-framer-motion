/* Patrimia v3 - moteur de signaux et index de recherche.
   Un signal relie un client, un fait chiffré, une échéance et une action possible.
   Chaque règle est explicite et réglable : rien n'est tiré au hasard. */
(function () {
  "use strict";
  const P = window.P;
  const PD = window.PD;
  const { S, TODAY, T, eur, eurK, pct, fdate, fday, rel, plural, norm, fullName, consName, age, addDays, addMonths, parse, iso, daysBetween } = P;

  const KINDS = {
    echeance: { label: "Échéance", plural: "Échéances", icon: "clock" },
    risque: { label: "Risque", plural: "Risques", icon: "warning" },
    opportunite: { label: "Opportunité", plural: "Opportunités", icon: "trend-up" },
    evenement: { label: "Événement", plural: "Événements", icon: "calendar-blank" }
  };
  const HORIZONS = [
    { k: "retard", label: "En retard" },
    { k: "semaine", label: "Cette semaine" },
    { k: "mois", label: "Ce mois-ci" },
    { k: "tard", label: "Plus tard" },
    { k: "examiner", label: "À examiner" }
  ];
  function horizon(s) {
    if (s.overdue) return "retard";
    if (!s.due) return "examiner";
    const d = daysBetween(TODAY, s.due);
    if (d < 0) return "retard";
    if (d <= 7) return "semaine";
    if (d <= 31) return "mois";
    return "tard";
  }
  const round = (n, step) => Math.max(step, Math.round(n / step) * step);
  const dot = (s) => String(s).replace(/[.\s]+$/, "") + ".";
  function listDocs(ds) {
    const by = {};
    ds.forEach((d) => { (by[d.txt] = by[d.txt] || []).push(d.court); });
    return ["Expiré", "Manquant", "À renouveler"].filter((k) => by[k]).map((k) => k + " : " + by[k].join(", ")).join(". ");
  }

  /* ================= Règles ================= */
  function compute() {
    const out = [];
    const st = S.settings.seuils;
    const add = (s) => { s.h = horizon(s); out.push(s); };

    P.scoped().forEach((c) => {
      const cs = P.clientState(c);
      const name = fullName(c);
      const bad = cs.ds.filter((d) => d.st === "bad");
      const warn = cs.ds.filter((d) => d.st === "warn");

      /* Conformité : documents expirés, manquants ou bientôt échus */
      if (bad.length) {
        const exps = bad.filter((d) => d.exp).map((d) => d.exp).sort();
        add({
          id: "doc-" + c.id, kind: "echeance", cid: c.id, title: "Dossier à régulariser",
          detail: dot(listDocs(bad.concat(warn))), due: exps[0] || null, overdue: true, amount: bad.length * 1e6,
          act: { label: "Envoyer au client", a: "maj-client", c: c.id },
          why: [plural(bad.length, "document expiré ou manquant", "documents expirés ou manquants") + (warn.length ? ", " + plural(warn.length, "autre à renouveler", "autres à renouveler") : "") + ".", "Les durées de validité se règlent dans Réglages."]
        });
      } else if (warn.length) {
        const first = warn.slice().sort((a, b) => a.exp < b.exp ? -1 : 1)[0];
        add({
          id: "doc-" + c.id, kind: "echeance", cid: c.id, title: warn.length > 1 ? plural(warn.length, "document à renouveler", "documents à renouveler") : first.court + " à renouveler",
          detail: dot(warn.map((d) => d.court + " valable jusqu'au " + fday(d.exp)).join(", ")), due: first.exp, amount: warn.length,
          act: { label: "Envoyer au client", a: "maj-client", c: c.id },
          why: ["Alerte déclenchée " + S.settings.alerte + " jours avant l'échéance (Réglages)."]
        });
      }

      /* Liquidités au-delà de l'épargne de précaution */
      const liq = P.liquidites(c);
      const mensuel = c.revenus / 12;
      if (mensuel > 0 && liq >= st.liqMin && liq / mensuel > st.liqMois) {
        const garde = Math.round(mensuel * 6);
        const exces = liq - garde;
        add({
          id: "liq-" + c.id, kind: "opportunite", cid: c.id, title: "Liquidités au-delà de l'épargne de précaution",
          detail: eur(liq) + " sur livrets et comptes, soit " + Math.round(liq / mensuel) + " mois de revenus.", due: null, amount: exces,
          act: { label: "Préparer un placement", a: "op-new", c: c.id, type: "placement", montant: round(exces, 5000), support: "av", liq: 1 },
          why: ["Seuil : plus de " + st.liqMois + " mois de revenus et au moins " + eurK(st.liqMin) + ".", "En gardant 6 mois de revenus (" + eur(garde) + "), " + eur(exces) + " pourraient être placés."]
        });
      }

      /* Concentration sur un établissement */
      const pe = P.parEtab(c);
      const top = pe.list[0];
      if (top && top.p > st.concPart && top.m > st.concMin) {
        const assureur = c.actifs.some((a) => a.etab === top.k && (a.type === "av" || a.type === "per"));
        add({
          id: "conc-" + c.id, kind: "risque", cid: c.id, title: "Concentration chez " + top.k,
          detail: pct(top.p) + " des avoirs financiers (" + eur(top.m) + ") chez un seul établissement.", due: null, amount: top.m,
          act: { label: "Préparer un arbitrage", a: "op-new", c: c.id, type: "arbitrage", montant: round(top.m - pe.tot / 3, 10000) },
          why: ["Seuil : plus de " + pct(st.concPart) + " des avoirs financiers et plus de " + eurK(st.concMin) + " sur un même établissement."].concat(assureur ? ["La garantie des assurances de personnes est plafonnée à 70 000 € par assuré et par assureur."] : [])
        });
      }

      /* 70 ans : bascule de fiscalité des versements en assurance-vie */
      const b = parse(c.naissance);
      const b70 = new Date(b.getFullYear() + 70, b.getMonth(), b.getDate());
      const j70 = Math.round((b70 - T) / 86400000);
      const av = c.actifs.filter((a) => a.type === "av" && a.montant > 0);
      if (av.length && j70 > 0 && j70 <= 548) {
        add({
          id: "a70-" + c.id, kind: "evenement", cid: c.id, title: "70 ans le " + fdate(iso(b70)),
          detail: "Les versements en assurance-vie faits avant cette date restent sous le régime de l'article 990 I.", due: iso(addMonths(b70, -6)), amount: P.sumOf(av),
          act: { label: "Préparer un versement", a: "op-new", c: c.id, type: "versement", montant: 0, support: "av" },
          why: ["Avant 70 ans : abattement de 152 500 € par bénéficiaire (article 990 I).", "Après 70 ans : abattement global de 30 500 € sur les primes (article 757 B)."]
        });
      }

      /* Clause bénéficiaire après un divorce ou un veuvage */
      if (av.length && /Divorc|Veu/.test(c.situation)) {
        add({
          id: "clause-" + c.id, kind: "risque", cid: c.id, title: "Clause bénéficiaire à relire",
          detail: "Situation : " + c.situation.toLowerCase() + ". " + plural(av.length, "contrat", "contrats") + " d'assurance-vie, " + eur(P.sumOf(av)) + ".", due: null, amount: P.sumOf(av),
          act: { label: "Marquer vérifiée", a: "sig-done", id: "clause-" + c.id },
          why: ["Une clause standard « mon conjoint » ne désigne plus la bonne personne après un divorce ou un décès."]
        });
      }

      /* Transmission */
      const net = P.actifNet(c);
      const donation = S.ops.some((o) => o.cid === c.id && o.type === "donation" && o.etape < 3);
      if (net >= st.transNet && c.enfants > 0 && age(c) >= 60 && !donation) {
        add({
          id: "trans-" + c.id, kind: "opportunite", cid: c.id, title: "Transmission à préparer",
          detail: "Patrimoine net de " + eurK(net) + ", " + plural(c.enfants, "enfant") + ".", due: null, amount: net,
          act: { label: "Préparer une donation", a: "op-new", c: c.id, type: "donation", montant: round(Math.min(100000 * c.enfants, net * 0.2), 10000) },
          why: ["Abattement de 100 000 € par parent et par enfant, renouvelable tous les 15 ans.", "Seuil : patrimoine net d'au moins " + eurK(st.transNet) + ", client de 60 ans ou plus."]
        });
      }

      /* Relation : bilan annuel dépassé, rendez-vous proche, informations nouvelles */
      const last = P.dernierContact(c);
      const planned = S.rdv[c.id] && S.rdv[c.id].date >= TODAY ? S.rdv[c.id] : null;
      if (last && daysBetween(last, TODAY) >= st.bilanJours && !planned) {
        add({
          id: "bilan-" + c.id, kind: "evenement", cid: c.id, title: "Bilan annuel dépassé",
          detail: "Dernier rendez-vous le " + fdate(last) + ", " + rel(last) + ".", due: iso(addDays(parse(last), st.bilanJours)), amount: net,
          act: { label: "Planifier le bilan", a: "rdv-plan", c: c.id },
          why: ["Seuil : un rendez-vous au moins tous les " + st.bilanJours + " jours."]
        });
      }
      if (planned && daysBetween(TODAY, planned.date) <= 7) {
        add({
          id: "rdv-" + c.id + "-" + planned.date, kind: "evenement", cid: c.id, title: "Rendez-vous " + rel(planned.date),
          detail: dot(planned.objet + ", " + P.flong(planned.date)), due: planned.date, amount: net,
          act: { label: "Préparer le rendez-vous", a: "brief", c: c.id },
          why: ["La fiche de préparation rassemble chiffres, documents à faire signer et sujets ouverts."]
        });
      }
      if (PD.reperes[c.id] && !S.collected[c.id]) {
        const r = PD.reperes[c.id];
        add({
          id: "ia-" + c.id, kind: "evenement", cid: c.id, title: "Informations nouvelles dans les mails",
          detail: dot(r.charAt(0).toUpperCase() + r.slice(1)), due: TODAY, amount: 1,
          act: { label: "Lire avec l'IA", a: "collecte", c: c.id },
          why: [plural(c.mails.length, "mail relié", "mails reliés") + " et " + plural(c.fichiers.length, "fichier") + " depuis la dernière mise à jour du dossier.", "Rien n'est modifié sans votre validation."]
        });
      }
    });

    /* Opérations dont l'échéance approche */
    S.ops.filter((o) => o.etape < 3 && P.inScope(o.cid) && daysBetween(TODAY, o.echeance) <= 10).forEach((o) => {
      const c = P.byId(o.cid);
      add({
        id: "op-" + o.id + "-" + o.etape, kind: "echeance", cid: c.id, title: o.libelle,
        detail: "Étape : " + P.ETAPES[o.etape].toLowerCase() + (o.montant ? ", " + eur(o.montant) : "") + ".", due: o.echeance, amount: o.montant,
        act: { label: o.etape === 2 ? "Marquer exécutée" : "Étape suivante", a: "op-next", id: o.id },
        why: ["Échéance fixée le " + fdate(o.echeance) + " à l'ouverture de l'opération."]
      });
    });

    /* Cabinet : relances, appels, documents signés */
    const dues = P.relancesDues();
    if (dues.length) add({
      id: "rel-" + TODAY, kind: "echeance", cid: null, title: plural(dues.length, "relance à envoyer", "relances à envoyer"),
      detail: dues.map((x) => fullName(P.byId(x.it.cid))).join(", ") + ".", due: TODAY, amount: dues.length,
      act: { label: "Envoyer les relances", a: "relancer-dues" },
      why: ["Cadence : J+" + S.settings.relances.join(", J+") + " après l'envoi, tant que rien n'est signé."]
    });
    P.appelsDus().forEach(({ it }) => {
      const c = P.byId(it.cid);
      add({
        id: "appel-" + c.id, kind: "echeance", cid: c.id, title: "Appeler le client",
        detail: plural(it.relances.length, "relance", "relances") + " sans signature depuis l'envoi du " + dot(fday(it.envoye)) + " " + c.tel + ".", due: it.relances[it.relances.length - 1] || it.envoye, overdue: true, amount: 2e6,
        act: { label: "Noter l'appel", a: "note", c: c.id, type: "Appel" },
        why: ["Après la dernière relance automatique, l'appel du conseiller prend le relais."]
      });
    });
    const signes = [];
    S.campagnes.forEach((k) => k.items.forEach((it) => { if (it.statut === "signe" && P.inScope(it.cid)) signes.push(it); }));
    if (signes.length) add({
      id: "classer-" + TODAY, kind: "echeance", cid: null, title: plural(signes.length, "dossier signé à classer", "dossiers signés à classer"),
      detail: signes.map((it) => fullName(P.byId(it.cid))).join(", ") + ".", due: TODAY, amount: 3e6,
      act: { label: "Tout classer", a: "classer-tout" },
      why: ["Classer recalcule les échéances de chaque document."]
    });

    return out.filter((s) => visible(s.id));
  }

  function visible(id) {
    const x = S.sig[id];
    if (!x) return true;
    if (x.etat === "reporte") return x.jusqu <= TODAY;
    return false;
  }
  const ORDER = { retard: 0, semaine: 1, mois: 2, tard: 3, examiner: 4 };
  function all() {
    const list = compute();
    return list.sort((a, b) => ORDER[a.h] - ORDER[b.h] || (a.due && b.due ? (a.due < b.due ? -1 : a.due > b.due ? 1 : 0) : 0) || (b.amount || 0) - (a.amount || 0));
  }
  const ofClient = (cid) => all().filter((s) => s.cid === cid);
  function counts(list) {
    const n = { total: list.length, urgent: 0 };
    Object.keys(KINDS).forEach((k) => (n[k] = 0));
    list.forEach((s) => { n[s.kind]++; if (s.h === "retard" || s.h === "semaine") n.urgent++; });
    return n;
  }
  function snooze(id, jours, titre) { S.sig[id] = { etat: "reporte", jusqu: iso(addDays(T, jours)), d: TODAY }; P.log("Signal reporté", cidOf(id), titre + " : " + plural(jours, "jour") ); }
  function dismiss(id, motif, titre) { S.sig[id] = { etat: "ecarte", motif, d: TODAY }; P.log("Signal écarté", cidOf(id), titre + " : " + motif); }
  function done(id, titre) { S.sig[id] = { etat: "fait", d: TODAY }; P.log("Point vérifié", cidOf(id), titre); }
  function cidOf(id) { const m = id.match(/c\d\d/); return m ? m[0] : null; }
  const find = (id) => all().find((s) => s.id === id);

  /* ================= Index de recherche ================= */
  const PAGES = [
    ["Aujourd'hui", "#aujourdhui", "Signaux, agenda, cabinet"], ["Clients", "#clients", "Foyers suivis"], ["Patrimoine", "#patrimoine", "Vue consolidée du cabinet"],
    ["Échéancier", "#conformite", "Conformité, documents à renouveler"], ["Tableau de conformité", "#conformite-tableau", "Clients et documents"], ["Campagnes", "#conformite-campagnes", "Envois et relances"],
    ["Journal", "#conformite-journal", "Traces horodatées"], ["Opérations", "#operations", "Placements, arbitrages, donations"], ["Documents", "#documents", "Bibliothèque"],
    ["Lecture IA d'un document", "#documents-lecture", "Relevé, facture, pièce d'identité"], ["Réglages", "#reglages", "Règles, relances, connexions"]
  ];
  const ACTIONS = [
    ["Nouvelle opération", { a: "op-new" }, "plus"], ["Nouvelle campagne", { go: "#campagne-nouvelle" }, "paper-plane-tilt"],
    ["Envoyer les relances dues", { a: "relancer-dues" }, "envelope-simple"], ["Classer les documents signés", { a: "classer-tout" }, "tray-arrow-down"],
    ["Lire un document avec l'IA", { go: "#documents-lecture" }, "image"], ["Copier le journal de conformité", { a: "copy-journal" }, "copy"],
    ["Réinitialiser la démo", { a: "reset" }, "arrow-counter-clockwise"]
  ];
  function clientActions(c) {
    const cs = P.clientState(c);
    const name = fullName(c);
    const list = [
      ["Ouvrir la fiche de " + name, { go: "#client-" + c.id }, "arrow-right"],
      ["Préparer une opération pour " + name, { a: "op-new", c: c.id }, "plus"],
      ["Noter un échange avec " + name, { a: "note", c: c.id }, "note-pencil"],
      ["Planifier un rendez-vous avec " + name, { a: "rdv-plan", c: c.id }, "calendar-blank"]
    ];
    if (cs.n.bad || cs.n.warn) list.splice(1, 0, ["Envoyer les documents à " + name, { a: "maj-client", c: c.id }, "paper-plane-tilt"]);
    if (c.mails.length || c.fichiers.length) list.push(["Lire le dossier de " + name + " avec l'IA", { a: "collecte", c: c.id }, "files"]);
    list.push(["Voir l'espace client de " + name, { go: "#espace-" + c.id }, "device-mobile"]);
    return list;
  }

  function buildIndex() {
    const idx = [];
    const push = (grp, label, sub, kw, target, icon) => idx.push({ grp, label, sub, kw: norm(label + " " + (sub || "") + " " + (kw || "")), target, icon });
    ACTIONS.forEach((x) => push("Actions", x[0], "", "", x[1], x[2]));
    PAGES.forEach((x) => push("Pages", x[0], x[2], "", { go: x[1] }, "arrow-right"));
    P.scoped().forEach((c) => {
      push("Clients", fullName(c), c.ville + ", " + consName(c.conseiller) + ", " + eurK(P.actifNet(c)), c.profession + " " + c.situation + " " + c.email, { go: "#client-" + c.id, c: c.id }, "user");
      c.actifs.forEach((a) => push("Patrimoine", a.libelle, fullName(c) + ", " + eur(a.montant), P.AT(a.type).label + " " + a.etab, { go: "#client-" + c.id + "-patrimoine" }, "coins"));
      P.docsOf(c).forEach((d) => { if (d.st !== "none") push("Documents", d.label, fullName(c) + ", " + d.txt.toLowerCase(), d.court, { a: "doc", c: c.id, d: d.key }, "file-text"); });
      c.mails.forEach((m) => push("Documents", m.objet, "Mail de " + fullName(c) + ", " + fdate(m.date), m.pj.join(" "), { a: "mail", c: c.id, m: m.id }, "envelope-simple"));
      c.fichiers.forEach((f) => push("Documents", f.nom, "Dossier de " + fullName(c), "", { a: "file", c: c.id, f: f.nom }, "file-pdf"));
    });
    S.ops.filter((o) => P.inScope(o.cid)).forEach((o) => push("Opérations", o.libelle, fullName(P.byId(o.cid)) + ", " + P.ETAPES[o.etape].toLowerCase() + (o.montant ? ", " + eurK(o.montant) : ""), P.OP_TYPES[o.type], { a: "op", id: o.id }, "kanban"));
    all().forEach((s) => push("Signaux", s.title, (s.cid ? fullName(P.byId(s.cid)) + ", " : "") + KINDS[s.kind].label.toLowerCase(), s.detail, { a: "sig-open", id: s.id }, KINDS[s.kind].icon));
    return idx;
  }

  /* Filtres chiffrés : « > 1 M », « < 300k », « encours > 500k » */
  function parseAmount(q) {
    const m = norm(q).match(/(encours|net|patrimoine)?\s*([<>])\s*(\d+(?:[.,]\d+)?)\s*(m|k)?/);
    if (!m) return null;
    let v = Number(m[3].replace(",", "."));
    if (m[4] === "m") v *= 1e6; else if (m[4] === "k") v *= 1e3; else if (v < 1000) v *= 1e3;
    return { champ: m[1] === "encours" ? "encours" : "net", op: m[2], v };
  }
  const amountMatch = (c, f) => { const x = f.champ === "encours" ? P.encours(c) : P.actifNet(c); return f.op === ">" ? x > f.v : x < f.v; };

  function search(q) {
    const groups = [];
    const qn = norm(q).trim();
    if (!qn) return null;
    const am = parseAmount(qn);
    if (am) {
      const list = P.scoped().filter((c) => amountMatch(c, am));
      groups.push({ grp: "Filtre", items: [{ label: "Clients avec " + (am.champ === "encours" ? "un encours" : "un patrimoine net") + " " + (am.op === ">" ? "supérieur" : "inférieur") + " à " + eurK(am.v), sub: plural(list.length, "client"), target: { a: "clients-filtre", f: am.champ + am.op + am.v }, icon: "funnel" }].concat(list.slice(0, 6).map((c) => ({ label: fullName(c), sub: eurK(am.champ === "encours" ? P.encours(c) : P.actifNet(c)), target: { go: "#client-" + c.id }, icon: "user" }))) });
      return groups;
    }
    const toks = qn.split(/\s+/);
    const idx = buildIndex();
    const hits = idx.filter((e) => toks.every((t) => e.kw.includes(t)));
    const score = (e) => (norm(e.label).startsWith(toks[0]) ? 0 : norm(e.label).includes(" " + toks[0]) ? 1 : 2);
    const clients = hits.filter((e) => e.grp === "Clients");
    if (clients.length && clients.length <= 2) {
      const c = P.byId(clients[0].target.c);
      groups.push({ grp: "Agir pour " + fullName(c), items: clientActions(c).map((x) => ({ label: x[0], sub: "", target: x[1], icon: x[2] })) });
    }
    ["Clients", "Actions", "Signaux", "Opérations", "Patrimoine", "Documents", "Pages"].forEach((g) => {
      const items = hits.filter((e) => e.grp === g).sort((a, b) => score(a) - score(b)).slice(0, g === "Patrimoine" || g === "Documents" ? 5 : 6);
      if (items.length) groups.push({ grp: g, items });
    });
    return groups;
  }
  function suggestions() {
    const sig = all().filter((s) => s.h === "retard" || s.h === "semaine").slice(0, 4);
    const seen = Object.keys(S.seen || {}).sort((a, b) => S.seen[b] - S.seen[a]).slice(0, 4).map(P.byId).filter(Boolean).filter((c) => P.inScope(c.id));
    const g = [];
    if (sig.length) g.push({ grp: "À traiter", items: sig.map((s) => ({ label: s.title, sub: s.cid ? fullName(P.byId(s.cid)) : "Cabinet", target: { a: "sig-open", id: s.id }, icon: KINDS[s.kind].icon })) });
    if (seen.length) g.push({ grp: "Consultés récemment", items: seen.map((c) => ({ label: fullName(c), sub: c.ville, target: { go: "#client-" + c.id }, icon: "user" })) });
    g.push({ grp: "Actions", items: ACTIONS.slice(0, 4).map((x) => ({ label: x[0], sub: "", target: x[1], icon: x[2] })) });
    return g;
  }

  Object.assign(P, { KINDS, HORIZONS, signals: { all, ofClient, counts, snooze, dismiss, done, find, horizon }, search, suggestions, parseAmount, amountMatch });
})();
