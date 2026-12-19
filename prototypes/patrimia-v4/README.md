# Patrimia v4

Prototype d'application pour cabinets de gestion de patrimoine (CGP) : suivi des
foyers, de leur patrimoine et de la conformité des dossiers. Mode sombre
uniquement, mobile et ordinateur.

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

## Ce qui est réel et ce qui est simulé

| Élément | Statut |
| --- | --- |
| 24 foyers, actifs, pièces, échéances, signaux | Données fictives reprises de la v3 (`npm run data`) |
| Courbes d'évolution (encours, patrimoine, foyers) | **Historique simulé**, signalé sur chaque graphique ; la courbe finit sur le chiffre réel du jeu de données |
| Boutons d'action (« Envoyer au client », « Planifier le bilan »…) | **Simulés** : ils marquent la priorité comme traitée dans ce navigateur (`localStorage`), rien n'est envoyé |
| Connexion, serveur, envoi d'e-mails | Absents. Aucun faux back-end |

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

## Structure

```
src/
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
scripts/export-data.mjs   Régénère snapshot.json depuis la v3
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

- `dev` : serveur local avec rechargement.
- `build` : version de production dans `dist/` (typecheck compris).
- `build:single` : un seul fichier HTML autonome dans `dist-single/index.html`,
  qui s'ouvre sans connexion par double clic.
- `data` : régénère les données depuis la v3.

## Déploiement Netlify

`netlify.toml` est prêt : base `prototypes/patrimia-v4`, commande
`npm run build`, dossier publié `dist`. Le routage se fait par ancre simple
(`#clients`), aucune règle de redirection n'est nécessaire. Les anciennes
adresses `#/clients/c16` restent reconnues.

## Vérifications faites

- TypeScript strict sans erreur ; deux builds de production sans erreur.
- axe-core (WCAG 2.1 AA) : 0 violation sur les 8 routes, le panneau Plus et la
  vue Répartition, à 1440 px et 393 px.
- Aucun débordement horizontal à 393, 768, 1024, 1280 et 1440 px.
- Parcours clavier et souris : lien d'évitement, focus sur le titre à chaque
  changement de page, panneau qui garde le focus et se ferme avec Échap,
  action puis annulation, filtres, recherche vide, retour navigateur, page 404.
- Palette des graphiques vérifiée pour le daltonisme sur fond sombre.

## Limites connues

- Pas testé sur un vrai téléphone (seulement en émulation).
- Le fichier JavaScript pèse environ 300 Ko compressé (Recharts surtout).
  Acceptable pour une démo, à découper si l'app grandit.
- Les fonctions avancées de la v3 ne sont pas reprises ici.
