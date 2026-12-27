# Sonnant

L'app qui fait payer les factures en retard. Elle calcule au centime ce qu'un client doit (pénalités de retard et indemnité de 40 €), prépare chaque relance, puis la mise en demeure et le dossier pour le commissaire de justice ou le tribunal.

Pour les indépendants, les artisans et les micro-entreprises en France.

| | Gratuit | Pro : 39 € par an ou 5,90 € par mois |
|---|---|---|
| Factures en retard suivies | 2 | sans limite |
| Calcul, relances e-mail, SMS et WhatsApp | oui | oui |
| Décompte en PDF | avec la mention Sonnant | sans mention |
| Mise en demeure et dossier en PDF | non | oui |

Les factures restent sur l'appareil. Il n'y a ni compte, ni base de données, donc presque aucun coût fixe.

## Essayer

Il faut Node 24.

```bash
npm install
```

```bash
npm run dev
```

**Sur un iPhone** : ouvrez l'adresse du site dans Safari, puis Partager et « Sur l'écran d'accueil ». Tant que la vente n'est pas branchée, Pro s'y ouvre sans payer (`VITE_PRO_ESSAI` dans `netlify.toml`).

**Sur un téléphone Android** : ouvrez l'onglet Actions du dépôt, « Sonnant », puis « Run workflow ». Une fois l'exécution finie, téléchargez `sonnant-test-android`. L'APK de l'archive s'installe directement. Dans cette version, Pro s'ouvre sans payer : elle sert à tester, jamais à publier.

## Vendre sur le web

C'est le chemin le plus court vers un premier paiement. L'app s'ajoute à l'écran d'accueil du téléphone depuis le navigateur.

1. **Statut.** Il faut un numéro SIRET pour encaisser. Une micro-entreprise suffit.
2. **Stripe.** Créez un produit « Sonnant Pro » avec deux prix récurrents : 39 € par an et 5,90 € par mois. Notez les deux identifiants `price_…` et la clé secrète. Activez le portail client (Paramètres, Billing, Portail client) avec la résiliation autorisée, et les reçus par e-mail.
3. **Clés de licence.** `npm run cles` crée la paire de clés. Gardez une copie hors ligne de `LICENCE_CLE_PRIVEE` et ne la changez plus : toutes les licences en dépendent.
4. **Netlify.** Copiez dans le site toutes les variables de `.env.example`, puis relancez un déploiement. La clé de licence éteint d'elle-même le mode d'essai.
5. **Contrôle.** `npm run lancement` liste tout ce qui manque encore. Il doit répondre « Tout est prêt ».
6. **Premier achat.** Faites un vrai achat avec votre carte, vérifiez que Pro s'ouvre, puis remboursez-le dans Stripe.

Tant que la clé de licence manque, le site reste en mode d'essai : Pro s'ouvre sans payer et l'écran le dit. N'en faites pas la publicité avant l'étape 5.

## Publier dans les stores

| | Google Play | App Store |
|---|---|---|
| Compte | 25 $ une fois | 99 $ par an |
| Matériel | un ordinateur | un Mac avec Xcode |
| Contrainte | un nouveau compte personnel doit d'abord faire tester l'app par des volontaires | validation manuelle à chaque version |

1. Remplacez `fr.sonnant.app` par votre identifiant définitif dans `capacitor.config.ts`, `android/app/build.gradle`, `android/app/src/main/res/values/strings.xml`, le dossier du fichier `MainActivity` et le projet Xcode. Il ne se change plus après la première publication.
2. Dans chaque store, créez deux abonnements (annuel et mensuel) aux mêmes prix.
3. Dans [RevenueCat](https://www.revenuecat.com), créez un droit nommé exactement `pro`, rattachez-y les deux abonnements, puis une offre par défaut avec les paquets « annual » et « monthly ». Reportez les clés publiques dans `VITE_REVENUECAT_ANDROID` et `VITE_REVENUECAT_IOS`.
4. `npm run mobile` construit l'app et met à jour les deux projets.
5. Android : ouvrez `android/` dans Android Studio, puis Build, Generate Signed App Bundle. Sauvegardez la clé de signature à deux endroits.
6. iOS : ouvrez `ios/App/App.xcodeproj` dans Xcode, choisissez votre équipe, puis Product, Archive.

Un abonnement pris sur le web n'ouvre pas Pro dans les applications des stores, et inversement.

## Entretenir

**Deux fois par an, vers le 1er janvier et le 1er juillet**, ajoutez les nouveaux taux dans `src/domaine/taux.json` :

- `bce` : taux de refinancement de la Banque centrale européenne en vigueur ce jour-là, en centièmes de pour cent (2,90 % s'écrit `290`) ;
- `legal` : taux d'intérêt légal entre professionnels, publié par arrêté au Journal officiel.

Les applications déjà installées lisent ce fichier sur le site, sans mise à jour des stores. Tant qu'un taux manque, l'app garde le dernier connu et le signale.

**Un client a perdu Pro en changeant d'appareil** : il copie son lien d'activation depuis l'ancien (Réglages, Sonnant Pro). S'il ne l'a plus, retrouvez son paiement dans Stripe, ouvrez la session de paiement et envoyez-lui `https://votre-site/?achat=cs_live_…`.

**Sur iPhone**, l'app s'installe depuis Safari : Partager, puis « Sur l'écran d'accueil ». Trois limites viennent d'Apple :

- Safari peut effacer les données d'un site non ouvert pendant 7 jours. L'app installée y échappe, et Sonnant propose donc de l'installer.
- L'app installée ne voit ni les factures ni l'abonnement enregistrés dans Safari. On les emporte avec une sauvegarde, et avec le lien d'activation à coller dans Réglages, Sonnant Pro.
- La version web n'envoie pas de notification. Chaque étape peut être ajoutée à l'agenda du téléphone.

**Les règles juridiques** (procédures, montants, délais) sont dans `src/domaine/suites.ts` et `src/domaine/penalites.ts`. Faites-les relire par un juriste avant la mise en vente, puis une fois par an.

## Vérifier

```bash
npm test
```

```bash
npm run test:e2e
```

Le premier contrôle le calcul, les dates, les textes, les licences et les formulaires. Le second ouvre l'app dans un navigateur et joue les parcours complets, achat compris, avec un faux Stripe. Les deux tournent aussi à chaque envoi sur GitHub. Les applications Android et iOS se compilent et s'essaient à la demande : onglet Actions, « Sonnant », « Run workflow ».

## Organisation

- `src/domaine` : les règles (calcul, étapes, procédures, textes), sans aucun écran
- `src/etat` : les données et leur enregistrement
- `src/pro` : licence, Stripe et stores
- `src/pdf` : les trois documents
- `src/ui` : les écrans
- `netlify` : les trois fonctions de paiement
- `outils` : clés, icônes, contrôle avant lancement
