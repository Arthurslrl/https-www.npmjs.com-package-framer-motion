import type { TypeClient } from './types';

/** Plafond de la procédure simplifiée des petites créances, en centimes. */
export const PLAFOND_PETITES_CREANCES = 500_000;

export type VoieId = 'declaration' | 'contestee' | 'commerciale' | 'petites' | 'injonction';

export interface Situation {
  type: TypeClient;
  /** Principal et intérêts. */
  totalCentimes: number;
  /** Vous et votre client êtes tous les deux commerçants. */
  commercants: boolean;
  conteste: boolean;
  procedureCollective: boolean;
}

export interface Voie {
  id: VoieId;
  titre: string;
  resume: string;
  etapes: string[];
  cout: string;
  lien: { texte: string; url: string } | null;
}

export const VOIES: Record<VoieId, Voie> = {
  declaration: {
    id: 'declaration',
    titre: 'Déclarez votre créance',
    resume: 'Votre client est en redressement ou en liquidation. Les relances ne servent plus à rien : il faut se faire inscrire sur la liste des créanciers.',
    etapes: [
      'Trouvez le jugement d’ouverture sur bodacc.fr. Il donne le nom du mandataire ou du liquidateur.',
      'Envoyez-lui votre déclaration avec le dossier ci-dessous, en recommandé.',
      'Faites-le dans les deux mois qui suivent la publication au BODACC. Après, votre créance peut être écartée.',
    ],
    cout: 'Gratuit, hors envoi',
    lien: { texte: 'Lire la fiche sur justice.fr', url: 'https://www.justice.fr/fiche/declarer-creances-partenaire-commercial-procedure-collective' },
  },
  contestee: {
    id: 'contestee',
    titre: 'Réglez d’abord le désaccord',
    resume: 'Les procédures rapides ne marchent que si la facture n’est pas contestée. Ici, un juge devra trancher si vous ne trouvez pas d’accord.',
    etapes: [
      'Demandez au client d’écrire précisément ce qu’il conteste, et répondez pièce par pièce.',
      'Proposez une conciliation : un conciliateur de justice est gratuit.',
      'Sans accord, faites chiffrer l’action par un avocat avant de vous lancer.',
    ],
    cout: 'Conciliation gratuite',
    lien: null,
  },
  commerciale: {
    id: 'commerciale',
    titre: 'Commandement de payer, sans juge',
    resume: 'Entre commerçants, une facture non contestée peut devenir exécutoire sans procès, quel que soit son montant. C’est la procédure créée par la loi du 23 avril 2026.',
    etapes: [
      'Confiez le dossier ci-dessous à un commissaire de justice du ressort de la cour d’appel de votre client.',
      'Il lui signifie un commandement de payer. Votre client a un mois pour payer ou contester.',
      'S’il ne fait ni l’un ni l’autre, le greffe rend le procès-verbal exécutoire et la saisie devient possible.',
    ],
    cout: 'Frais mis à la charge du débiteur. Demandez au commissaire ce qu’il faut avancer.',
    lien: {
      texte: 'Lire les conditions',
      url: 'https://commissaire-justice.fr/actualites/recouvrement-des-creances-commerciales-incontestees-decret-dapplication-du-20-octobre-2026/',
    },
  },
  petites: {
    id: 'petites',
    titre: 'Procédure des petites créances',
    resume: 'Jusqu’à 5 000 €, un commissaire de justice peut obtenir l’accord de votre client et délivrer un titre exécutoire, sans tribunal.',
    etapes: [
      'Déposez votre demande auprès d’un commissaire de justice avec le dossier ci-dessous.',
      'Il invite votre client à participer. Votre client a un mois pour accepter.',
      'S’il accepte, vous signez un échéancier qui a valeur de titre. S’il refuse ou se tait, passez à l’injonction de payer.',
    ],
    cout: 'Quelques dizaines d’euros, à votre charge',
    lien: {
      texte: 'Lire la fiche sur justice.fr',
      url: 'https://www.justice.fr/fiche/recouvrement-amiable-procedure-simplifiee-recouvrement-petites-creances',
    },
  },
  injonction: {
    id: 'injonction',
    titre: 'Injonction de payer',
    resume: 'Un juge examine votre dossier sans convoquer votre client et peut ordonner le paiement.',
    etapes: [
      'Remplissez la requête : Cerfa 12946 pour le tribunal de commerce si vous êtes tous les deux commerçants ou artisans, Cerfa 12948 pour le tribunal judiciaire sinon.',
      'Joignez le dossier ci-dessous et déposez-la au tribunal du domicile ou du siège de votre client.',
      'Si le juge accepte, faites remettre l’ordonnance à votre client par un commissaire de justice dans les trois mois, sinon elle tombe. Votre client a ensuite un mois pour s’opposer.',
    ],
    cout: 'Gratuit au tribunal judiciaire, environ 30 à 40 € au tribunal de commerce, plus la remise de l’ordonnance',
    lien: { texte: 'Lire la fiche de la CCI', url: 'https://www.entreprises.cci-paris-idf.fr/fiches-pratiques/linjonction-de-payer' },
  },
};

export function voieConseillee(s: Situation): Voie {
  if (s.procedureCollective) return VOIES.declaration;
  if (s.conteste) return VOIES.contestee;
  if (s.type === 'entreprise' && s.commercants) return VOIES.commerciale;
  if (s.totalCentimes <= PLAFOND_PETITES_CREANCES) return VOIES.petites;
  return VOIES.injonction;
}
