import { formulesPour, lireTexte, rediger, type Fait, type Projet } from '../domaine';
import type { Format, Marque, Scenario, StyleId } from '../moteur';
import { BOCAL } from '../app/exemple-marque';

const DATE = '2026-12-01T09:00:00.000Z';
const ANGLES: Projet['angles'] = [{ sinon: 'jeter des yaourts périmés', peut: 'voir ce qui périme avant de cuisiner' }];
const AUTRES = ['#2B4BFF', '#D7263D', '#0E7C86', '#7A3E9D'];

export function marqueDe(nom: string): Marque {
  if (nom === BOCAL.nom) return BOCAL;
  const i = [...nom].reduce((s, c) => s + c.charCodeAt(0), 0) % AUTRES.length;
  return { nom, url: '', fond: AUTRES[i]!, encre: '#14131A', accent: '#FFD84D' };
}
export const projetDe = (nom: string): Projet => ({
  id: 'd', compteId: 'd', slug: 'd', nom, url: nom === BOCAL.nom ? BOCAL.url : '', angles: nom === BOCAL.nom ? ANGLES : [], pour: '', ton: 'tu', langue: 'fr', marque: marqueDe(nom), styles: ['affiche'], son: 'marche',
  motsCles: [], interdits: [], captures: [], cadence: { heures: ['08:10', '12:20', '18:15', '21:05'], pads: [], actif: false, validation: 'toujours', redacteur: 'integre' }, fuseau: 'Europe/Paris', mentionIa: false, creeLe: DATE,
});
export const faitsDe = (texte: string): Fait[] => lireTexte(texte, DATE).map((f, i) => ({ ...f, id: `f${i}`, projetId: 'd', creeLe: DATE }));

/** Le vrai rédacteur et le vrai moteur, sans compte ni serveur. */
export function mettreEnScene(nom: string, texte: string | Fait, style: StyleId, format: Format = 'video'): Scenario {
  const projet = projetDe(nom.trim() || 'Ton app');
  const fait = typeof texte === 'string' ? faitsDe(texte)[0] : texte;
  const diapos = fait && formulesPour(fait, [], projet).length
    ? rediger({ projet, fait, formule: formulesPour(fait, [], projet)[0]!, pourLe: DATE }).diapos
    : [{ genre: 'accroche' as const, texte: fait?.texte ?? 'Raconte ta *nouveauté*' }, { genre: 'appel' as const, texte: projet.nom }];
  return { format, style, son: 'marche', langue: 'fr', marque: projet.marque, diapos };
}
