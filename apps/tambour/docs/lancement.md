# Ouvrir Tambour au public

## Avant la première inscription

- [ ] **Nom.** Vérifier « Tambour » à l'INPI (classes 9, 35 et 42) et prendre le domaine. Une recherche web n'a montré aucun logiciel du même nom, ce qui ne suffit pas.
- [ ] **Éditeur.** Remplir `src/site/editeur.ts` : nom, statut, adresse, contact, hébergeur. Les mentions légales en dépendent.
- [ ] **Textes juridiques.** Faire relire conditions et politique de données. Ce sont des bases, pas un avis d'avocat.
- [ ] **Clé secrète.** `openssl rand -hex 32` dans `.env`, avec une copie en lieu sûr.
- [ ] **E-mails.** Compte Resend et domaine vérifié. Sans lui, « Mot de passe oublié » n'envoie rien.
- [ ] **Paiement.** Quatre prix Stripe, webhook `/crochets/paiement`, un achat de test complet.
- [ ] **Sorties.** Publier une vraie vidéo sur chaque réseau annoncé, avec un compte de test.
- [ ] **Sauvegarde.** Copier chaque jour le volume `donnees`.
- [ ] **Code.** Passer le dépôt en privé avant de vendre.

## Les dix premiers clients

Cible : une personne qui a une app en ligne, livre chaque semaine et ne poste presque jamais.

1. Repérer 30 apps avec une mise à jour récente et un compte social endormi.
2. Fabriquer leur vidéo à partir de leur dernière note de version publique.
3. L'envoyer avec une phrase : « Tu as sorti ça mardi, je t'en ai fait une vidéo. Elle est à toi. »
4. Proposer Solo à ceux qui la publient.

Signal attendu : 3 vidéos publiées sur 30 envoyées. En dessous, revoir le rendu avant d'ajouter des fonctions. Ce seuil est mon estimation.

## La première semaine de contenu

`npx tsx outils/lancement.ts lancement` fabrique quatre contenus prêts à publier.

| Jour | Contenu | Légende |
|---|---|---|
| Lundi | `1-tu-livres.mp4` | Tu as sorti une nouveauté cette semaine. Qui le sait ? |
| Mardi | `2-pas-de-faux-chiffre.mp4` | J'ai demandé « 10 000 clients ravis ». Refusé : pas de source. |
| Jeudi | `3-commit-en-video.mp4` | Mon dernier commit, en vidéo. |
| Samedi | `4-carrousel-cinq-idees` | Rien à poster ? Garde celui-ci. |

Tambour doit aussi être son propre client : une nouveauté livrée, une vidéo publiée, et les résultats montrés tels qu'ils sont.

## À décider avec les premiers retours

- **Prix.** 19 € suit le marché. Si personne ne discute le prix, il est trop bas.
- **TikTok en direct.** Demander l'audit seulement si les clients refusent Upload-Post.
- **Anglais.** Les contenus existent déjà en anglais, l'interface non.
