# Zoom infini

Vidéo générée entièrement par le code : aucune image ni banque de sons.
On part d'une galaxie et on plonge sans coupure à travers dix mondes, jusqu'à
retrouver la même galaxie dans le noyau d'un atome. La boucle est exacte.

galaxie → système stellaire → planète → île → prairie → fleur → goutte de rosée → cellule → ADN → atome → galaxie…

## Relancer un rendu

    pip install numpy pillow moderngl
    python3 render.py --fps 60 --out image.mp4        # 1920×1080
    python3 son.py son.wav
    ffmpeg -i image.mp4 -i son.wav -c:v copy -c:a aac -b:a 256k -shortest zoom-infini.mp4

Il faut un pilote OpenGL 4.5 avec EGL. Sans carte graphique, Mesa (llvmpipe) suffit : compter environ une heure.

- Autre format : `-W 1080 -H 1920` pour du vertical.
- Contrôler quelques images : `--sheet planche.png --zs 5:1.2,7:0.9` (monde:zoom local).
- Vitesse et ordre des mondes : `RATE` et `WORLDS` en tête de `render.py`.

## Principe

Chaque monde est un shader (`shaders/NN_nom.glsl`) dont l'origine est le point visé.
Le monde suivant y est emboîté, réduit d'un facteur fixe ; tous partagent la même caméra.
Les animations ne dépendent que du temps local de chaque monde, d'où le raccord parfait de la dernière image à la première.
Le son suit la même règle : mixage circulaire et glissando de Shepard-Risset (une descente qui n'arrive jamais).
