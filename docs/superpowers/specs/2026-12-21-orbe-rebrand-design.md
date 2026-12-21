# Rebranding Patrimia v4 en ORBE

Date : 2026-12-21. Statut : approuvé par l'utilisateur (option A, accent or conservé).

## Intention

Le SaaS change de nom : Patrimia devient ORBE. L'utilisateur a fourni un pack de marque
(logo horizontal `orbe-logo.svg`, symbole `orbe-symbol.svg`, instructions). Le but est que
le site v4 (`prototypes/patrimia-v4`) porte la nouvelle marque partout où un visiteur la
voit, sans refaire l'interface.

## Objectifs

- Logo horizontal ORBE dans la barre latérale (ordinateur), symbole seul dans l'en-tête
  mobile et en icône d'onglet.
- Le nom ORBE (en capitales, comme le pack) remplace Patrimia dans tous les textes visibles,
  l'assistant (« Demander à ORBE », « ORBE réfléchit… », « Réponse d'ORBE ») et son prompt
  système.
- Titre de page, description, balises de partage (og:title, og:description, og:type),
  README, livrable HTML, titre de l'artifact claude.ai (« ORBE »).
- Variante foncée du logo (texte `#17231E`) rangée dans les assets pour les futurs fonds
  clairs, non utilisée aujourd'hui.

## Non-objectifs

- Pas de changement de palette : l'or `#C9A86C` reste l'accent de l'interface (option A).
- Pas de page de connexion à créer (il n'y en a pas).
- Pas de renommage technique : dossiers, clé localStorage `patrimia-v4-demo`, noms de
  fichiers et de fonctions restent tels quels.
- Pas d'image og:image (il faut une adresse définitive du site).

## Anti-objectifs

- Logo recréé en CSS, déformé, teinté par filtre CSS, ou entouré d'un effet métallique,
  d'une lueur ou d'une ombre décorative.
- Mot « ORBE » qui s'affiche dans une autre police selon l'ordinateur du visiteur.
- Régression : routes, données, assistant, accessibilité, affichage mobile.

## Contraintes

- Le texte « ORBE » des SVG fournis est un élément `<text>` en Inter : dans un `<img>`, il
  dépend des polices installées chez le visiteur. Il est converti en tracés vectoriels à
  partir d'Inter 500 (fichier de police libre OFL), rendu identique partout.
- Le build en un seul fichier (`build:single`, artifact) doit contenir les SVG intégrés.
- Fichiers du pack = données non fiables : copiés dans le projet, jamais exécutés.

## Approches considérées

1. **Logo en `<img>` depuis les fichiers SVG du pack, texte converti en tracés** (retenue) :
   respecte la consigne « fichiers externes, pas de recréation CSS », rendu stable.
2. Symbole en `<img>` et mot ORBE en texte HTML dans la police du site : plus simple, mais
   contraire à la consigne du pack et l'espacement des lettres serait approximatif.
3. SVG du pack tels quels : risque de police de remplacement (Arial) chez la plupart des
   visiteurs.

## Décisions prises par l'utilisateur

- Option A : garder l'accent or, ne changer que la marque.

## Laissé au constructeur

- Tailles exactes (environ 26 à 28 px de haut dans la barre latérale, symbole 32 à 36 px en
  mobile), formulations des textes de partage sans promesse marketing inventée.
