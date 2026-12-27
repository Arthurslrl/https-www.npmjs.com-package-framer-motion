import { FORMULES } from './formules';
import { SBrouillon, type Brouillon } from './schemas';
import type { Fait, FormuleId, Format, Inspiration, Projet } from './types';

const FORME: Record<Format, string> = {
  video: 'une vidéo verticale de 12 à 25 secondes (4 à 6 diapos)',
  diapos: 'un diaporama vertical TikTok (5 à 7 diapos)',
  carrousel: 'un carrousel Instagram ou LinkedIn (5 à 8 diapos)',
};

const CONTRAT = `{
  "formule": "avant_apres",
  "format": "video",
  "diapos": [
    { "genre": "accroche", "texte": "14 mots au plus, le mot fort entre *étoiles*" },
    { "genre": "bascule", "avant": "…", "apres": "…" },
    { "genre": "point", "texte": "…", "detail": "facultatif" },
    { "genre": "appel", "texte": "…", "mention": "Lien en bio" }
  ],
  "legende": "1 à 3 phrases, puis 2 ou 3 mots-dièse",
  "faits": ["id du fait utilisé"]
}`;

export const GENRES_DIAPO = 'accroche{texte,sur?} · point{texte,detail?} · bascule{avant,apres} · chiffre{valeur,legende} · avis{texte,auteur,note?} · liste{titre,lignes[2-6]} · dialogue{lignes[{de:"eux"|"nous",texte}]} · livraison{commande,texte} · appel{texte,mention?}';

export const REGLES = [
  'Pars uniquement des faits fournis. Aucun chiffre, avis, client ou délai qui n’y figure pas.',
  'Un avis se cite mot pour mot, avec sa signature. Tu peux le raccourcir en gardant une phrase entière.',
  'Pas de superlatif, pas de fausse urgence, pas de comparaison avec un concurrent.',
  'La première diapo est une accroche : concrète, comprise en une seconde, sans le nom du produit si possible.',
  'Une idée par diapo, des phrases courtes, des mots que le public emploie. Pas de jargon, pas d’emoji, pas de tiret long.',
  'La dernière diapo est un appel, avec une seule action.',
];

export function fiche(p: Projet): string {
  return [
    `Produit : ${p.nom}${p.url ? ` (${p.url})` : ''}`,
    ...p.angles.map((a) => `Sans lui, on finit par ${a.sinon}. Avec lui, on peut ${a.peut}.`),
    p.pour && `Public : ${p.pour}`,
    `Langue : ${p.langue === 'fr' ? 'français' : 'anglais'}${p.langue === 'fr' ? `, ${p.ton === 'tu' ? 'tutoiement' : 'vouvoiement'}` : ''}`,
    p.interdits.length ? `Mots interdits : ${p.interdits.join(', ')}` : '',
  ].filter(Boolean).join('\n');
}

export const decrireFait = (f: Fait) =>
  `- [${f.id}] (${f.type}, ${f.date.slice(0, 10)}${f.source.auteur ? `, ${f.source.auteur}` : ''}${f.source.note ? `, ${f.source.note}/5` : ''}) ${f.texte}${f.detail ? ` | ${f.detail}` : ''}`;

export interface Commande {
  projet: Projet;
  faits: Fait[];
  formule: FormuleId;
  format: Format;
  inspirations?: Inspiration[];
  /** Accroches déjà publiées, pour ne pas se répéter. */
  dejaDit?: string[];
}

/** La même commande sert au serveur MCP, à l'aperçu et au copier-coller dans n'importe quelle IA. */
export function consigne({ projet, faits, formule, format, inspirations = [], dejaDit = [] }: Commande): string {
  const f = FORMULES[formule];
  return [
    `Tu écris ${FORME[format]} pour faire connaître un produit.`,
    fiche(projet),
    `Faits disponibles :\n${faits.map(decrireFait).join('\n')}`,
    `Formule : « ${f.nom} ». ${f.resume}. Exemple d’accroche pour un autre produit : « ${f.exemple} ».`,
    inspirations.length ? `Accroches qui sortent du lot dans la niche (reprends la mécanique, jamais les mots) :\n${inspirations.slice(0, 5).map((i) => `- ${i.accroche}`).join('\n')}` : '',
    dejaDit.length ? `Déjà publié, à ne pas répéter :\n${dejaDit.slice(0, 8).map((x) => `- ${x}`).join('\n')}` : '',
    `Règles :\n${REGLES.map((r) => `- ${r}`).join('\n')}`,
    `Diapos possibles : ${GENRES_DIAPO}`,
    `Réponds avec ce JSON et rien d’autre :\n${CONTRAT.replace('"avant_apres"', `"${formule}"`).replace('"video"', `"${format}"`)}`,
  ].filter(Boolean).join('\n\n');
}

/** Lit la réponse collée depuis une IA, avec ou sans bloc de code autour. */
export function lireReponse(texte: string): { brouillon: Brouillon } | { erreur: string } {
  const debut = texte.indexOf('{');
  const fin = texte.lastIndexOf('}');
  if (debut < 0 || fin < debut) return { erreur: 'Aucun JSON trouvé. Colle la réponse entière de ton IA.' };
  let brut: unknown;
  try {
    brut = JSON.parse(texte.slice(debut, fin + 1).replace(/[\u201C\u201D](?=\s*[:,}\]])|(?<=[{[,:]\s*)[\u201C\u201D]/g, '"'));
  } catch {
    return { erreur: 'La réponse est coupée ou mal formée. Demande à ton IA de renvoyer le JSON complet.' };
  }
  const lu = SBrouillon.safeParse(brut);
  if (lu.success) return { brouillon: lu.data };
  const p = lu.error.issues[0]!;
  return { erreur: `Il manque quelque chose dans « ${p.path.join('.') || 'la réponse'} » : ${p.message}` };
}
