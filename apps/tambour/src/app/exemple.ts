import { BOCAL } from './exemple-marque';
import { hasard } from '../moteur/temps';
import { CADENCE_DEPART, creneaux, formulesPour, type Compteur, type Contenu, type Fait, type FaitBrut, type FormuleId, type Inspiration, type Projet } from '../domaine';
import type { Env } from '../api/env';
import * as S from '../api/service';
import { ajouterInspiration } from '../api/app';

const J = 86_400_000;

/** Âge en jours, puis le fait. Bocal est une app imaginaire. */
const FAITS: [number, Omit<FaitBrut, 'date'>][] = [
  [27, { type: 'livraison', texte: 'Liste de courses automatique', detail: 'Ce qui manque s’ajoute tout seul', force: 2, source: { genre: 'github', brut: 'feat(courses): liste automatique', ref: '9c41a7e' } }],
  [24, { type: 'question', texte: 'On peut partager la liste avec son coloc ?', detail: 'Oui. Invite-le depuis les réglages. Vous voyez la même liste.', force: 2, source: { genre: 'manuel' } }],
  [21, { type: 'livraison', texte: 'Rappel la veille de la date', detail: 'Tu choisis l’heure de la notification', force: 3, source: { genre: 'github', brut: 'feat(rappels): la veille de la date', ref: '4be02d1' } }],
  [18, { type: 'avis', texte: 'Je ne jette presque plus rien depuis septembre. Et je sais enfin quoi cuisiner le mardi soir.', force: 3, source: { genre: 'appstore', auteur: 'Maïlys', note: 5 } }],
  [15, { type: 'livraison', texte: 'Recettes avec ce qui reste', detail: 'Trois idées à partir de ton frigo', force: 3, source: { genre: 'github', brut: 'feat(recettes): idées avec les restes', ref: 'a7730fb' } }],
  [12, { type: 'coulisse', texte: 'Le premier prototype était un tableur collé sur le frigo', force: 2, source: { genre: 'manuel' } }],
  [9, { type: 'avis', texte: 'Simple, joli, et ma fille s’en sert mieux que moi.', force: 3, source: { genre: 'appstore', auteur: 'Karim', note: 5 } }],
  [6, { type: 'chiffre', texte: '12 400 produits sauvés de la poubelle en novembre', force: 3, source: { genre: 'manuel' } }],
  [4, { type: 'livraison', texte: 'Widget sur l’écran d’accueil', detail: 'Les trois produits à finir, sans ouvrir l’app', force: 2, source: { genre: 'github', brut: 'feat(widget): produits à finir', ref: 'e18c9d4' } }],
  [2, { type: 'livraison', texte: 'Partager sa liste à deux', detail: 'Chacun coche depuis son téléphone', force: 3, source: { genre: 'github', brut: 'feat(liste): partage à deux', ref: '51fd6a0' } }],
  [1, { type: 'livraison', texte: 'Scan du ticket de caisse', detail: 'Bocal range tes courses et retient les dates', force: 3, source: { genre: 'github', brut: 'feat(scan): ticket de caisse', ref: 'c03b7e9' } }],
];
const ATTRAIT: Partial<Record<FormuleId, number>> = { avant_apres: 2.1, parole_client: 1.7, reponse: 1.3, preuve: 1.2, coulisses: 0.7, attendu: 0.6 };

/** Rejoue un mois d'activité avec le vrai code, à une horloge près. Les visites, elles, sont inventées. */
export function semerExemple(env: Env, regler: (d: Date | null) => void, compteId: string): Projet {
  const present = new Date();
  const alea = hasard('bocal');
  const { nom, url, ...couleurs } = BOCAL;
  const p: Projet = {
    id: 't_bocal', compteId, slug: 'bocal', nom, url, exemple: true,
    angles: [{ sinon: 'jeter des yaourts périmés', peut: 'voir ce qui périme avant de cuisiner' }, { sinon: 'fouiller ton frigo à 19 h', peut: 'choisir le dîner en ouvrant l’app' }, { sinon: 'racheter ce que tu as déjà', peut: 'savoir ce qui reste depuis le magasin' }],
    pour: 'Les foyers qui veulent moins jeter', ton: 'tu', langue: 'fr', marque: { nom, url, ...couleurs }, styles: ['affiche', 'blocs', 'direct', 'bulles'], son: 'marche',
    motsCles: ['antigaspi', 'cuisine', 'organisation'], interdits: ['zéro déchet'], captures: [], cadence: { ...CADENCE_DEPART, actif: true, pads: ['1-2', '2-0', '3-2', '4-3', '6-1', '7-3'] },
    fuseau: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris', mentionIa: false, creeLe: new Date(present.getTime() - 30 * J).toISOString(),
  };
  env.stock.ecrire('projets', p, compteId, p.slug);
  env.stock.ecrire('connexions', { id: 'x_bocal', projetId: p.id, genre: 'telephone', libelle: 'Partage depuis ton téléphone', reseaux: ['telephone'], reglages: {}, creeLe: p.creeLe }, p.id);
  env.stock.ecrire('crochets', { id: p.id, github: 'secret-de-l-exemple' }, p.id);

  const passes = creneaux(p.cadence, p.fuseau, new Date(present.getTime() - 26 * J), 26).filter((c) => c.date < present);
  let k = 0;
  const semer = (jusqua: Date) => { while (k < FAITS.length && present.getTime() - FAITS[k]![0] * J <= jusqua.getTime()) { const [age, f] = FAITS[k++]!; S.ajouterFaits(env, p, [{ ...f, date: new Date(present.getTime() - age * J).toISOString() }]); } };
  let i = 0;
  for (const place of passes) {
    regler(new Date(place.date.getTime() - 3600_000));
    semer(place.date);
    const faits = S.faitsDe(env, p.id);
    const deja = S.contenusDe(env, p.id);
    const libre = faits.flatMap((f: Fait) => formulesPour(f, faits, p).filter((x) => x !== 'recap' && !deja.some((c) => c.faits[0] === f.id && c.formule === x)).map((formule) => ({ f, formule })));
    const choix = libre[Math.floor(alea() * Math.min(5, libre.length))];
    if (!choix) continue;
    const c = S.composer(env, p, choix.f, { formule: choix.formule, format: i % 4 === 2 ? 'carrousel' : 'video', style: p.styles[i % p.styles.length], prevuLe: place.date.toISOString() });
    i++;
    regler(place.date);
    env.stock.ecrire('contenus', { ...c, statut: 'publie', publieLe: place.date.toISOString() } satisfies Contenu, p.id, c.code);
    env.stock.ecrire('publications', { id: `p_${c.id}`, projetId: p.id, contenuId: c.id, connexionId: 'x_bocal', reseau: 'telephone', statut: 'publiee', essais: 1, majLe: place.date.toISOString() }, p.id);
    const elan = (ATTRAIT[c.formule] ?? 1) * (0.55 + alea() * 0.9) * (c.format === 'video' ? 1.15 : 0.85);
    for (let j = 0; j < 9; j++) {
      const jour = new Date(place.date.getTime() + j * J);
      if (jour > present) break;
      const visites = Math.round(58 * elan * Math.exp(-j / 2.2) * (0.7 + alea() * 0.6));
      const inscriptions = Math.round(visites * (0.05 + alea() * 0.05));
      const ventes = alea() < inscriptions * 0.13 ? 1 : 0;
      if (!visites) continue;
      const id = `${c.id}:${jour.toISOString().slice(0, 10)}`;
      env.stock.ecrire('compteurs', { id, projetId: p.id, contenuId: c.id, jour: jour.toISOString().slice(0, 10), visites, bio: Math.round(visites * 0.3), inscriptions, ventes, montant: ventes * 2490 } satisfies Compteur, p.id);
    }
  }
  semer(present);
  regler(null);
  const repere = (n: number, d: Omit<Parameters<typeof ajouterInspiration>[2], 'origine'>) => env.stock.ecrire('inspirations', { ...ajouterInspiration(env, p, { ...d, origine: 'toi' }), creeLe: new Date(present.getTime() - n * J).toISOString() } as Inspiration, p.id);
  repere(9, { lien: 'https://www.tiktok.com/@exemple.cuisine/video/1', reseau: 'tiktok', accroche: 'Arrête de ranger tes œufs dans la porte', vues: 412000, habitude: 31000 });
  repere(5, { lien: 'https://www.instagram.com/reel/exemple2', reseau: 'instagram', auteur: 'exemple.frigo', accroche: 'POV : il est 20 h et tu ouvres le frigo', vues: 188000, habitude: 24000 });
  repere(3, { lien: 'https://www.tiktok.com/@exemple.budget/video/3', reseau: 'tiktok', accroche: 'Comment je fais mes courses pour la semaine', vues: 96000, habitude: 52000 });
  S.remplir(env, p, 7);
  for (const c of S.contenusDe(env, p.id).filter((c) => c.statut === 'a_valider').sort((a, b) => a.prevuLe!.localeCompare(b.prevuLe!)).slice(0, 2)) S.valider(env, p, c);
  return p;
}
