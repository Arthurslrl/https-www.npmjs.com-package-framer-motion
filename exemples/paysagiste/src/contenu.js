// Tout ce qui change d'un client à l'autre est ici : coordonnées, prestations, chantiers, textes.
// exemple: true affiche le bandeau « exemple » et demande aux moteurs de ne pas indexer le site.
const entreprise = {
  exemple: true,
  nom: 'Hautebrande',
  metier: 'Paysagiste',
  ville: 'Saint-Orvain',
  adresse: '12, chemin des Aulnets, Saint-Orvain',
  telephone: '02 61 91 24 07',
  telephoneLien: '+33261912407',
  email: 'bonjour@hautebrande.example',
  horaires: 'Du lundi au vendredi, de 8 h à 18 h',
  communes: ['Saint-Orvain', 'Courtelaine', 'Les Aulnets', 'Pont-Mévrin', 'Vaurilles', 'La Herpinaie', 'Brissandré', 'Montauvel'],
};

const prestations = [
  {
    id: 'conception', nom: 'Conception de jardin', photo: 'plan',
    alt: 'Plan de jardin dessiné au crayon et à l’aquarelle, posé sur un établi avec des échantillons de pierre',
    resume: 'Un plan à l’échelle, une liste de plantes et un budget avant le premier coup de pelle.',
    texte: 'Nous mesurons le terrain, regardons où passe le soleil et vous demandons comment vous vivez dehors. Vous recevez ensuite un plan à l’échelle et un budget poste par poste.',
    points: ['Relevé du terrain et des niveaux', 'Plan à l’échelle avec coupes', 'Palette de plantes adaptée au sol', 'Budget détaillé, par étapes si besoin'],
  },
  {
    id: 'terrasses', nom: 'Terrasses et allées', photo: 'chantier',
    alt: 'Terrasse en dalles calcaires en cours de pose sur un lit de sable, avec niveau, maillet et cordeau',
    resume: 'Pierre, pavés, bois ou grès, posés sur une fondation qui tient l’hiver.',
    texte: 'Une terrasse bouge quand sa fondation est bâclée. Nous décaissons, compactons et donnons la pente qui évacue l’eau loin de la maison avant de poser le revêtement.',
    materiaux: [
      ['Pierre calcaire', 'Dalles irrégulières ou taillées, teinte claire, surface antidérapante.'],
      ['Pavés de granit', 'Pour les entrées et les passages de voiture. Presque inusables.'],
      ['Mélèze', 'Bois européen non traité qui grise avec le temps.'],
      ['Grès cérame', 'Facile à nettoyer, sur plots ou sur chape.'],
    ],
  },
  {
    id: 'plantations', nom: 'Plantations et gazon', photo: 'massif',
    alt: 'Massif en cours de plantation le long d’un mur en pierre, vivaces en pots posées sur la terre travaillée',
    resume: 'Massifs, arbres, gazon semé ou en rouleaux, choisis pour votre sol et votre temps libre.',
    texte: 'Nous choisissons des plantes qui se plaisent chez vous, pas celles du catalogue. Le sol est préparé et paillé, et nous revenons au premier été vérifier la reprise.',
    points: ['Massifs de vivaces et de graminées', 'Arbres et arbustes, tuteurage compris', 'Gazon semé ou en rouleaux', 'Jardins sobres en eau'],
  },
  {
    id: 'clotures', nom: 'Clôtures, haies et murets', photo: 'pente',
    alt: 'Terrain en pente structuré par des murets en pierre sèche et un escalier en traverses de chêne',
    resume: 'Se protéger des regards, tenir un talus ou fermer le terrain, sans murer le jardin.',
    texte: 'Une haie variée cache mieux qu’un panneau et vit plus longtemps. Quand il faut du solide, nous montons des clôtures bois, des portillons et des murets en pierre sèche.',
    points: ['Haies champêtres ou persistantes', 'Clôtures en bois et portillons', 'Murets et escaliers', 'Aide pour la déclaration en mairie'],
  },
  {
    id: 'entretien', nom: 'Entretien à l’année', photo: 'taille',
    alt: 'Haie fraîchement taillée le long d’une pelouse tondue, taille-haie et râteau posés sur une bâche',
    resume: 'Tonte, taille et désherbage à dates fixes, par la personne qui connaît votre jardin.',
    texte: 'Un contrat simple : un nombre de passages, des dates annoncées, un prix mensuel fixe. Nous évacuons les déchets verts et laissons un mot quand quelque chose mérite votre attention.',
    saisons: [
      ['Printemps', 'Première tonte, griffage du gazon, apport de compost, paillage des massifs.'],
      ['Été', 'Tonte haute, arrosage surveillé, désherbage à la main, taille légère des fleurs fanées.'],
      ['Automne', 'Taille des haies, ramassage des feuilles, plantation des arbres et des vivaces.'],
      ['Hiver', 'Taille des fruitiers, soin des outils, préparation des projets du printemps.'],
    ],
  },
];

const types = [
  ['terrasse', 'Terrasses et allées'],
  ['plantation', 'Plantations'],
  ['ville', 'Petits jardins'],
  ['pente', 'Terrains en pente'],
];

const realisations = [
  {
    id: 'jardin-en-terrasses', photo: 'pente', titre: 'Un talus devenu trois jardins', lieu: 'Courtelaine', types: ['pente', 'plantation'],
    alt: 'Jardin en pente avec trois niveaux tenus par des murets de schiste, escalier en chêne et pommier en fleurs',
    resume: 'Trois niveaux tenus par des murets en schiste, reliés par un escalier en chêne.',
    faits: [['Surface', '420 m²'], ['Durée', '7 semaines'], ['Matériaux', 'Schiste local, traverses de chêne, gravier']],
    demande: 'Le terrain descendait si fort que personne n’y allait. Les propriétaires voulaient une pelouse plate pour les enfants et un accès sûr jusqu’au bas.',
    reponse: 'Nous avons taillé trois paliers dans la pente et réemployé la pierre sortie du terrain pour monter les murets. L’escalier longe le côté gauche, ce qui laisse la pelouse du milieu d’un seul tenant.',
    plantes: ['Thym serpolet', 'Heuchère', 'Pommier d’ornement', 'Fétuque bleue'],
  },
  {
    id: 'cour-de-ville', photo: 'cour', titre: 'Une cour à l’ombre, près de la cuisine', lieu: 'Saint-Orvain', types: ['ville', 'terrasse'],
    alt: 'Petite cour pavée de briques en chevrons, érable du Japon, fougères et jasmin étoilé sur un mur de pierre',
    resume: 'Quarante mètres carrés de béton remplacés par de la brique et des plantes d’ombre.',
    faits: [['Surface', '40 m²'], ['Durée', '3 semaines'], ['Matériaux', 'Brique de terre cuite, chêne, câbles inox']],
    demande: 'Une dalle de béton, quatre murs et deux heures de soleil par jour. Il fallait pouvoir y déjeuner et ne presque rien arroser.',
    reponse: 'La dalle a été cassée pour laisser l’eau s’infiltrer. Les briques sont posées en chevrons sur du sable, le jasmin grimpe sur des câbles et le banc se glisse contre le mur pour libérer le passage.',
    plantes: ['Érable du Japon', 'Jasmin étoilé', 'Hosta', 'Fougère'],
  },
  {
    id: 'jardin-sec', photo: 'sec', titre: 'Un jardin sans arrosage', lieu: 'Vaurilles', types: ['plantation'],
    alt: 'Jardin de gravier clair planté de graminées, santolines, euphorbes et chardons bleus devant une maison en pierre',
    resume: 'Gravier, graminées et plantes de terrain sec à la place d’une pelouse brûlée chaque été.',
    faits: [['Surface', '260 m²'], ['Durée', '4 semaines'], ['Matériaux', 'Gravier calcaire, pas japonais']],
    demande: 'La pelouse jaunissait dès juin. Les propriétaires, souvent absents, ne voulaient plus d’arrosage ni de tonte.',
    reponse: 'La pelouse a été retirée et le sol allégé avec du sable. Les plantes ont été installées en octobre, pour que les racines descendent pendant l’hiver, puis paillées de gravier.',
    plantes: ['Cheveux d’ange', 'Santoline', 'Euphorbe', 'Panicaut bleu', 'Verveine de Buenos Aires'],
  },
  {
    id: 'terrasse-en-meleze', photo: 'terrasse', titre: 'Une terrasse en mélèze sous la glycine', lieu: 'Les Aulnets', types: ['terrasse'],
    alt: 'Terrasse en bois grisé sous une pergola couverte de glycine, deux chiliennes et des bacs d’agapanthes',
    resume: 'Un plancher de bois et une pergola pour profiter de la façade sud sans parasol.',
    faits: [['Surface', '55 m²'], ['Durée', '12 jours'], ['Matériaux', 'Mélèze, visserie inox, bacs en zinc']],
    demande: 'La façade plein sud était invivable l’après-midi. Il fallait de l’ombre en été, mais de la lumière dans le salon en hiver.',
    reponse: 'La glycine perd ses feuilles en automne : elle fait de l’ombre quand il en faut et disparaît ensuite. Le plancher est posé sur plots, sans béton, et l’eau de pluie passe entre les lames.',
    plantes: ['Glycine', 'Agapanthe', 'Carex'],
  },
  {
    id: 'pavillon', photo: 'apres', avant: 'avant', titre: 'Le jardin d’un pavillon, repris à zéro', lieu: 'Pont-Mévrin', types: ['terrasse', 'plantation'],
    alt: 'Jardin de pavillon après travaux : terrasse claire, pelouse, bouleau, lavandes et muret en pierre sèche',
    resume: 'Une dalle fissurée et une pelouse pelée remplacées par une terrasse et de vrais massifs.',
    faits: [['Surface', '310 m²'], ['Durée', '6 semaines'], ['Matériaux', 'Pierre claire, clôture en pin, muret en pierre sèche']],
    demande: 'Le jardin n’avait pas bougé depuis la construction. Les nouveaux propriétaires voulaient manger dehors et ne plus voir le grillage.',
    reponse: 'La dalle a servi de remblai sous la nouvelle terrasse, ce qui a évité plusieurs bennes. Un bouleau à plusieurs troncs remplace le laurier, et le muret masque la clôture côté voisins.',
    plantes: ['Bouleau', 'Lavande', 'Népéta', 'Armoise', 'Olivier'],
  },
  {
    id: 'entree-en-granit', photo: 'allee', titre: 'Une entrée en pavés de granit', lieu: 'Brissandré', types: ['terrasse', 'plantation'],
    alt: 'Allée courbe en pavés de granit menant à la porte bleue d’une longère, bordée d’hortensias, fougères et géraniums',
    resume: 'Une allée courbe qui reste praticable sous la pluie, entre deux massifs denses.',
    faits: [['Surface', '90 m²'], ['Durée', '3 semaines'], ['Matériaux', 'Granit de réemploi, portillon en acier']],
    demande: 'On arrivait à la porte par une bande de gravier boueuse. Il fallait un chemin propre, large assez pour une poussette.',
    reponse: 'Les pavés viennent d’une ancienne cour de ferme. Ils sont posés serrés, avec une légère pente vers les massifs, qui boivent l’eau de pluie.',
    plantes: ['Hortensia paniculé', 'Fougère', 'Géranium vivace', 'Buis'],
  },
  {
    id: 'maison-de-bourg', photo: 'jardin', titre: 'Le jardin d’une maison de bourg', lieu: 'Saint-Orvain', types: ['plantation', 'ville'],
    alt: 'Jardin clos au soleil couchant, pas japonais en pierre menant à une terrasse et une maison aux volets gris',
    resume: 'Des massifs profonds et un chemin de pierre pour donner envie d’aller jusqu’au fond.',
    faits: [['Surface', '230 m²'], ['Durée', '5 semaines'], ['Matériaux', 'Dalles calcaires, haie de charmes']],
    demande: 'Tout se passait contre la maison, et le fond du jardin servait de débarras. Les propriétaires voulaient en profiter en entier.',
    reponse: 'Un chemin de dalles traverse la pelouse et fait le lien avec la terrasse. Les massifs sont épais devant et bas derrière, pour que la maison reste visible depuis le fond.',
    plantes: ['Gaura', 'Sauge', 'Alchémille', 'Charme', 'Vigne'],
  },
];

const mois = [
  ['janvier', ['Taillez les pommiers et les poiriers, hors période de gel.', 'Ne marchez pas sur une pelouse gelée.', 'Laissez les feuilles mortes au pied des massifs.'], 'C’est le bon moment pour dessiner un projet de printemps.'],
  ['février', ['Taillez les rosiers quand les grosses gelées sont passées.', 'Rabattez les graminées avant la repousse.', 'Nettoyez les nichoirs avant le retour des oiseaux.'], 'Dernières semaines pour planter des arbres à racines nues.'],
  ['mars', ['Faites la première tonte, lame haute.', 'Apportez du compost au pied des massifs.', 'Finissez la taille des haies avant la mi-mars.'], 'À partir de la mi-mars, nous laissons les haies aux oiseaux.'],
  ['avril', ['Semez ou regarnissez le gazon.', 'Paillez les massifs sur une terre humide.', 'Divisez les vivaces d’automne.'], 'Nos chantiers de terrasse reprennent à plein rythme.'],
  ['mai', ['Installez les plantes frileuses après les dernières gelées.', 'Tuteurez les vivaces hautes.', 'Laissez un coin de pelouse pousser pour les insectes.'], 'Un passage en mai évite la moitié du désherbage de l’été.'],
  ['juin', ['Tondez plus haut pour garder la fraîcheur.', 'Arrosez le soir, moins souvent, mais longtemps.', 'Coupez les fleurs fanées des rosiers.'], 'Nous vérifions la reprise des plantations de l’hiver.'],
  ['juillet', ['Gardez l’eau pour les jeunes arbres.', 'Laissez jaunir la pelouse : elle repart en septembre.', 'Taillez la glycine après la floraison.'], 'Partez tranquille : le contrat d’entretien continue.'],
  ['août', ['Récoltez les graines de vos vivaces.', 'Complétez le paillage là où la terre apparaît.', 'Commencez la taille légère des haies.'], 'Réservez dès maintenant vos plantations d’automne.'],
  ['septembre', ['Semez le gazon : la terre est encore chaude.', 'Taillez les haies persistantes.', 'Plantez les premiers bulbes.'], 'La meilleure période pour refaire une pelouse.'],
  ['octobre', ['Plantez arbustes et vivaces.', 'Ramassez les feuilles sur la pelouse seulement.', 'Rentrez les pots qui craignent le gel.'], 'Notre mois préféré pour planter un jardin.'],
  ['novembre', ['Plantez arbres et haies à racines nues.', 'Couvrez la terre des massifs avec les feuilles.', 'Videz les tuyaux d’arrosage.'], 'À la Sainte-Catherine, tout bois prend racine.'],
  ['décembre', ['Protégez les plantes frileuses en pot.', 'Affûtez et huilez les outils.', 'Secouez la neige lourde des arbustes.'], 'Nous préparons les plans des chantiers de mars.'],
];

const etapes = [
  ['Nous venons voir', 'Une heure sur place, gratuite. Nous mesurons, nous posons des questions, nous disons ce qui est possible.'],
  ['Vous recevez un plan et un prix', 'Un dessin que l’on comprend et un devis ligne par ligne, sans forfait flou.'],
  ['Nous réalisons', 'Une seule équipe sur votre chantier, un point chaque vendredi, un terrain rangé chaque soir.'],
  ['Nous revenons', 'Un passage au premier été pour vérifier la reprise des plantes et ajuster ce qui doit l’être.'],
];

const questions = [
  ['Le devis est-il gratuit ?', 'Oui, la visite et le devis sont gratuits. Seule la conception d’un plan complet est payante, et son prix est déduit si vous nous confiez les travaux.'],
  ['Puis-je bénéficier d’un crédit d’impôt ?', 'Les petits travaux de jardinage (tonte, taille, désherbage) peuvent ouvrir droit à un crédit d’impôt de 50 %, dans la limite de 5 000 € de dépenses par an et par foyer, sous conditions. La création d’un jardin ou d’une terrasse n’est pas concernée.'],
  ['Quand faut-il planter ?', 'D’octobre à mars pour les arbres, les haies et la plupart des vivaces. Les plantes s’enracinent pendant l’hiver et demandent beaucoup moins d’eau le premier été.'],
  ['Faut-il une autorisation en mairie ?', 'En général non pour une terrasse de plain-pied. Une clôture peut demander une déclaration préalable, selon la commune. Nous vérifions et préparons le dossier avec vous.'],
  ['Peut-on faire les travaux en plusieurs fois ?', 'Oui. Nous dessinons l’ensemble dès le départ, puis nous découpons le chantier par saison ou par budget, sans devoir défaire ce qui est déjà fait.'],
];

const equipe = [
  ['Maëlle', 'Dessine les jardins et suit les chantiers'],
  ['Romaric', 'Monte les terrasses, les murets et les escaliers'],
  ['Inès', 'Choisit les plantes et conduit les plantations'],
  ['Thibault', 'Entretient les jardins toute l’année'],
];

module.exports = { entreprise, prestations, types, realisations, mois, etapes, questions, equipe };
