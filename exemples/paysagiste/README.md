# Exemple de site pour un paysagiste

Site vitrine complet pour une entreprise fictive, « Hautebrande ». Il sert à montrer à un artisan ce qu'il obtiendrait.

- `src/contenu.js` : tout ce qui change d'un client à l'autre (nom, téléphone, prestations, chantiers, textes)
- `src/photos/` : les photos d'origine, à remplacer par celles du client
- `site/` : le site prêt à déposer chez un hébergeur de fichiers statiques
- `apercu/` : version en une seule page pour l'aperçu en ligne (non versionnée)

## Modifier puis reconstruire

```bash
npm install
```

```bash
npm run build
```

## Avant une vraie mise en ligne

1. Passer `exemple` à `false` dans `src/contenu.js` : retire le bandeau et autorise l'indexation.
2. Remplacer les photos, créées par intelligence artificielle, par celles des chantiers du client.
3. Brancher l'envoi du formulaire dans `src/site.js` : il valide la saisie mais n'envoie rien.
4. Compléter les mentions légales dans `src/pages.js` (SIRET, assurance, hébergeur).
5. Faire valider par le client chaque engagement affiché (garantie des plantes, délais, gratuité de la visite).

Polices Familjen Grotesk et Hanken Grotesk (licence OFL), icônes Phosphor (licence MIT).
