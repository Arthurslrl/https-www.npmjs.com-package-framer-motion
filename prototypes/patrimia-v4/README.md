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

## Direction visuelle

**Banque privée suisse, sobre et lumineuse dans le noir.**

- Fond anthracite chaud (`#0C0C0D`) avec deux halos très discrets, or et émeraude.
- **Or doux `#C9A86C`** réservé à l'essentiel : le chiffre héros, la page active,
  les courbes. **Émeraude** uniquement pour ce qui va bien (hausse, pièce à jour).
- Cartes « double cadre » (un plateau et son insert), grands rayons, beaucoup
  d'espace. Grille asymétrique 8/4 à partir de 1280 px, une colonne sur mobile.
- Inter variable (demandée dans le brief), chiffres tabulaires, gros chiffres en
  graisse fine.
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

## Écrans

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
src/
  assets/brand/           Logo, symbole et variante foncée ORBE
  styles/index.css        Design system : couleurs, rayons, typo, utilitaires
  lib/                    Formatage, séries simulées, routeur, état, animations
  data/
    snapshot.json         Données fictives exportées de la v3
    model.ts              Types, agrégats, files de priorités
  components/
    ui/                   Primitives : Card, StatusPill, Button, Segmented, Sheet, Toast
    charts/               AreaTrend (Recharts), Sparkline, Ring, StackBar, Donut, Treemap
    layout/Shell.tsx      Barre latérale, barre d'onglets mobile, en-têtes
    KpiCard, ClientRow, PriorityCard, DocStrip, Timeline
  screens/                Un fichier par écran
  lib/assistant/           Assistant IA : consignes, outils, boucle, état
  components/assistant/   Panneau de conversation, affichage des réponses
netlify/functions/chat.mts  Serveur de l'assistant (/api/chat → Mistral AI)
scripts/export-data.mjs   Régénère snapshot.json depuis la v3
brand/orbe/               Fichiers d'origine du pack de marque (référence)
public/                   Icône d'application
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
- `build` : version de production dans `dist/` (typecheck compris).
- `build:single` : un seul fichier HTML autonome dans `dist-single/index.html`,
  qui s'ouvre sans connexion par double clic.
- `data` : régénère les données depuis la v3.

## Déploiement Netlify

`netlify.toml` est prêt : base `prototypes/patrimia-v4`, commande
`npm run build`, dossier publié `dist`, fonctions dans `netlify/functions`.
Le routage se fait par ancre simple (`#clients`), aucune règle de redirection
n'est nécessaire. Les anciennes adresses `#/clients/c16` restent reconnues.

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
- Aucun débordement horizontal à 393, 768, 1024, 1280 et 1440 px.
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

- Pas testé sur un vrai téléphone (seulement en émulation).
- Le fichier JavaScript pèse environ 300 Ko compressé (Recharts surtout).
  Acceptable pour une démo, à découper si l'app grandit.
- Les fonctions avancées de la v3 ne sont pas reprises ici.
- Assistant : pas encore testé avec une vraie clé Mistral (seulement avec un
  faux Mistral qui imite son format de réponse). Les limites exactes de
  l'offre gratuite ne sont pas publiées.
- Pas d'image d'aperçu pour les partages (og:image) : il faut l'adresse
  définitive du site. Pas de page de connexion ni de fond clair, donc la
  variante foncée du logo n'est pas encore utilisée.
