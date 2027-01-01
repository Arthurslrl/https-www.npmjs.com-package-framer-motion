---
name: image-chatgpt
description: Génère ou modifie de vraies images avec GPT Image, le modèle de ChatGPT, via l'API d'OpenAI. À utiliser dès qu'une image est demandée ou nécessaire (photo de site, illustration, visuel de réseau social, fond, maquette, logo exploratoire, retouche d'une image fournie), même si l'utilisateur ne nomme pas ChatGPT. Pas pour les icônes d'interface, les graphiques de données ou les schémas, à faire en SVG ou en code.
---

# Images avec ChatGPT

Générer directement, sans demander quel outil utiliser. Depuis la racine du dépôt :

```bash
python3 .claude/skills/image-chatgpt/scripts/image.py "PROMPT" -o chemin/image.webp
```

| Option | Valeurs | Défaut |
|---|---|---|
| `--modele` | `fin` (rendu final), `rapide` (essais) | `fin` |
| `--taille` | `LARGEURxHAUTEUR` en multiples de 16, ou `auto` | `1536x1024` |
| `--qualite` | `low`, `medium`, `high`, `xhigh`, `max` | `medium` |
| `--fond` | `auto`, `opaque`, `transparent` (PNG ou WebP) | `auto` |
| `-r` | image à modifier ou à suivre, répétable | |
| `-n` | nombre de variantes, 1 à 10 | `1` |

Un appel peut durer plusieurs minutes : lui donner un délai de 300 secondes.

## Méthode

1. **Écrire le prompt** comme un brief à un photographe : usage prévu, décor, sujet,
   lumière, matières, cadrage, place libre pour le texte, puis ce qui doit être absent.
   Reprendre la palette et le style du projet. Éviter « superbe, 8K, cinématique ».
   Un texte à afficher se met entre guillemets, en quelques mots. Dans une page web, garder
   les titres en HTML plutôt que dans l'image.
2. **Choisir la taille** selon l'emplacement : `1536x1024` pour une section, `1920x1088`
   pour un bandeau, `1088x1920` pour une story, `1088x1360` pour un post Instagram.
3. **Enregistrer** dans le dossier d'images du projet, sous un nom parlant. WebP pour une
   photo de site, PNG pour un visuel à retoucher.
4. **Regarder l'image** avec Read avant de la livrer : mains, texte, objets en trop, cadrage.
   Si un défaut est visible, corriger avec `-r` ou relancer une fois, puis montrer le
   résultat et dire ce qui reste imparfait.
5. **Livrer** : l'envoyer à l'utilisateur, ou l'intégrer à la page avec `alt`, `width` et `height`.

Pour une retouche, écrire ce qui change, puis ce qui doit rester identique.

## Coût

Chaque image est facturée sur le compte API d'OpenAI, à part de l'abonnement ChatGPT.
Jusqu'à 4 images par demande, générer directement. Au-delà, ou en `xhigh`, `max` ou 4K,
annoncer le nombre d'images et attendre l'accord, même si un autre skill impose une image
par section.

## En cas d'échec

Ne pas basculer en silence vers un autre générateur ni livrer une image factice.

- **401 ou 403, ou hôte bloqué** : aucune clé valide. En session cloud, appeler
  `request_credential` pour `api.openai.com`, type `bearer`. Sur un ordinateur, demander
  de définir `OPENAI_API_KEY` dans le terminal. Ne jamais faire coller la clé dans le chat.
- **429, quota ou facturation** : le crédit API est à vérifier sur platform.openai.com.
- **Organisation à vérifier** : la vérification se fait dans les réglages du compte OpenAI.
- **Refus de modération** : dire ce qui a été refusé et proposer une autre formulation.
