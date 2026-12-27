import { CADENCE_DEPART } from '../src/domaine/cadence';
import type { Contenu, Fait, Projet } from '../src/domaine/types';

export const projet = (plus: Partial<Projet> = {}): Projet => ({
  id: 'p1', compteId: 'c1', slug: 'bocal', nom: 'Bocal', url: 'https://bocal.app',
  angles: [{ sinon: 'jeter des yaourts périmés', peut: 'voir ce qui périme avant de cuisiner' }, { sinon: 'fouiller son frigo à 19 h', peut: 'choisir le dîner en dix secondes' }], pour: 'Les familles qui veulent moins gaspiller',
  ton: 'tu', langue: 'fr', marque: { nom: 'Bocal', url: 'https://bocal.app', fond: '#1F7A4D', encre: '#10231A', accent: '#FFC531' },
  styles: ['affiche', 'direct', 'blocs'], son: 'marche', motsCles: ['anti gaspi', 'cuisine', 'organisation'], interdits: [], captures: [],
  cadence: CADENCE_DEPART, fuseau: 'Europe/Paris', mentionIa: false, creeLe: '2026-12-01T08:00:00.000Z', ...plus,
});

export const fait = (plus: Partial<Fait> = {}): Fait => ({
  id: 'f1', projetId: 'p1', type: 'livraison', texte: 'Scan du ticket de caisse', detail: 'Bocal range tes courses et retient les dates',
  source: { genre: 'github' }, date: '2026-12-20T10:00:00.000Z', force: 3, creeLe: '2026-12-20T10:00:00.000Z', ...plus,
});

export const contenu = (plus: Partial<Contenu> = {}): Contenu => ({
  id: 'k1', projetId: 'p1', format: 'video', style: 'affiche', son: 'marche', langue: 'fr', formule: 'avant_apres',
  diapos: [{ genre: 'accroche', texte: 'Tu finis encore par jeter des yaourts ?' }, { genre: 'point', texte: 'Scanne ton ticket' }, { genre: 'appel', texte: 'Essaie Bocal' }],
  legende: 'Nouveau dans Bocal.', faits: ['f1'], origine: 'integre', statut: 'a_valider', code: 'abc234', verif: { etat: 'vert', points: [], prouve: [] }, assumes: [],
  creeLe: '2026-12-20T10:00:00.000Z', majLe: '2026-12-20T10:00:00.000Z', ...plus,
});
