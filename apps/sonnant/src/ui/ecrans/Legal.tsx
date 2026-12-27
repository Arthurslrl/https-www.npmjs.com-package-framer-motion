import { EDITEUR, NOM } from '../../config';
import { Entete } from '../base';
import type { Route } from '../routes';

const ligne = (valeur: string, manque: string) => valeur || `[${manque}, à compléter avant la mise en vente]`;

export function Legal({ route }: { route: Route }) {
  return (
    <>
      <Entete titre="Informations légales" route={route} />
      <div className="legal">
        <h2>Confidentialité</h2>
        <p>{`Vos factures, vos clients et vos coordonnées sont enregistrés sur votre appareil. ${NOM} ne les envoie nulle part et n’en a aucune copie. Si la sauvegarde de votre téléphone est active, Apple ou Google les copient dans votre compte, comme pour vos autres applications. Il n’y a ni publicité, ni mesure d’audience, ni traceur.`}</p>
        <p>Quand vous envoyez un message ou un document, il part de votre propre messagerie, vers la personne que vous choisissez. Vous êtes responsable des données de vos clients que vous saisissez.</p>
        <p>
          Si vous passez à Pro, le paiement est traité par Stripe sur le web, et par Apple ou Google avec RevenueCat dans les applications. Nous recevons l’état de votre abonnement, jamais votre numéro de carte. Vos reçus sont conservés dix ans, comme la loi l’impose.
        </p>
        <p>{`Pour accéder à ces données de paiement, les corriger ou les faire supprimer, écrivez à ${ligne(EDITEUR.email, 'e-mail de contact')}. Vous pouvez aussi saisir la CNIL.`}</p>

        <h2>Conditions d’utilisation</h2>
        <p>{`${NOM} calcule les pénalités de retard à partir des informations que vous saisissez et des taux publiés, et prépare des textes. C’est un outil : il ne remplace pas le conseil d’un avocat ou d’un commissaire de justice, et ne recouvre aucune somme à votre place. Relisez chaque document avant de l’envoyer.`}</p>
        <p>La version gratuite suit deux factures à la fois. Pro est un abonnement mensuel ou annuel, au prix affiché au moment de l’achat. Il se renouvelle automatiquement jusqu’à sa résiliation, possible à tout moment dans les réglages. L’accès reste ouvert jusqu’à la fin de la période payée.</p>
        <p>Si vous êtes consommateur, vous disposez de quatorze jours pour vous rétracter et être remboursé, en écrivant à l’adresse ci-dessus. Pour un achat dans un store, la demande se fait auprès d’Apple ou de Google.</p>
        <p>Ces conditions sont soumises au droit français.</p>

        <h2>Mentions légales</h2>
        <p>
          {ligne(EDITEUR.nom, 'nom de l’éditeur')}
          <br />
          {ligne(EDITEUR.statut, 'statut juridique')}
          <br />
          {ligne(EDITEUR.adresse, 'adresse')}
          <br />
          {`SIRET ${ligne(EDITEUR.siret, 'numéro')}`}
          <br />
          {ligne(EDITEUR.email, 'e-mail de contact')}
        </p>
        <p>{`Hébergement du site : ${EDITEUR.hebergeur}`}</p>
      </div>
    </>
  );
}
