import type { FormuleId, TypeFait } from './types';

export interface Formule {
  nom: string;
  resume: string;
  /** Exemple d'accroche, montré dans l'app et donné à l'IA. */
  exemple: string;
  types: TypeFait[];
  /** Le rédacteur intégré sait l'écrire. Les autres demandent une IA. */
  integre: boolean;
}

export const FORMULES: Record<FormuleId, Formule> = {
  avant_apres: { nom: 'Avant, après', resume: 'La galère d’avant, puis la vie avec le produit', exemple: 'Tu finis encore par jeter des yaourts ?', types: ['livraison'], integre: true },
  arret: { nom: 'Arrête de', resume: 'Nommer le geste inutile, puis montrer mieux', exemple: 'Arrête de fouiller ton frigo à 19 h', types: ['livraison'], integre: true },
  et_si: { nom: 'Et si', resume: 'Une question qui ouvre une envie', exemple: 'Et si tu voyais ce qui périme avant de cuisiner ?', types: ['livraison'], integre: true },
  attendu: { nom: 'Pièce manquante', resume: 'Annoncer une nouveauté comme un manque comblé', exemple: 'Il manquait ça à Bocal', types: ['livraison'], integre: true },
  recap: { nom: 'Le récap', resume: 'Plusieurs nouveautés dans une seule liste', exemple: '4 nouveautés dans Bocal', types: ['livraison'], integre: true },
  coulisses: { nom: 'Coulisses', resume: 'Montrer le travail en train de se faire', exemple: 'Livré cette semaine', types: ['livraison', 'coulisse'], integre: true },
  parole_client: { nom: 'Parole de client', resume: 'Un avis réel, cité mot pour mot', exemple: 'On n’aurait pas mieux dit', types: ['avis'], integre: true },
  preuve: { nom: 'Le chiffre', resume: 'Un résultat mesuré, en grand', exemple: 'On a compté', types: ['chiffre'], integre: true },
  reponse: { nom: 'On répond', resume: 'Une vraie question et sa réponse, en messages', exemple: 'On peut partager la liste ?', types: ['question'], integre: true },
  erreur: { nom: 'L’erreur', resume: 'Le réflexe que tout le monde a, et ce qu’il coûte', exemple: 'Tu ranges les yaourts au mauvais endroit', types: ['livraison', 'question', 'coulisse'], integre: false },
  tuto: { nom: 'Le tuto', resume: 'Trois étapes, applicables tout de suite', exemple: 'Vider son frigo en trois étapes', types: ['livraison', 'question'], integre: false },
  mythe: { nom: 'Idée reçue', resume: 'Une croyance répandue, corrigée', exemple: 'Un yaourt périmé se jette ? Pas toujours', types: ['question', 'chiffre'], integre: false },
  histoire: { nom: 'L’histoire', resume: 'Un moment vécu, avec un début et une chute', exemple: 'J’ai codé ça un dimanche soir', types: ['coulisse', 'livraison', 'avis'], integre: false },
  pov: { nom: 'Mise en situation', resume: 'Le spectateur est dans la scène', exemple: 'Il est 19 h, ton frigo est plein, tu commandes', types: ['livraison', 'question'], integre: false },
};

export const IDS_FORMULES = Object.keys(FORMULES) as FormuleId[];
