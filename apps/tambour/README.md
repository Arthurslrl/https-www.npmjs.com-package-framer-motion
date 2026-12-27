# Tambour

Tu livres. Tambour le fait savoir.

Colle une nouveauté, un avis client ou un chiffre. Tambour en fait une vidéo verticale, vérifie chaque affirmation, la programme, puis compte les visites, inscriptions et ventes qu'elle ramène.

## Lancer

Il faut Node 22.13 ou plus récent, et ffmpeg.

```bash
npm install
```

```bash
npm run dev
```

Le site s'ouvre sur http://localhost:5174, l'API sur le port 8787. Pour la version finale : `npm run build`, puis `npm start`.

| Commande | Rôle |
|---|---|
| `npm test` | Tests du domaine et du serveur |
| `npm run types` | Vérification TypeScript |
| `npm run build:apercu` | Version sans serveur : tout tourne dans la page |
| `npx tsx outils/lancement.ts lancement` | Fabrique les vidéos et le carrousel de lancement |

## Mettre en ligne

La fabrication des vidéos est la partie lourde : prévois au moins 2 Go de mémoire (estimation, à confirmer en charge). Copie `.env.example` en `.env`, remplis `DOMAINE` et `CLE_SECRETE`, puis :

```bash
docker compose up -d --build
```

Avant d'ouvrir au public, suis [la liste d'ouverture](docs/lancement.md).

## Comment c'est rangé

| Dossier | Contenu |
|---|---|
| `src/moteur` | Dessin des vidéos et musique. Le même code sert au navigateur et au serveur |
| `src/domaine` | Règles du produit : faits, rédaction, garde-fou, calendrier, résultats. Aucune dépendance au réseau |
| `src/api` | Routes, comptes, paiement, serveur MCP pour Claude, ChatGPT et Cursor |
| `src/serveur` | SQLite, accès réseau, fabrication des fichiers avec ffmpeg |
| `src/app`, `src/site` | Application et page d'accueil |

## Brancher son IA

L'adresse `https://TON-DOMAINE/mcp` est un serveur MCP avec connexion OAuth. L'IA y lit les faits, écrit les contenus et les range dans la semaine. Tout ce qu'elle écrit passe par le même garde-fou.

## Mesurer les clients

Chaque contenu a son lien suivi (`/l/…`) et chaque app un lien de bio (`/bio/…`). Pour compter les inscriptions, ajoute `t.js` au site de l'app puis appelle `tambour("inscription")`.

`t.js` n'écrit pas de cookie, mais garde le code du contenu dans `sessionStorage`. Selon l'usage, cela peut demander le consentement du visiteur. Avec `data-memoire="non"` sur la balise, il n'écrit rien : seule la page d'arrivée est alors reliée au contenu.
