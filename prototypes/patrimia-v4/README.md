# ORBE (v4)

ORBE est une application pour cabinets de gestion de patrimoine (CGP) : suivi des foyers,
de leur patrimoine et de la conformité des dossiers, avec un assistant IA
(« Demander à ORBE ») qui répond à partir des données du cabinet.
Mode sombre uniquement, mobile et ordinateur.

Le produit s'appelait Patrimia pendant sa conception : les dossiers et noms
techniques (`patrimia-v4`, clé de stockage `patrimia-v4-demo`) gardent ce nom
pour ne rien casser.

La v3 (`../patrimia-v3`) reste intacte et garde les fonctions avancées
(palette de commandes, journal, réglages). La v4 est une refonte visuelle
complète, construite à part.

## Trois pages

| Adresse | Page | Dans Google |
| --- | --- | --- |
| `/` | Page publique : présente ORBE. Texte écrit directement dans `index.html`, sans React | Oui |
| `/app/` | L'application (`app/index.html`) | Non (`noindex` : ses données sont fictives) |
| `/mentions-legales/` | Mentions légales et données personnelles (`mentions-legales/index.html`), sans aucun script | Non (`noindex` : l'adresse et le téléphone de l'éditeur n'ont pas à sortir dans une recherche) |

Les anciennes adresses de l'application (`/#clients`, `/#client-c16`, `/#/clients/c16`…)
sont renvoyées vers `/app/` par `src/landing/main.ts`. Les noms d'écran
(`aujourdhui`, `clients`, `patrimoine`, `conformite`, `insights`, `client-…`) sont donc
réservés : ne pas les utiliser comme ancres dans la page publique.

### Page publique

- **Direction visuelle** : la même que l'application (noir chaud, or, double cadre),
  par la même feuille `src/styles/system.css`. Une seule couleur d'accent, un seul
  bouton (« Essayer ORBE »).
- **Images** : ce sont des captures réelles de l'application. Après un changement
  d'écran, les refaire (après `npm run build` puis `npm run preview`, avec Playwright installé) :

  ```bash
  node scripts/captures.cjs http://localhost:4173/app/
  ```

- **Trois vues par sujet** : téléphone (jusqu'à 639 px), tablette (640 à 1023 px) et
  ordinateur (dès 1024 px). Chaque capture montre l'écran tel que l'application
  l'affiche à cette taille, presque à taille réelle : les textes gardent la même
  taille d'une image à l'autre. Sur téléphone, la colonne s'arrête à 520 px.
- **Un `<summary>` ou un bouton en `flex` ne contient qu'un seul bloc de texte** :
  sinon chaque mot balisé (`<span translate="no">ORBE</span>`) devient une colonne et
  la phrase s'éparpille. C'est le défaut qui touchait les questions.
- **Ce qu'elle affirme** : seulement ce que l'application fait. Ni prix, ni avis, ni
  nombre de clients. Si une fonction change, relire la page, en particulier la partie
  « Questions et réponses ».

### Mentions légales

Liens : bas de la page publique, et menu Plus de l'application (sur le site seulement).
Les informations de l'éditeur ne sont **jamais dans le code** : la page les lit dans les
réglages de Netlify au moment de la construction (`build/legal.ts`).

Dans Netlify : **Site configuration › Environment variables › Add a variable**, puis
**Deploys › Trigger deploy**.

| Variable | À mettre |
| --- | --- |
| `EDITEUR_NOM` | Prénom et nom, ou nom de la société |
| `EDITEUR_STATUT` | `EI` (micro-entrepreneur compris), `SAS au capital de 1 000 €`, ou `particulier` |
| `EDITEUR_SIREN` | 9 chiffres. Inutile pour un particulier |
| `EDITEUR_ADRESSE` | Adresse complète, sur une ligne |
| `EDITEUR_TELEPHONE` | Numéro de téléphone |
| `EDITEUR_EMAIL` | Adresse électronique de contact |
| `EDITEUR_DIRECTEUR` | Société seulement : la personne qui la représente |
| `EDITEUR_TVA` | Facultatif : numéro de TVA intracommunautaire |

- **Ne pas cocher « Contains secret values »** pour ces variables : elles s'affichent sur
  la page, et Netlify bloque une construction qui montre une valeur marquée secrète.
- Une information absente s'affiche « À compléter » et sort en avertissement dans le
  journal de construction. Rien n'est inventé.
- La partie « Données personnelles » décrit ce que le site fait aujourd'hui. **La relire et
  changer la date en bas de page** dès qu'on ajoute un compte utilisateur, un formulaire,
  une mesure d'audience, un cookie, ou qu'on change d'hébergeur ou d'IA.
- Ce texte est un modèle rédigé avec soin, pas un avis juridique.

## Direction visuelle

**Banque privée suisse, sobre et lumineuse dans le noir.**

- Fond anthracite chaud (`#0C0C0D`) avec deux halos très discrets, or et émeraude.
- **Or doux `#C9A86C`** réservé à l'essentiel : le chiffre héros, la page active,
  les courbes. **Émeraude** uniquement pour ce qui va bien (hausse, pièce à jour).
- Cartes « double cadre » (un plateau et son insert), grands rayons, beaucoup
  d'espace. Grille asymétrique 8/4 à partir de 1280 px, une colonne sur mobile.
- Les grilles se règlent sur la **largeur réelle du contenu** (`@container/page`),
  pas sur celle de l'écran : la barre latérale prend 248 px, et c'est ce qui
  faisait se chevaucher des éléments entre 1024 et 1180 px.
- Inter variable (demandée dans le brief), chiffres tabulaires, gros chiffres en
  graisse fine. La taille optique est fixée à la main (`opsz-20`, `opsz-32`) : le
  moteur WebKit, celui de Safari, ne la règle pas seul ici, et les titres y étaient
  plus larges de 12 %.
- Pas d'assertion arrière (`(?<=…)`, `(?<!…)`) dans les expressions régulières : avant
  Safari 16.4, une seule empêche toute l'application de se charger.
- Icônes Phosphor en trait fin. Mouvements lents et amortis (courbe
  `cubic-bezier(0.32, 0.72, 0, 1)`), désactivés si le système demande moins
  d'animation.
- Peu de texte : chaque écran commence par une phrase de synthèse, puis des
  graphiques ; le détail vient ensuite.

## Marque ORBE

Fichiers fournis dans le pack de marque, affichés tels quels en `<img>` (ratio
d'origine, sans filtre, sans halo ni ombre) :

| Fichier | Usage |
| --- | --- |
| `src/assets/brand/orbe-logo.svg` | Logo complet, barre latérale (36 px de haut) |
| `src/assets/brand/orbe-symbol.svg` | Symbole seul : en-tête mobile (32 px), icône d'onglet |
| `src/assets/brand/orbe-logo-dark.svg` | Variante pour fond clair (mot en `#17231E`), pas encore utilisée |
| `public/apple-touch-icon.png` | Icône d'application (écran d'accueil iPhone), symbole sur fond `#0C0C0D` |

- Le mot « ORBE » du logo fourni était du texte en police Inter : sur un
  ordinateur sans Inter, il se serait affiché en Arial. Il est converti en
  contours (Inter Medium, 190 px, interlettrage 20), au pixel près du rendu
  d'origine. Les fichiers originaux du pack sont gardés dans `brand/orbe/`.
- L'accent de l'interface reste l'or `#C9A86C` (choix validé) ; le vert du logo
  ne remplace pas les couleurs de l'app.
- Dans les textes, le nom s'écrit ORBE en capitales et est marqué
  `translate="no"` pour que la traduction automatique ne le change pas en « Orb ».

## Ce qui est réel et ce qui est simulé

| Élément | Statut |
| --- | --- |
| 24 foyers, actifs, pièces, échéances, signaux | Données fictives reprises de la v3 (`npm run data`) |
| Courbes d'évolution (encours, patrimoine, foyers) | **Historique simulé**, signalé sur chaque graphique ; la courbe finit sur le chiffre réel du jeu de données |
| Boutons d'action (« Envoyer au client », « Planifier le bilan »…) | **Simulés** : ils marquent la priorité comme traitée dans ce navigateur (`localStorage`), rien n'est envoyé |
| Assistant IA « Demander à ORBE » | **Réel** : vraies réponses d'un modèle (Mistral AI sur le site, Claude dans l'artefact claude.ai), calculées sur les données affichées |
| Mails rédigés par l'assistant | Brouillons à copier : l'assistant n'envoie rien et ne modifie aucune donnée |
| Connexion des utilisateurs, envoi d'e-mails | Absents. Aucun faux back-end |

« Réinitialiser la démo » (menu Plus) efface les actions simulées.

## Écrans de l'application (`/app/`)

| Route | Écran |
| --- | --- |
| `#aujourdhui` (ou vide) | Aujourd'hui : phrase du jour, courbe des encours, 3 KPI, 4 priorités, agenda |
| `#clients` | Clients : filtres, recherche, tri, vue Liste ou Répartition (carte proportionnelle) |
| `#client-c16` | Fiche client : courbe, ce qui demande ton attention, fil du dossier, répartition, pièces |
| `#patrimoine` | Patrimoine consolidé : courbe, composition, supports, établissements, concentration |
| `#conformite` | Conformité : taux, échéances par mois, état par pièce, liste par criticité |
| `#insights` | Insights : constats chiffrés et signaux regroupés par thème |
| Plus | Panneau : opérations en cours, équipe, à propos, réinitialisation |
| Ctrl K / ⌘ K | Assistant « Demander à ORBE » (aussi : barre latérale, bouton « Demander » de l'en-tête mobile et de la fiche client) |

## Assistant IA « Demander à ORBE »

Un panneau de conversation (à droite sur ordinateur, en feuille sur mobile).
On pose une question en français ; l'assistant consulte les données du cabinet
et répond court, avec des liens vers les fiches citées.

- **Exemples** : « Qui dois-je relancer en priorité cette semaine ? »,
  « Résume le dossier de Thierry avant le rendez-vous », « Rédige le mail de
  relance des pièces manquantes », « Quels foyers ont beaucoup de liquidités ? ».
- **Ouvert depuis une fiche client**, il sait de quel foyer on parle (étiquette
  « À propos de … », que l'on peut retirer).
- **Il ne devine pas les chiffres** : il appelle des outils qui lisent les
  données (synthèse du cabinet, recherche de foyers, fiche complète, échéances
  des pièces, signaux, opérations, agenda). Pendant la réponse, le panneau
  affiche ce qu'il consulte ; ensuite, une ligne « Consulté : … » le rappelle.
- **Il ne fait rien à ta place** : pas d'envoi, pas de modification. Les mails
  sont des brouillons, avec un bouton « Copier ».
- Les priorités marquées comme traitées ne lui sont plus proposées.
- La conversation reste ouverte pendant la navigation et s'efface au
  rechargement de la page : rien n'est stocké.

### Comment ça marche

```
Navigateur (données du cabinet)            Netlify                    Mistral AI
  question ─────────────────────────────▶  /api/chat  ─── clé ───▶  modèle
  ◀── « appelle l'outil fiche_foyer » ───                ◀────────
  exécute l'outil sur les données
  résultat ─────────────────────────────▶  /api/chat  ──────────▶  modèle
  ◀── réponse finale ────────────────────                ◀────────
```

- La **clé Mistral** reste sur le serveur (variable d'environnement Netlify),
  jamais dans le navigateur.
- Le serveur fixe le modèle, les consignes et la liste des outils ; il vérifie
  chaque requête (taille, nombre de messages, outils connus, origine du site).
- Chaque appel au serveur est court (une seule réponse du modèle), pour rester
  sous la limite de 10 secondes des fonctions Netlify.
- Dans l'artefact claude.ai, la même conversation passe par Claude (capacité
  « sample » de la page), sans serveur ni clé.

Fichiers : `src/lib/assistant/` (spec.ts : consignes et outils partagés ;
tools.ts : lecture des données ; engine.ts : boucle et fournisseurs ;
useAssistant.tsx : état), `src/components/assistant/` (panneau, affichage des
réponses), `netlify/functions/chat.mts` (serveur).

## Structure

```
index.html                Page publique (/)
app/index.html            Application (/app/)
mentions-legales/index.html  Mentions légales (/mentions-legales/)
src/
  assets/brand/           Logo, symbole et variante foncée ORBE
  styles/system.css       Design system commun : couleurs, rayons, typo, utilitaires
  styles/index.css        Feuille de l'application
  landing/                Page publique et mentions légales : feuille de style, anciennes
                          adresses, captures
  lib/                    Formatage, séries simulées, routeur, état, animations,
                          graduations (scale.ts), titres (titles.ts), retour à la
                          position de lecture (place.ts)
  data/
    snapshot.json         Données fictives exportées de la v3
    model.ts              Types, agrégats, files de priorités
  components/
    ui/                   Primitives : Card, StatusPill, Button, Segmented, Sheet, Toast
    charts/               AreaTrend, Sparkline, Ring, StackBar, Donut, Treemap (SVG maison)
    layout/Shell.tsx      Barre latérale, barre d'onglets mobile, en-têtes
    KpiCard, ClientRow, PriorityCard, DocStrip, Timeline
  screens/                Un fichier par écran
  lib/assistant/           Assistant IA : consignes, outils, boucle, état
  components/assistant/   Panneau de conversation, affichage des réponses
netlify/functions/chat.mts  Serveur de l'assistant (/api/chat → Mistral AI)
build/seo.ts              Balises SEO, robots.txt et sitemap.xml écrits à la construction
build/legal.ts            Informations de l'éditeur, lues dans les réglages Netlify
scripts/export-data.mjs   Régénère snapshot.json depuis la v3
scripts/captures.cjs      Refait les captures de la page publique
brand/orbe/               Fichiers d'origine du pack de marque (référence)
public/                   Icône d'application, image de partage (og.png), page 404
```

Chaque composant commence par un commentaire qui explique le choix de design.

## Commandes

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

```bash
npm run build:single
```

- `dev` : serveur local avec rechargement (sans l'assistant, qui a besoin de la
  fonction Netlify ; pour l'avoir en local : `netlify dev` avec la CLI Netlify).
- `build` : version de production des trois pages dans `dist/` (typecheck compris).
- `build:single` : l'application seule, en un fichier HTML autonome
  (`dist-single/app/index.html`) qui s'ouvre sans connexion par double clic.
- `data` : régénère les données depuis la v3.

## Déploiement Netlify

`netlify.toml` est prêt : base `prototypes/patrimia-v4`, commande
`npm run build`, dossier publié `dist`, fonctions dans `netlify/functions`.
Netlify sert `index.html` à `/`, `app/index.html` à `/app/` et
`mentions-legales/index.html` à `/mentions-legales/`. Dans l'application,
le routage se fait par ancre simple (`/app/#clients`) : aucune règle de redirection
n'est nécessaire.

**Le site doit être relié au dépôt GitHub** (pas déposé par glisser-déposer) :
c'est ce qui installe la fonction de l'assistant.

### Activer l'assistant (gratuit)

1. Créer un compte sur **console.mistral.ai** et choisir l'offre gratuite
   (« Experiment » / mode gratuit : vérification par téléphone, sans carte).
2. Dans **Admin › Privacy**, désactiver l'option qui autorise Mistral à utiliser
   les échanges pour entraîner ses modèles (activée par défaut sur l'offre
   gratuite).
3. Dans **API Keys**, créer une clé et la copier.
4. Dans Netlify : **Site configuration › Environment variables › Add a
   variable** : nom `MISTRAL_API_KEY`, valeur = la clé. Ne jamais la mettre dans
   le code ni dans un message.
5. Relancer un déploiement (**Deploys › Trigger deploy**).

L'en-tête du panneau affiche alors « Avec Mistral AI ». Sans clé, il affiche
« Pas encore activé » et l'explique.

Variables facultatives :

| Variable | Rôle |
| --- | --- |
| `MISTRAL_MODEL` | Modèle utilisé (par défaut `mistral-medium-latest` ; `mistral-small-latest` est plus rapide, `mistral-large-latest` plus fin) |
| `ALLOWED_ORIGINS` | Autres adresses autorisées à appeler `/api/chat`, séparées par des virgules (par défaut : le site lui-même) |

## Référencement (SEO)

Tout est écrit à la construction par `build/seo.ts`, à partir de l'adresse du
site. Netlify la fournit seul (variable `URL`) ; pour une autre adresse, définir
`SITE_URL` (par exemple `https://www.mon-domaine.fr`). Sans adresse connue,
rien n'est inventé : les balises qui en ont besoin sont omises.

| Élément | Où |
| --- | --- |
| Titre (55 caractères), description (143 caractères), texte de la page | `index.html` |
| Titre de l'onglet par écran (« Clients · ORBE ») | `src/lib/titles.ts` |
| Application et mentions légales non indexées (`noindex, follow`) | `app/index.html`, `mentions-legales/index.html` |
| Adresse canonique, Open Graph, Twitter, image 1200 × 630 | `build/seo.ts`, `public/og.png` |
| Données structurées WebSite et SoftwareApplication, sans prix ni avis | `build/seo.ts`, page publique seulement |
| `robots.txt`, `sitemap.xml` (la page publique seulement) | générés dans `dist/` |
| Page 404 (vraie erreur 404, non indexée) | `public/404.html` |

La page publique vise une recherche précise : **logiciel de conformité CGP**, avec le
vocabulaire du métier (DER, lettre de mission, profil investisseur, LCB-FT). Une seule
page récente ne suffit pas pour être bien classé : il faudra du temps, des liens depuis
d'autres sites, et des pages utiles sur des questions précises.

Le jour où l'application contient de vraies données, elle doit passer derrière une
connexion.

Après la mise en ligne : ajouter le site dans Google Search Console et y envoyer
`sitemap.xml`.

## Sécurité et vitesse

- En-têtes dans `netlify.toml` : politique de contenu stricte (aucun script
  extérieur), pas d'affichage dans le cadre d'un autre site, cache d'un an pour les
  fichiers dont le nom change à chaque version.
- L'assistant est limité à 60 requêtes par minute et par visiteur (une question
  en fait 2 ou 3), pour protéger le quota Mistral.
- Lighthouse, page publique : 100/100 dans toutes les catégories, sur mobile (réseau
  lent simulé, contenu principal à 1,5 s, 214 Ko) comme sur ordinateur (0,3 s).
- Lighthouse, mentions légales sur mobile : 100/100 en vitesse, accessibilité et bonnes
  pratiques (0,8 s, 83 Ko).
- Lighthouse, application sur mobile : entre 93 et 96/100 selon les mesures, contenu
  principal vers 2,6 s. Sa note SEO est basse exprès : elle demande à ne pas être indexée.

### Avant d'y mettre de vrais clients

- **Données personnelles** : les questions et les données consultées pour y
  répondre partent chez Mistral AI (société française).
  Le panneau le dit. Avec de vrais clients, il faut le prévoir dans le registre
  RGPD et l'information des clients, et passer à une offre payante de Mistral
  pour des garanties contractuelles (pas d'entraînement, conservation limitée).
- **Connexion** : l'application n'a pas encore de comptes utilisateurs. Avec de
  vraies données, il faut une connexion avant toute mise en ligne publique.
- **Quota** : l'offre gratuite de Mistral est limitée (limites non publiées ;
  de l'ordre d'une requête par seconde selon les retours d'utilisateurs). Une
  question en fait 2 ou 3. En cas de dépassement, l'assistant
  réessaie seul puis affiche « très sollicité ».

## Vérifications faites

- TypeScript strict sans erreur ; deux builds de production sans erreur.
- axe-core (WCAG 2.1 AA) : 0 violation sur les 8 routes, le panneau Plus et la
  vue Répartition, à 1440 px et 393 px.
- Mise en page : 77 combinaisons écran × largeur (320 à 1440 px et plus) sans
  chevauchement, texte écrasé ni débordement ; aucun texte coupé de 320 à 1440 px.
- Page publique : 235 contrôles (balises, texte, 8 anciennes adresses renvoyées vers
  l'application, ancres, images nettes et présentes, 19 tailles d'écran de 320 à 2560 px,
  clavier, sans JavaScript, impression, assistant depuis `/app/`), axe-core sans violation.
- Page publique dans deux moteurs, Chromium et WebKit (celui de Safari, version Linux
  2.52.6) : 25 largeurs de 320 à 1920 px, dont les largeurs d'iPad courantes en portrait,
  paysage et écran partagé. Mots éparpillés, débordements, bords alignés, cartes de même largeur, échelle
  des captures, largeur des titres. Pas d'essai sur un iPad réel.
- Mentions légales : 300 contrôles d'alignement (page vide, entrepreneur individuel, société
  et particulier, avec des informations inventées ; 25 largeurs ; Chromium et WebKit) et
  52 contrôles d'accessibilité, de clavier et de liens, axe-core sans violation.
- SEO de l'application, sécurité et graphiques : 39 contrôles (titres, plan des titres,
  404, en-têtes, affichage sans JavaScript, étiquettes de la courbe).
- Retour en arrière : 44 contrôles (position, filtres, focus, actualisation), sur
  ordinateur, mobile et fichier unique.
- Parcours clavier et souris : lien d'évitement, focus sur le titre à chaque
  changement de page, panneau qui garde le focus et se ferme avec Échap,
  action puis annulation, filtres, recherche vide, retour navigateur, page 404.
- Palette des graphiques vérifiée pour le daltonisme sur fond sombre.
- Assistant : 28 contrôles de la fonction serveur (faux Mistral : clé côté
  serveur, refus des requêtes invalides, erreurs 429 / 401 / 500, origine) ;
  47 contrôles du parcours complet dans Chromium avec la vraie fonction et un
  faux Mistral (outils exécutés sur les données, liens vers les fiches, texte du
  modèle jamais interprété comme HTML, arrêt, nouvel essai, limite de débit,
  boucle d'outils bornée, mobile, site sans clé) ; 12 contrôles de la voie
  Claude (artefact simulé) ; axe-core : 0 violation sur le panneau.
- Marque ORBE : 32 contrôles (titre, description, balises de partage, favicon,
  logo chargé au bon ratio sans filtre, symbole sur mobile à 393 et 320 px sans
  débordement, aucune mention de l'ancien nom dans les 6 écrans ni dans
  l'assistant, y compris pour les lecteurs d'écran) ; logo vectorisé comparé au
  logo d'origine (0,06 % de pixels différents, contre 5,4 % avec Arial) ;
  fichier unique : logo affiché hors ligne, aucune requête externe.

## Limites connues

- Mentions légales : les informations de l'éditeur sont à remplir dans Netlify avant
  l'ouverture au public.
- La page publique ne tutoie ni ne vouvoie ; l'application tutoie.
- Pas testé sur un vrai téléphone (seulement en émulation).
- La date du jour est figée avec les données fictives (19 décembre 2026).
- Les fonctions avancées de la v3 ne sont pas reprises ici.
- Assistant : pas encore testé avec une vraie clé Mistral (seulement avec un
  faux Mistral qui imite son format de réponse). Les limites exactes de
  l'offre gratuite ne sont pas publiées.
- En-têtes de sécurité et limite de débit vérifiés sur un serveur local qui imite
  Netlify, pas encore sur le vrai site.
- Pas de page de connexion ni de fond clair, donc la variante foncée du logo
  n'est pas encore utilisée.
