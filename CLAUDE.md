# Instructions pour Claude

## Création de sites web / interfaces (UI)

Pour **toute** demande de création, refonte ou modification d'un site web, d'une page,
d'une landing page, d'une app ou d'un composant UI — même si le prompt ne le précise pas :

1. **Choisir d'abord la direction visuelle** d'après la demande, puis lire seulement les
   skills qui la servent (dans `.claude/skills/`) avant d'écrire du code :
   - landing page, portfolio ou site marketing : `design-taste-frontend` (il exclut
     lui-même les dashboards, les tableaux de données et les interfaces produit)
   - direction de style, une seule : `high-end-visual-design`, `minimalist-ui`,
     `industrial-brutalist-ui` ou `gpt-taste`
   - site ou app qui existe déjà : `redesign-existing-projects`
   - identité visuelle ou logo : `brandkit`
   - création d'un `DESIGN.md` : `stitch-design-taste`
   - images de maquette, si un outil de génération d'images est disponible :
     `imagegen-frontend-web`, `imagegen-frontend-mobile` ou `image-to-code`
   - toujours : `full-output-enforcement` (code complet, sans placeholders)

   Pour une retouche ponctuelle, suivre le style déjà en place dans le projet.
2. **Consulter la bibliothèque `design-md/`** : si la demande évoque une marque ou un style
   (ex. « style Stripe », « comme Linear »), lire le `DESIGN.md` du dossier correspondant dans
   `design-md/`. Le nom du dossier peut porter une extension : `linear.app`, `mistral.ai`, `x.ai`.
   Si un `DESIGN.md` existe à la racine du projet, il fait autorité.
3. **Synthétiser, ne pas empiler** : les skills de style se contredisent (minimaliste vs
   brutaliste, etc.). Retenir **une direction visuelle principale** adaptée à la demande ;
   si deux skills chargés se contredisent, suivre celui de cette direction. Indiquer
   brièvement dans la réponse quelle direction a été retenue et pourquoi.
4. **Vérifier à la fin** avec `web-design-guidelines` (accessibilité, UX) et corriger les
   problèmes trouvés avant de livrer.

Si l'utilisateur nomme explicitement un skill ou un style dans son prompt, celui-ci prime
sur le choix automatique.

## Images

Dès qu'une image est demandée ou nécessaire, la générer directement avec le skill
`image-chatgpt` (GPT Image, le modèle de ChatGPT), sans demander quel outil utiliser.
C'est aussi l'outil de génération des skills `imagegen-*`, `image-to-code`, `brandkit` et
`design-taste-frontend`. Si l'utilisateur nomme un autre générateur, celui-ci prime.
