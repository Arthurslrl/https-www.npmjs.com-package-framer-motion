/* Patrimia - données fictives de démonstration.
   Tout ce fichier est inventé : cabinet, conseillers, clients, montants, mails et documents.
   Les dates sont calculées par rapport au jour d'ouverture, pour que la démo reste réaliste. */
(function () {
  "use strict";

  /* ---------- Outils de date (date locale, jamais toISOString) ---------- */
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const addMonths = (d, n) => { const x = new Date(d); const day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n); const last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); x.setDate(Math.min(day, last)); return x; };
  const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);

  /* ---------- Générateur pseudo-aléatoire stable ---------- */
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const R = rng(20261218);
  const pick = (arr) => arr[Math.floor(R() * arr.length)];
  const between = (a, b) => Math.round(a + R() * (b - a));

  const T = today();

  /* ---------- Cabinet ---------- */
  const cabinet = { nom: "Valmonde Patrimoine", ville: "Strasbourg", orias: "ORIAS 24 008 917 (fictif)" };

  const conseillers = [
    { id: "a1", prenom: "Hélène", nom: "Marchetti", role: "Associée", ini: "HM" },
    { id: "a2", prenom: "Thomas", nom: "Arnaud", role: "Associé", ini: "TA" },
    { id: "a3", prenom: "Inès", nom: "Bouaziz", role: "Conseillère", ini: "IB" },
    { id: "a4", prenom: "Julien", nom: "Ferrand", role: "Conseiller", ini: "JF" }
  ];
  const utilisateur = { prenom: "Camille", nom: "Robin", role: "Assistante conformité", ini: "CR" };

  /* ---------- Documents réglementaires suivis ---------- */
  const docTypes = [
    { key: "der", label: "Document d'entrée en relation", court: "DER", mois: 24, requis: "toujours", aide: "Présente le cabinet, ses statuts (CIF, IAS, IOBSP) et sa rémunération." },
    { key: "lm", label: "Lettre de mission", court: "Lettre de mission", mois: 24, requis: "toujours", aide: "Définit la mission, les modalités et la rémunération du conseil." },
    { key: "recueil", label: "Recueil d'informations patrimoniales", court: "Recueil", mois: 24, requis: "toujours", aide: "Situation familiale, professionnelle, revenus, patrimoine, objectifs." },
    { key: "profil", label: "Profil investisseur (MIF2 / DDA)", court: "Profil investisseur", mois: 24, requis: "toujours", aide: "Connaissances, expérience, capacité à subir des pertes, tolérance au risque." },
    { key: "esg", label: "Préférences de durabilité", court: "Durabilité", mois: 24, requis: "toujours", aide: "Préférences ESG du client, recueillies avec le profil investisseur." },
    { key: "cni", label: "Pièce d'identité", court: "Pièce d'identité", mois: 0, requis: "toujours", aide: "Valable jusqu'à la date d'expiration du document." },
    { key: "domicile", label: "Justificatif de domicile", court: "Domicile", mois: 12, requis: "toujours", aide: "Facture ou attestation de moins d'un an." },
    { key: "lcb", label: "Questionnaire origine des fonds (LCB-FT)", court: "Origine des fonds", mois: 24, requis: "seuil", seuil: 150000, aide: "Exigé ici au-delà de 150 000 € d'encours conseillé." }
  ];

  /* ---------- Catégories de patrimoine ---------- */
  /* Chaque type a sa couleur (une teinte par famille, déclinée par type),
     son pictogramme (Phosphor) et son emoji (au choix dans les réglages). */
  const actifTypes = {
    rp: { label: "Résidence principale", famille: "Immobilier", col: "#1f4d3d", ph: "house", em: "🏠" },
    locatif: { label: "Immobilier locatif", famille: "Immobilier", col: "#3d7a62", ph: "building-apartment", em: "🏢" },
    scpi: { label: "SCPI", famille: "Immobilier", col: "#8bb9a3", ph: "buildings", em: "🏘️" },
    av: { label: "Assurance-vie", famille: "Financier", col: "#c98f1e", ph: "umbrella", em: "☂️" },
    per: { label: "PER", famille: "Financier", col: "#f0d9a4", ph: "piggy-bank", em: "🐷" },
    pea: { label: "PEA", famille: "Financier", col: "#dcae4f", ph: "chart-line-up", em: "📈" },
    cto: { label: "Compte-titres", famille: "Financier", col: "#e8c680", ph: "chart-bar", em: "📊" },
    ees: { label: "Épargne salariale", famille: "Financier", col: "#a8741a", ph: "handshake", em: "🤝" },
    liq: { label: "Liquidités", famille: "Liquidités", col: "#7d8a96", ph: "coins", em: "💶" },
    pro: { label: "Parts de société", famille: "Professionnel", col: "#55678c", ph: "briefcase", em: "💼" },
    credit: { label: "Crédit immobilier", famille: "Passif", col: "#a8503d", ph: "key", em: "🔑" },
    conso: { label: "Autre crédit", famille: "Passif", col: "#c27b66", ph: "credit-card", em: "💳" }
  };
  const familles = [
    { key: "Immobilier", color: "#1f4d3d" },
    { key: "Financier", color: "#c98f1e" },
    { key: "Liquidités", color: "#7d8a96" },
    { key: "Professionnel", color: "#55678c" }
  ];
  const assureurs = ["Horizon Vie", "Mutuelle Rhénane", "Altéa Assurances", "Prévoyance Ouest"];
  const banques = ["Banque Arvel", "Crédit du Ried", "Banque Saint-Aubin"];
  const gerants = ["Arvel Gestion", "Ried Capital", "Saint-Aubin AM"];
  const scpis = ["Pierre Rendement", "Rhin Bureaux", "Santé Immo"];

  /* ---------- Clients ---------- */
  // [civ, prenom, nom, naissance, conseiller, situation, enfants, profession, adresse, cp, ville, profil, taille]
  const base = [
    ["Mme", "Élodie", "Vasseur", "1971-03-14", "a1", "Mariée (communauté)", 2, "Pharmacienne titulaire", "8 rue du Dôme", "67000", "Strasbourg", "Équilibré", 3],
    ["M.", "Bernard", "Kieffer", "1952-11-02", "a2", "Veuf", 3, "Retraité (ancien notaire)", "21 route de la Wantzenau", "67000", "Strasbourg", "Prudent", 3],
    ["Mme", "Nathalie", "Courtois", "1979-06-27", "a1", "Pacsée", 1, "Responsable comptable", "14 rue des Tanneurs", "67000", "Strasbourg", "Équilibré", 2],
    ["M.", "Antoine", "Lefebvre", "1986-01-19", "a4", "Marié (séparation de biens)", 2, "Médecin anesthésiste", "5 place Kléber", "67000", "Strasbourg", "Dynamique", 2],
    ["Mme", "Sophie", "Muller", "1968-09-08", "a3", "Divorcée", 2, "Avocate associée", "33 avenue de la Forêt-Noire", "67000", "Strasbourg", "Équilibré", 3],
    ["M.", "Jean-Paul", "Schmitt", "1958-04-30", "a2", "Marié (communauté)", 4, "Chef d'entreprise (BTP)", "2 rue des Vignes", "67210", "Obernai", "Équilibré", 4],
    ["M.", "Marc", "Delaunay", "1960-12-03", "a2", "Marié (communauté)", 2, "Ingénieur", "17 rue Principale", "67960", "Entzheim", "Prudent", 3],
    ["Mme", "Camille", "Garnier", "1991-07-22", "a3", "Célibataire", 0, "Cadre marketing", "40 rue de la Krutenau", "67000", "Strasbourg", "Dynamique", 1],
    ["M.", "Laurent", "Roth", "1975-02-11", "a4", "Marié (communauté)", 3, "Kinésithérapeute libéral", "9 rue de Molsheim", "67120", "Molsheim", "Équilibré", 2],
    ["Mme", "Martine", "Hoffmann", "1949-10-17", "a1", "Mariée (communauté)", 2, "Retraitée (enseignante)", "12 rue des Roses", "67450", "Mundolsheim", "Prudent", 2],
    ["M.", "Olivier", "Bertrand", "1982-05-05", "a3", "Pacsé", 1, "Développeur indépendant", "6 quai des Bateliers", "67000", "Strasbourg", "Dynamique", 1],
    ["M.", "Karim", "Benali", "1977-08-29", "a3", "Marié (séparation de biens)", 3, "Chirurgien-dentiste libéral", "28 boulevard d'Anvers", "67000", "Strasbourg", "Équilibré", 3],
    ["Mme", "Claire", "Weber", "1965-12-21", "a1", "Mariée (communauté)", 2, "Directrice d'école", "3 rue du Moulin", "67380", "Lingolsheim", "Prudent", 2],
    ["M.", "François", "Meyer", "1955-03-03", "a2", "Marié (communauté)", 2, "Retraité (cadre bancaire)", "44 rue de Colmar", "67100", "Strasbourg", "Prudent", 3],
    ["Mme", "Aurélie", "Fischer", "1984-11-13", "a4", "Mariée (communauté)", 2, "Architecte", "15 rue Oberlin", "67000", "Strasbourg", "Équilibré", 2],
    ["M.", "Thierry", "Klein", "1963-07-07", "a2", "Divorcé", 1, "Dirigeant PME (négoce)", "1 rue de l'Industrie", "67400", "Illkirch-Graffenstaden", "Dynamique", 4],
    ["Mme", "Isabelle", "Wagner", "1972-04-25", "a3", "Mariée (communauté)", 3, "Vétérinaire", "27 rue du Général Leclerc", "67210", "Obernai", "Équilibré", 2],
    ["M.", "Patrick", "Zimmermann", "1950-01-29", "a1", "Marié (communauté)", 2, "Retraité (pharmacien)", "10 allée de la Robertsau", "67000", "Strasbourg", "Prudent", 4],
    ["Mme", "Julie", "Lambert", "1989-09-30", "a4", "Pacsée", 1, "Ingénieure R&D", "19 rue de Rosheim", "67000", "Strasbourg", "Dynamique", 1],
    ["M.", "Nicolas", "Gauthier", "1978-06-16", "a4", "Marié (communauté)", 2, "Commercial grands comptes", "8 rue des Prés", "67380", "Lingolsheim", "Équilibré", 1],
    ["Mme", "Valérie", "Becker", "1961-02-04", "a1", "Divorcée", 2, "Médecin généraliste", "22 rue Sainte-Odile", "67210", "Obernai", "Équilibré", 3],
    ["M.", "Stéphane", "Huber", "1970-10-09", "a3", "Marié (séparation de biens)", 2, "Expert-comptable", "4 place Broglie", "67000", "Strasbourg", "Équilibré", 3],
    ["Mme", "Monique", "Keller", "1946-05-12", "a2", "Veuve", 3, "Retraitée (commerçante)", "16 rue du Château", "67120", "Molsheim", "Prudent", 2],
    ["M.", "Romain", "Petit", "1993-03-27", "a4", "Célibataire", 0, "Consultant", "31 rue d'Austerlitz", "67000", "Strasbourg", "Dynamique", 1]
  ];

  const emailOf = (p, n) => (p + "." + n).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z.]/g, "") + "@exemple.fr";
  const phone = () => "06 " + [0, 0, 0, 0].map(() => pad(between(10, 98))).join(" ");

  function makeActifs(taille, age, prof) {
    const s = [1, 0.35, 1, 2.2, 4.5][taille];
    const a = [];
    const add = (type, libelle, etab, montant, gere) => a.push({ id: "x" + Math.floor(R() * 1e9).toString(36), type, libelle, etab, montant: Math.round(montant / 10) * 10, gere: !!gere, maj: iso(addDays(T, -between(20, 400))) });
    if (taille >= 1) add("rp", "Résidence principale", "", between(260, 520) * 1000 * Math.min(s, 1.6), false);
    if (taille >= 3 || R() > 0.6) add("locatif", "Appartement T2 locatif", "", between(140, 260) * 1000, false);
    // Libellé et établissement viennent du même tirage, pour rester cohérents
    const as1 = pick(assureurs);
    add("av", "Contrat " + as1, as1, between(40, 160) * 1000 * s, true);
    if (taille >= 2) { const as2 = pick(assureurs.filter((x) => x !== as1)); add("av", "Contrat " + as2 + " Patrimoine", as2, between(30, 120) * 1000 * s, true); }
    if (age < 64) { const as3 = pick(assureurs); add("per", "PER " + as3, as3, between(12, 60) * 1000 * Math.min(s, 2), true); }
    if (R() > 0.35) { const bq = pick(banques); add("pea", "PEA " + bq, bq, between(15, 110) * 1000 * Math.min(s, 1.4), R() > 0.4); }
    if (taille >= 3) { const g = pick(gerants); add("cto", "Compte-titres " + g, g, between(40, 200) * 1000 * s / 2, true); }
    if (R() > 0.45) { const sc = pick(scpis); add("scpi", "SCPI " + sc, sc, between(15, 90) * 1000 * Math.min(s, 2), true); }
    add("liq", "Livrets et comptes courants", pick(banques), between(12, 70) * 1000, false);
    if (/Chef|Dirigeant|Expert|Pharmacienne titulaire/.test(prof)) add("pro", "Parts de société", "", between(200, 900) * 1000, false);
    if (age < 62 && R() > 0.3) add("credit", "Prêt résidence principale", pick(banques), -between(60, 240) * 1000, false);
    return a;
  }

  /* Scénarios de documents : ok, bientôt à renouveler, expiré, manquant */
  function makeDocs(i, encours) {
    const docs = {};
    // Environ un tiers des dossiers sont bien tenus : presque tout est à jour
    const soigne = rng(i * 131 + 7)() > 0.64;
    docTypes.forEach((t, j) => {
      const roll = rng(i * 7919 + j * 104729 + 17)();
      let sc = soigne ? (roll < 0.94 ? "ok" : "warn") : roll < 0.58 ? "ok" : roll < 0.74 ? "warn" : roll < 0.9 ? "bad" : "miss";
      if (t.key === "der" && sc === "miss") sc = "ok";
      const d = {};
      if (t.key === "cni") {
        if (sc === "ok") { d.date = iso(addMonths(T, -between(6, 80))); d.exp = iso(addDays(T, between(120, 3000))); }
        else if (sc === "warn") { d.date = iso(addMonths(T, -between(100, 118))); d.exp = iso(addDays(T, between(8, 55))); }
        else if (sc === "bad") { d.date = iso(addMonths(T, -125)); d.exp = iso(addDays(T, -between(10, 400))); }
      } else {
        const m = t.mois;
        if (sc === "ok") d.date = iso(addDays(addMonths(T, -m), between(75, m * 30 - 40)));
        else if (sc === "warn") d.date = iso(addDays(addMonths(T, -m), between(6, 56)));
        else if (sc === "bad") d.date = iso(addDays(addMonths(T, -m), -between(8, 260)));
      }
      docs[t.key] = d;
    });
    return docs;
  }

  const clients = base.map((b, i) => {
    const [civ, prenom, nom, naissance, cons, situation, enfants, profession, adresse, cp, ville, profil, taille] = b;
    const age = T.getFullYear() - Number(naissance.slice(0, 4));
    const actifs = makeActifs(taille, age, profession);
    const encours = actifs.filter((a) => a.gere).reduce((s, a) => s + a.montant, 0);
    return {
      id: "c" + pad(i + 1), civ, prenom, nom, naissance, conseiller: cons, situation, enfants, profession,
      adresse, cp, ville, email: emailOf(prenom, nom), tel: phone(), profil,
      revenus: between(4, 22) * 6000, depuis: iso(addMonths(T, -between(14, 140))),
      actifs, docs: makeDocs(i + 1, encours), dernierRdv: iso(addDays(T, -between(15, 420))),
      mails: [], fichiers: []
    };
  });
  const byId = (id) => clients.find((c) => c.id === id);

  /* ---------- Trois dossiers riches pour la démo de collecte IA ---------- */
  const nat = byId("c03");
  nat.docs.cni = { date: iso(addMonths(T, -122)), exp: iso(addDays(T, -64)) };
  nat.docs.domicile = { date: iso(addMonths(T, -15)) };
  nat.docs.recueil = { date: iso(addDays(addMonths(T, -24), 21)) };
  nat.revenus = 62000;
  nat.mails = [
    { id: "m1", de: "nathalie.courtois@exemple.fr", date: iso(addDays(T, -71)), objet: "Changement d'adresse", pj: [], corps: "Bonjour Hélène,\n\nJe voulais vous prévenir que nous avons enfin emménagé dans la maison : notre nouvelle adresse est le 3 allée des Peupliers, 67400 Illkirch-Graffenstaden, depuis le 1er du mois.\n\nPouvez-vous mettre à jour mon dossier ?\n\nBien cordialement,\nNathalie Courtois" },
    { id: "m2", de: "nathalie.courtois@exemple.fr", date: iso(addDays(T, -52)), objet: "Avis d'imposition comme convenu", pj: ["avis_imposition_2025.pdf"], corps: "Bonjour,\n\nVoici mon avis d'imposition 2025 sur les revenus 2024, comme évoqué lors de notre dernier rendez-vous. Mon revenu fiscal de référence est de 86 412 €.\n\nPetite nouvelle au passage : depuis septembre je suis directrice administrative et financière (même société), d'où la hausse.\n\nNathalie" },
    { id: "m3", de: "nathalie.courtois@exemple.fr", date: iso(addDays(T, -19)), objet: "Re: Point épargne de précaution", pj: [], corps: "Bonjour Hélène,\n\nPour répondre à votre question : j'ai actuellement 22 950 € sur mon livret A et 12 000 € sur mon LDDS, le reste est sur le compte courant (environ 6 500 €).\n\nJe ne souhaite pas prendre plus de risque qu'aujourd'hui, mon objectif reste de préparer les études de ma fille.\n\nBonne journée" }
  ];
  nat.fichiers = [
    { nom: "CNI_Courtois_recto_verso.pdf", date: iso(addDays(T, -48)), texte: "Carte nationale d'identité (copie). Nom : COURTOIS. Prénom : Nathalie. Née le 27/06/1979. Date d'expiration : " + iso(addMonths(T, 112)).split("-").reverse().join("/") + "." },
    { nom: "Attestation_assurance_habitation_2025.pdf", date: iso(addDays(T, -66)), texte: "Attestation d'assurance habitation. Assurée : Mme Nathalie Courtois. Adresse du risque : 3 allée des Peupliers, 67400 Illkirch-Graffenstaden. Date : " + iso(addDays(T, -67)).split("-").reverse().join("/") + "." }
  ];

  const marc = byId("c07");
  marc.situation = "Marié (communauté)"; marc.enfants = 2; marc.profession = "Ingénieur"; marc.revenus = 78000;
  marc.docs.profil = { date: iso(addDays(addMonths(T, -24), -40)) };
  marc.docs.recueil = { date: iso(addDays(addMonths(T, -24), -40)) };
  marc.mails = [
    { id: "m1", de: "marc.delaunay@exemple.fr", date: iso(addDays(T, -96)), objet: "Retraite", pj: [], corps: "Bonjour Thomas,\n\nC'est officiel, je pars à la retraite le 1er septembre. Ma pension totale (base + complémentaire) sera d'environ 4 850 € nets par mois. Sophie continue de travailler encore deux ans.\n\nIl faudra qu'on reparle de la stratégie.\n\nMarc" },
    { id: "m2", de: "sophie.delaunay@exemple.fr", date: iso(addDays(T, -44)), objet: "Relevé assurance-vie + PER", pj: ["releve_HorizonVie_T3.pdf"], corps: "Bonjour Monsieur Arnaud,\n\nCi-joint le relevé de situation de notre contrat Horizon Vie Patrimoine (valeur de rachat au 30/09 : 312 480,55 €).\n\nPar ailleurs Marc a ouvert un PER chez Altéa Assurances avec un versement initial de 20 000 €, comme vous l'aviez conseillé.\n\nCordialement,\nSophie Delaunay" },
    { id: "m3", de: "marc.delaunay@exemple.fr", date: iso(addDays(T, -12)), objet: "Famille", pj: [], corps: "Thomas,\n\nPour info, nos trois enfants sont désormais tous indépendants, et nous serons grands-parents en mars !\n\nPour le questionnaire de risque, je préfère rester prudent maintenant que je suis retraité.\n\nMarc" }
  ];
  marc.fichiers = [
    { nom: "Notification_pension_CARSAT.pdf", date: iso(addDays(T, -90)), texte: "Notification de retraite (copie). Assuré : M. Marc Delaunay. Date d'effet : 01/09. Montant mensuel brut régime général : 2 214,30 €." }
  ];

  const karim = byId("c12");
  karim.docs.cni = { date: iso(addMonths(T, -126)), exp: iso(addDays(T, -210)) };
  karim.docs.lcb = {};
  karim.mails = [
    { id: "m1", de: "karim.benali@exemple.fr", date: iso(addDays(T, -58)), objet: "Cession du cabinet", pj: ["compromis_cession_cabinet.pdf"], corps: "Bonjour Inès,\n\nLa vente de mon cabinet dentaire est signée : prix de cession 420 000 €, versement prévu à la fin du mois sur mon compte Banque Arvel. J'aimerais placer une partie de cette somme avec vous.\n\nCordialement,\nKarim Benali" },
    { id: "m2", de: "karim.benali@exemple.fr", date: iso(addDays(T, -27)), objet: "Souscription SCPI", pj: [], corps: "Bonjour,\n\nJe vous confirme la souscription de 25 parts de la SCPI Pierre Rendement à 250 € la part, soit 6 250 €.\n\nJe reste salarié à mi-temps dans un centre de santé à partir de janvier.\n\nKarim" }
  ];
  karim.fichiers = [
    { nom: "Passeport_Benali.pdf", date: iso(addDays(T, -25)), texte: "Passeport (copie). Nom : BENALI. Prénom : Karim. Né le 29/08/1977. Date d'expiration : " + iso(addMonths(T, 118)).split("-").reverse().join("/") + "." }
  ];

  /* ---------- Ce que l'IA a repéré dans les mails (résumé affiché sur la fiche) ---------- */
  const reperes = {
    c03: "nouvelle adresse à Illkirch, poste de directrice financière, pièce d'identité renouvelée.",
    c07: "départ à la retraite, nouveau PER de 20 000 €, trois enfants et non deux.",
    c12: "cession du cabinet dentaire pour 420 000 €, passeport valide, nouvelle souscription de SCPI."
  };

  /* ---------- Réponses de secours (si Claude n'est pas disponible dans cette vue) ---------- */
  const fallbackCollecte = {
    c03: {
      champs: [
        { cle: "adresse", libelle: "Adresse", valeur: "3 allée des Peupliers, 67400 Illkirch-Graffenstaden", ancienne: "14 rue des Tanneurs, 67000 Strasbourg", source: { type: "mail", ref: "Changement d'adresse" }, confiance: "haute" },
        { cle: "profession", libelle: "Profession", valeur: "Directrice administrative et financière", ancienne: "Responsable comptable", source: { type: "mail", ref: "Avis d'imposition comme convenu" }, confiance: "haute" },
        { cle: "rfr", libelle: "Revenu fiscal de référence 2024", valeur: "86 412 €", ancienne: "", source: { type: "mail", ref: "Avis d'imposition comme convenu" }, confiance: "haute" },
        { cle: "cni_exp", libelle: "Pièce d'identité valable jusqu'au", valeur: "Nouvelle CNI trouvée", ancienne: "Expirée", source: { type: "fichier", ref: "CNI_Courtois_recto_verso.pdf" }, confiance: "haute" },
        { cle: "objectif", libelle: "Objectif principal", valeur: "Financer les études de sa fille, sans prendre plus de risque", ancienne: "", source: { type: "mail", ref: "Re: Point épargne de précaution" }, confiance: "moyenne" }
      ],
      actifs: [
        { type: "liq", libelle: "Livret A", etab: "", montant: 22950, source: "Re: Point épargne de précaution" },
        { type: "liq", libelle: "LDDS", etab: "", montant: 12000, source: "Re: Point épargne de précaution" },
        { type: "liq", libelle: "Compte courant", etab: "", montant: 6500, source: "Re: Point épargne de précaution" }
      ],
      alertes: ["Adresse modifiée : un nouveau justificatif de domicile est nécessaire. L'attestation d'assurance habitation trouvée dans le dossier peut convenir."],
      manquants: ["Préférences de durabilité : aucune information récente trouvée."]
    },
    c07: {
      champs: [
        { cle: "profession", libelle: "Situation professionnelle", valeur: "Retraité depuis le 1er septembre", ancienne: "Ingénieur", source: { type: "mail", ref: "Retraite" }, confiance: "haute" },
        { cle: "revenus", libelle: "Revenus", valeur: "Pension d'environ 4 850 € nets par mois", ancienne: "78 000 € par an", source: { type: "mail", ref: "Retraite" }, confiance: "haute" },
        { cle: "enfants", libelle: "Enfants", valeur: "3", ancienne: "2", source: { type: "mail", ref: "Famille" }, confiance: "moyenne" },
        { cle: "risque", libelle: "Appétence au risque", valeur: "Souhaite rester prudent", ancienne: "Prudent", source: { type: "mail", ref: "Famille" }, confiance: "haute" }
      ],
      actifs: [
        { type: "av", libelle: "Horizon Vie Patrimoine", etab: "Horizon Vie", montant: 312480.55, source: "Relevé assurance-vie + PER" },
        { type: "per", libelle: "PER Altéa Assurances", etab: "Altéa Assurances", montant: 20000, source: "Relevé assurance-vie + PER" }
      ],
      alertes: ["Le nombre d'enfants diffère entre le logiciel (2) et le mail du client (3) : à confirmer avec lui.", "Passage à la retraite : le profil investisseur doit être revu."],
      manquants: []
    },
    c12: {
      champs: [
        { cle: "cni_exp", libelle: "Pièce d'identité", valeur: "Passeport valide trouvé", ancienne: "CNI expirée", source: { type: "fichier", ref: "Passeport_Benali.pdf" }, confiance: "haute" },
        { cle: "profession", libelle: "Situation professionnelle", valeur: "Salarié à mi-temps (centre de santé) à partir de janvier", ancienne: "Chirurgien-dentiste libéral", source: { type: "mail", ref: "Souscription SCPI" }, confiance: "moyenne" },
        { cle: "origine", libelle: "Origine des fonds à investir", valeur: "Cession du cabinet dentaire : 420 000 €", ancienne: "", source: { type: "mail", ref: "Cession du cabinet" }, confiance: "haute" }
      ],
      actifs: [
        { type: "scpi", libelle: "SCPI Pierre Rendement (25 parts)", etab: "Pierre Rendement", montant: 6250, source: "Souscription SCPI" },
        { type: "liq", libelle: "Produit de cession à placer", etab: "Banque Arvel", montant: 420000, source: "Cession du cabinet" }
      ],
      alertes: ["Montant important (420 000 €) : demander l'acte de cession signé pour le questionnaire d'origine des fonds (LCB-FT)."],
      manquants: ["Acte de cession définitif (seul le compromis est dans les mails)."]
    }
  };

  /* ---------- Campagne en cours ---------- */
  const campagnes = [];
  const journal = [];
  const now = (dOff, h) => { const d = addDays(T, dOff); return iso(d) + " " + (h || "09:12"); };

  window.PD = {
    pad, iso, parse, today, addDays, addMonths, daysBetween, rng,
    cabinet, conseillers, utilisateur, docTypes, actifTypes, familles, clients, byId,
    fallbackCollecte, reperes, campagnes, journal, now,
    version: 4
  };
})();
