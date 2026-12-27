import { z } from 'zod';
import { IDS_FORMULES } from './formules';
import type { FormuleId } from './types';

const court = (max: number) => z.string().trim().min(1).max(max);
const couleur = z.string().regex(/^#[0-9a-f]{6}$/i, 'Couleur attendue au format #RRGGBB');

export const FORMATS = ['video', 'diapos', 'carrousel'] as const;
export const STYLES_IDS = ['affiche', 'direct', 'bulles', 'console', 'revue', 'blocs'] as const;
export const SONS_IDS = ['marche', 'soleil', 'club', 'nuit', 'tension', 'muet'] as const;
export const TYPES_FAIT = ['livraison', 'avis', 'chiffre', 'question', 'coulisse'] as const;

export const SDiapo = z.discriminatedUnion('genre', [
  z.object({ genre: z.literal('accroche'), texte: court(140), sur: z.string().trim().max(60).optional() }),
  z.object({ genre: z.literal('point'), texte: court(180), detail: z.string().trim().max(240).optional() }),
  z.object({ genre: z.literal('bascule'), avant: court(120), apres: court(120) }),
  z.object({ genre: z.literal('chiffre'), valeur: court(24), legende: court(160) }),
  z.object({ genre: z.literal('avis'), texte: court(260), auteur: court(80), note: z.number().min(1).max(5).optional() }),
  z.object({ genre: z.literal('liste'), titre: court(80), lignes: z.array(court(90)).min(2).max(6) }),
  z.object({ genre: z.literal('dialogue'), lignes: z.array(z.object({ de: z.enum(['eux', 'nous']), texte: court(160) })).min(1).max(6) }),
  z.object({ genre: z.literal('ecran'), texte: court(120), image: z.string().max(120).optional() }),
  z.object({ genre: z.literal('livraison'), commande: court(90), texte: court(120) }),
  z.object({ genre: z.literal('appel'), texte: court(120), mention: z.string().trim().max(80).optional() }),
]);

export const SDiapos = z.array(SDiapo).min(1).max(10);

/** Ce qu'une IA doit rendre : le contenu, et les faits sur lesquels il s'appuie. */
export const SBrouillon = z.object({
  formule: z.enum(IDS_FORMULES as [FormuleId, ...FormuleId[]]),
  format: z.enum(FORMATS).default('video'),
  style: z.enum(STYLES_IDS).optional(),
  diapos: SDiapos.min(3),
  legende: z.string().trim().min(1).max(2200),
  faits: z.array(z.string().max(60)).max(10).default([]),
});
export type Brouillon = z.infer<typeof SBrouillon>;

export const SMarque = z.object({ nom: court(40), url: z.string().trim().max(200), fond: couleur, encre: couleur, accent: couleur, logo: z.string().max(120).optional() });

const heure = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Heure attendue au format 18:15');
export const SCadence = z.object({
  heures: z.tuple([heure, heure, heure, heure]),
  pads: z.array(z.string().regex(/^[1-7]-[0-3]$/)).max(28).transform((l) => [...new Set(l)]),
  actif: z.boolean(),
  validation: z.enum(['toujours', 'si_verifie']),
  redacteur: z.enum(['integre', 'mon_ia']),
});

export const SFuseau = z.string().max(60).refine((f) => {
  try {
    new Intl.DateTimeFormat('fr', { timeZone: f });
    return true;
  } catch {
    return false;
  }
}, 'Fuseau horaire inconnu');

export const SProjet = z.object({
  nom: court(40),
  url: z.string().trim().max(200).default(''),
  angles: z.array(z.object({ sinon: z.string().trim().min(3).max(120), peut: z.string().trim().min(3).max(120) })).max(6).default([]),
  pour: z.string().trim().max(120).default(''),
  ton: z.enum(['tu', 'vous']).default('tu'),
  langue: z.enum(['fr', 'en']).default('fr'),
  marque: SMarque,
  styles: z.array(z.enum(STYLES_IDS)).min(1).max(6),
  son: z.enum(SONS_IDS).default('marche'),
  motsCles: z.array(z.string().trim().max(40)).max(12).default([]),
  interdits: z.array(z.string().trim().max(60)).max(30).default([]),
  captures: z.array(z.string().max(120)).max(8).default([]),
  cadence: SCadence,
  fuseau: SFuseau.default('Europe/Paris'),
  mentionIa: z.boolean().default(false),
  depot: z.string().trim().max(140).optional(),
  appStore: z.object({ id: z.string().regex(/^\d{5,14}$/), pays: z.string().regex(/^[a-z]{2}$/) }).optional(),
});

export const SFait = z.object({
  type: z.enum(TYPES_FAIT),
  texte: z.string().trim().min(3).max(600),
  detail: z.string().trim().max(400).optional(),
  force: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(2),
  date: z.iso.datetime({ offset: true }).optional(),
  source: z.object({
    genre: z.enum(['github', 'appstore', 'site', 'manuel', 'ia', 'api']).default('manuel'),
    ref: z.string().max(140).optional(),
    url: z.string().max(400).optional(),
    auteur: z.string().max(80).optional(),
    note: z.number().min(1).max(5).optional(),
    brut: z.string().max(200).optional(),
  }).default({ genre: 'manuel' }),
});

export const SInspiration = z.object({
  lien: z.string().trim().max(400),
  accroche: court(240),
  auteur: z.string().trim().max(80).optional(),
  vues: z.number().int().min(0).max(1e11).optional(),
  habitude: z.number().int().min(0).max(1e11).optional(),
  note: z.string().trim().max(400).optional(),
});

/** Message lisible pour la première erreur de saisie. */
export function erreurLisible(e: z.ZodError): string {
  const p = e.issues[0]!;
  const ou = p.path.join('.');
  return ou ? `${ou} : ${p.message}` : p.message;
}
