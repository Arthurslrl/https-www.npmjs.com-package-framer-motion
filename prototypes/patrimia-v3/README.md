# Patrimia v3 : poste de pilotage patrimonial

Prototype d'application pour cabinets de conseil en gestion de patrimoine (CGP), family offices
et banque privée. Toutes les données sont **inventées** : aucun client, montant ou document réel.

## Apparence

- **Thème sombre** (le seul thème) : fond zinc très sombre, surfaces bordées d'un filet, rayons de 6 à 8 px,
  aucune ombre hors des fenêtres. Une seule couleur d'accent, l'émeraude, pour l'action principale et ce qui est acquis.
  Le rouge (retard) et l'ambre (vigilance) sont des statuts, toujours accompagnés d'un texte ou d'une forme.
- Polices : Geist pour tout le texte, chiffres en chasse fixe ; Geist Mono pour les touches et les petites étiquettes.
- **Ordinateur (1280 px et plus)** : panneau latéral avec le cabinet, la recherche, les rubriques et leurs compteurs,
  des vues enregistrées et le compte. **Tablette** : barre haute. **Téléphone (860 px et moins)** : barre d'onglets en bas.
- Le gris tertiaire `#71717a` sert aux icônes ; les petits libellés utilisent `#8a8a93` pour garder un contraste suffisant.

## Ouvrir en local

Aucune installation n'est nécessaire.

- **Le plus simple** : double-cliquez sur `index.html`. L'application s'ouvre dans votre navigateur.
- **Avec un petit serveur** (recommandé pour tester comme en ligne) : dans ce dossier, lancez

  ```bash
  python3 -m http.server 8000
  ```

  puis ouvrez http://localhost:8000.

Les modifications faites pendant la démo restent dans le navigateur (stockage local). Pour revenir
à l'état de départ : menu de l'avatar en haut à droite, puis « Réinitialiser la démo ».

## Publier sur Netlify

**Glisser-déposer (2 minutes, sans compte Git)**

1. Allez sur https://app.netlify.com/drop.
2. Glissez le dossier `patrimia-v3` entier (celui qui contient `index.html`).
3. Netlify donne une adresse publique du type `https://nom-au-hasard.netlify.app`.

**Depuis GitHub (mise à jour automatique à chaque modification)**

1. Sur Netlify : « Add new site », puis « Import an existing project », puis choisissez ce dépôt.
2. Réglages de build :
   - Base directory : `prototypes/patrimia-v3`
   - Build command : laisser vide
   - Publish directory : `prototypes/patrimia-v3` (ou `.` si la base est déjà ce dossier)
3. Déployez. Le fichier `netlify.toml` fournit déjà ces réglages et quelques en-têtes de sécurité.

Il n'y a rien à compiler : ce sont des fichiers HTML, CSS et JavaScript simples.

## Ce qui fonctionne vraiment, ce qui reste une démonstration

| Fonction | État |
|---|---|
| Navigation, fiches, tableaux, filtres, tris, recherche transversale (⌘K / Ctrl K) | Fonctionne |
| Signaux calculés à partir des données (échéances, liquidités, concentration, transmission, clause bénéficiaire, bilan, rendez-vous) | Fonctionne, règles réglables dans Réglages |
| Reporter, écarter avec motif, annuler, marquer fait | Fonctionne, tracé dans le journal |
| Opérations : création, étapes, exécution qui met à jour le patrimoine | Fonctionne |
| Campagnes de renouvellement : sélection, mails, relances, classement | Fonctionne dans l'application. **Aucun mail n'est réellement envoyé** |
| Espace client et signature | Démonstration : rien ne quitte la page, pas de signature électronique certifiée |
| Lecture IA d'un dossier ou d'une image | Réelle uniquement quand l'application tourne dans Claude (artefact). Ailleurs, résultats simulés et signalés « IA simulée » |
| Connexions (logiciel de patrimoine, messagerie, dossier partagé, signature) | Simulées, rien n'est connecté |
| Comptes, mots de passe, plusieurs utilisateurs | Absents : pas de serveur ni d'authentification |
| Sauvegarde | Uniquement dans le navigateur utilisé (stockage local) |

## Organisation des fichiers

```
index.html            page unique
css/patrimia.css      système visuel sombre (palette zinc, accent émeraude)
js/icons.js           icônes Phosphor « light » (licence MIT), intégrées pour fonctionner hors ligne
js/data.js            cabinet et 24 foyers fictifs
js/data-plus.js       conjoints, objectifs, rendez-vous, notes, opérations
js/core.js            règles métier, état, stockage, IA (sans affichage)
js/intel.js           signaux et recherche
js/ui.js              composants : statuts, graphiques, dialogues, panneau, palette
js/actions.js         actions déclenchées par les boutons
js/panels.js          contenu du panneau latéral
js/v-*.js             écrans : Aujourd'hui, Clients, Fiche, Patrimoine, Conformité, Opérations, Documents, Réglages, Espace client
js/app.js             panneau latéral ou barre haute, navigation, rendu, raccourcis clavier
```

## Raccourcis clavier

- `⌘K` / `Ctrl K` ou `/` : rechercher ou agir
- `g` puis `a`, `c`, `p`, `k`, `o`, `d` : Aujourd'hui, Clients, Patrimoine, Conformité, Opérations, Documents
- `?` : liste des raccourcis
- `Échap` : fermer le panneau ou la fenêtre
