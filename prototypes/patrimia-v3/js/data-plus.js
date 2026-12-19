/* Patrimia v3 - compléments fictifs : foyers, objectifs, rendez-vous, opérations.
   Comme data.js, tout est inventé et daté par rapport au jour d'ouverture. */
(function () {
  "use strict";
  const PD = window.PD;
  const { iso, addDays, addMonths, today } = PD;
  const T = today();
  const d = (n) => iso(addDays(T, n));
  // Jour ouvré : jamais un samedi, un dimanche, le 25 décembre ou le 1er janvier
  const bd = (n) => { let x = addDays(T, n); const off = (y) => y.getDay() === 0 || y.getDay() === 6 || (y.getMonth() === 11 && y.getDate() === 25) || (y.getMonth() === 0 && y.getDate() === 1); while (off(x)) x = addDays(x, 1); return iso(x); };

  /* ---------- Foyers : conjoint (prénom, naissance, nom s'il diffère) ---------- */
  const conjoints = {
    c01: ["Laurent", "1969-09-02"], c03: ["Julien", "1977-01-18", "Morel"], c04: ["Claire", "1986-05-27"], c06: ["Monique", "1960-11-04"],
    c07: ["Sophie", "1962-03-30"], c09: ["Anne", "1976-07-12"], c10: ["Gérard", "1946-02-21"], c11: ["Mathieu", "1983-10-09", "Girard"],
    c12: ["Leïla", "1980-04-15"], c13: ["Philippe", "1963-12-01"], c14: ["Danielle", "1957-06-08"], c15: ["Romain", "1982-08-19"],
    c17: ["Olivier", "1971-02-25"], c18: ["Hélène", "1952-09-17"], c19: ["Thomas", "1988-03-06", "Roussel"], c20: ["Aurélie", "1979-11-23"],
    c22: ["Sandrine", "1971-05-14"]
  };
  const prenomsEnfants = ["Léa", "Hugo", "Chloé", "Lucas", "Inès", "Paul", "Manon", "Arthur", "Zoé", "Louis", "Jade", "Nathan"];

  /* ---------- Objectifs patrimoniaux déclarés ---------- */
  const objectifs = {
    c01: ["Préparer la cession de l'officine", "Compléter la retraite"],
    c02: ["Transmettre aux enfants", "Revenus complémentaires"],
    c03: ["Financer les études de sa fille", "Épargne de précaution"],
    c04: ["Réduire la fiscalité", "Constituer un capital"],
    c05: ["Compléter la retraite", "Protéger les enfants"],
    c06: ["Transmettre l'entreprise", "Protéger le conjoint"],
    c07: ["Revenus à la retraite", "Transmettre aux enfants"],
    c08: ["Acheter la résidence principale"],
    c09: ["Réduire la fiscalité", "Préparer la retraite"],
    c10: ["Protéger le conjoint", "Transmettre"],
    c11: ["Lisser des revenus irréguliers", "Préparer la retraite"],
    c12: ["Placer le produit de cession", "Revenus complémentaires"],
    c13: ["Préparer la retraite", "Aider les enfants"],
    c14: ["Revenus complémentaires", "Transmettre"],
    c15: ["Constituer un capital", "Financer les études"],
    c16: ["Préparer la cession de la PME", "Diversifier"],
    c17: ["Préparer la retraite", "Réduire la fiscalité"],
    c18: ["Transmettre aux petits-enfants", "Revenus complémentaires"],
    c19: ["Acheter un bien plus grand", "Épargne de précaution"],
    c20: ["Réduire la fiscalité", "Investir dans l'immobilier"],
    c21: ["Préparer la retraite", "Réduire la fiscalité"],
    c22: ["Diversifier hors du cabinet", "Préparer la retraite"],
    c23: ["Transmettre", "Disposer de liquidités"],
    c24: ["Constituer un capital", "Acheter la résidence principale"]
  };

  /* ---------- Prochains rendez-vous planifiés ---------- */
  const prochainsRdv = {
    c01: [bd(9), "Point officine et retraite"], c05: [bd(4), "Bilan annuel"], c07: [bd(2), "Point retraite"],
    c09: [bd(13), "Arbitrage contrat de capitalisation"], c12: [bd(6), "Placement du produit de cession"],
    c15: [bd(21), "Bilan annuel"], c18: [bd(11), "Donation-partage avec le notaire"], c22: [bd(27), "Bilan annuel"]
  };

  /* ---------- Notes de rendez-vous (relation) ---------- */
  const notes = {
    c07: [[d(-20), "Appel", "M. Delaunay confirme son départ à la retraite au 1er septembre. Souhaite rester prudent."]],
    c12: [[d(-30), "Rendez-vous", "Cession du cabinet en cours. Veut sécuriser une partie et viser des revenus réguliers."]],
    c06: [[d(-155), "Rendez-vous", "Évoque la transmission de l'entreprise à son fils aîné d'ici trois à cinq ans."]],
    c18: [[d(-41), "Rendez-vous", "Projet de donation-partage aux deux enfants, rendez-vous notaire à caler."]],
    c01: [[d(-30), "Rendez-vous", "Bilan annuel. Aucun changement de situation. Réfléchit à céder l'officine vers 2030."]],
    c16: [[d(-387), "Rendez-vous", "Bilan annuel. Cession de la PME envisagée, calendrier non fixé."]]
  };

  /* ---------- Opérations en cours dans le cabinet ---------- */
  // Étapes : 0 à préparer, 1 proposée au client, 2 en signature, 3 exécutée
  const operations = [
    { id: "op1", cid: "c12", type: "placement", libelle: "Placement du produit de cession", montant: 420000, etape: 1, cree: d(-12), echeance: d(20), origine: null, note: "Suite au mail du client. Répartition à proposer : fonds en euros, SCPI, contrat de capitalisation." },
    { id: "op2", cid: "c07", type: "profil", libelle: "Révision du profil investisseur", montant: 0, etape: 0, cree: d(-3), echeance: d(12), origine: null, note: "Passage à la retraite : questionnaire MIF2 à refaire." },
    { id: "op3", cid: "c01", type: "versement", libelle: "Versement programmé sur le PER", montant: 12000, etape: 2, cree: d(-16), echeance: d(8), origine: null, note: "1 000 € par mois, déductible." },
    { id: "op4", cid: "c18", type: "donation", libelle: "Donation-partage aux enfants", montant: 300000, etape: 1, cree: d(-38), echeance: d(45), origine: null, note: "Avec le notaire, démembrement à étudier." },
    { id: "op5", cid: "c16", type: "souscription", libelle: "Souscription de SCPI", montant: 80000, etape: 3, cree: d(-44), echeance: d(-9), origine: null, note: "Parts souscrites, délai de jouissance de 4 mois." },
    { id: "op6", cid: "c09", type: "souscription", libelle: "Ouverture d'un contrat de capitalisation", montant: 50000, etape: 2, cree: d(-21), echeance: d(10), origine: null, note: "" },
    { id: "op7", cid: "c05", type: "rachat", libelle: "Rachat partiel sur assurance-vie", montant: 35000, etape: 3, cree: d(-27), echeance: d(-14), origine: null, note: "Financement des travaux de la résidence principale." }
  ];

  PD.plus = { conjoints, prenomsEnfants, objectifs, prochainsRdv, notes, operations };
})();
