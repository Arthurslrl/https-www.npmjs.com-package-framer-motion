import { sansBalises } from '../moteur/texte';
import { textesDe } from '../moteur/temps';
import { langueDe, normaliser } from './langue';
import type { Contenu, Diapo, Fait, GenrePoint, Gravite, Point, Projet, Verification } from './types';

type Averifier = Pick<Contenu, 'diapos' | 'legende' | 'faits'> & { id?: string };
type Voisin = Pick<Contenu, 'id' | 'diapos'>;

interface Bloc {
  ou: number | 'legende';
  texte: string;
  diapo?: Diapo;
}

const SUPERLATIFS = /\b(?:l[ea] meilleure?s?|n[°o]\s?1|numéro (?:1|un)|l[ea] plus (?:rapide|simple|puissante?|complète?|avancée?|utilisée?)s?(?: du marché| au monde)?|la seule (?:app|solution)|le seul (?:outil|logiciel)|révolutionnaires?|inégalée?s?|sans équivalent|garantie?s?|à coup sûr|sans aucun risque|the best|number one|#1|the only (?:app|tool)|revolutionary|guaranteed|risk[- ]free|game[- ]changer)(?![\p{L}])/giu;
const URGENCE = /\b(?:plus que|only)\s+\d+\s*(?:h(?:eures?)?|jours?|places?|minutes?|hours?|days?|spots?)\b|\b(?:dernière chance|dépêche[- ]toi|dépêchez[- ]vous|offre limitée|avant qu[’']il ne soit trop tard|stock limité|last chance|hurry|limited (?:time|offer)|ends (?:tonight|soon))(?![\p{L}])|\bpendant\s+\d+\s*(?:h|heures|jours)\s+(?:seulement|uniquement)/giu;
const COMPARAISON = /\b(?:mieux que|meilleure? que|contrairement à|plus \p{L}+ que|alternative à|better than|unlike|faster than|alternative to)\s+((?:\p{Lu}[\p{L}\p{N}.]+)(?:\s\p{Lu}[\p{L}\p{N}.]+)?)/gu;
const POPULARITE = /\b(?:vous (?:nous )?l[’']avez (?:tous |toutes )?demandée?|tout le monde (?:en parle|l[’']adore|l[’']utilise)|des milliers d[e’']|des centaines d[e’']|la plupart de nos (?:clients|utilisateurs)|viral(?:e)?|everyone(?: is| loves| uses)|thousands of|hundreds of|most of our (?:users|customers)|you asked for (?:it|this))(?![\p{L}])/giu;

/** Un nombre et son unité collée : « 12 400 », « 38 % », « 4,8/5 », « 2 h », « 19 € ». */
const NOMBRE = /(?<![\p{L}\p{N}.,/#-])(\d{1,3}(?:[ \u00A0\u202F]\d{3})+|\d+(?:[.,]\d+)?)([ \u00A0\u202F]?(?:%|€|\$|k€|k|M|x|×|fois|\/\s?\d+))?(?![\p{L}\p{N}])/gu;
/** Nombres sans enjeu : une heure de la journée, une année, un total que le lecteur peut compter lui-même. */
const HEURE = /(?:^|\s)(?:à\s|at\s)?\d{1,2}\s?(?:h(?:\s?\d{2})?|:\d{2}|am|pm)(?![\p{L}\p{N}])/giu;

const valeurDe = (n: string) => n.replace(/[ \u00A0\u202F]/g, '').replace(',', '.');

export function nombresDe(texte: string): { extrait: string; valeur: string }[] {
  const net = texte.replace(HEURE, ' ').replace(/\b(?:19|20)\d{2}\b/g, ' ');
  return [...net.matchAll(NOMBRE)].map((m) => ({ extrait: `${m[1]}${m[2] ?? ''}`.trim(), valeur: valeurDe(m[1]!) }));
}

function trigrammes(t: string): Set<string> {
  const mots = normaliser(sansBalises(t)).split(' ').filter(Boolean);
  const s = new Set<string>();
  for (let i = 0; i < mots.length - 2; i++) s.add(mots.slice(i, i + 3).join(' '));
  if (mots.length && mots.length < 3) s.add(mots.join(' '));
  return s;
}

/** Part de suites de trois mots communes aux deux contenus, entre 0 et 1. */
export function ressemblance(a: Diapo[], b: Diapo[]): number {
  const A = trigrammes(a.flatMap(textesDe).join(' '));
  const B = trigrammes(b.flatMap(textesDe).join(' '));
  if (!A.size || !B.size) return 0;
  let communs = 0;
  for (const x of A) if (B.has(x)) communs++;
  return communs / Math.min(A.size, B.size);
}

const MOTS_MAX: Partial<Record<Diapo['genre'], number>> = { accroche: 14, point: 34, chiffre: 22, avis: 32, liste: 40, dialogue: 48, bascule: 26, ecran: 16, livraison: 24, appel: 14 };

export function verifier(contenu: Averifier, projet: Pick<Projet, 'nom' | 'angles' | 'pour' | 'interdits' | 'langue'>, faits: Fait[], voisins: Voisin[] = []): Verification {
  const points: Point[] = [];
  const prouve: Verification['prouve'] = [];
  const vus = new Set<string>();
  const ajouter = (genre: GenrePoint, gravite: Gravite, ou: Point['ou'], extrait: string, message: string) => {
    const id = `${genre}:${ou}:${normaliser(extrait).slice(0, 60)}`;
    if (vus.has(id)) return;
    vus.add(id);
    points.push({ id, genre, gravite, ou, extrait, message });
  };

  const blocs: Bloc[] = [
    ...contenu.diapos.map((diapo, i) => ({ ou: i, texte: sansBalises(textesDe(diapo).filter(Boolean).join(' · ')), diapo })),
    { ou: 'legende', texte: contenu.legende.replace(/#[\p{L}\p{N}]+/gu, ' ') },
  ];
  const sources = faits.filter((f) => !f.archive).map((f) => ({ f, brut: normaliser(`${f.texte} ${f.detail ?? ''}`), nombres: new Set(nombresDe(`${f.texte} ${f.detail ?? ''}`).map((n) => n.valeur)) }));
  const promesse = new Set(nombresDe(`${projet.nom} ${projet.angles.map((a) => `${a.sinon} ${a.peut}`).join(' ')} ${projet.pour}`).map((n) => n.valeur));
  const nLignes = new Set(contenu.diapos.flatMap((d) => (d.genre === 'liste' ? [String(d.lignes.length)] : [])));
  nLignes.add(String(contenu.diapos.filter((d) => d.genre === 'point').length));

  for (const { ou, texte, diapo } of blocs) {
    if (diapo?.genre !== 'avis') {
      const corps = diapo?.genre === 'livraison' ? diapo.texte : texte;
      for (const { extrait, valeur } of nombresDe(corps)) {
        const source = sources.find((s) => s.nombres.has(valeur));
        if (source) prouve.push({ extrait, faitId: source.f.id });
        else if (!promesse.has(valeur) && !nLignes.has(valeur) && !(Number(valeur) <= 3 && !/[%€$x×/]/.test(extrait)))
          ajouter('chiffre', 'bloque', ou, extrait, `« ${extrait} » n’apparaît dans aucun de tes faits. Ajoute la source, ou retire le chiffre.`);
      }
    } else {
      const cite = normaliser(diapo.texte.replace(/…/g, ' '));
      const source = sources.find((s) => s.f.type === 'avis' && cite.length > 5 && s.brut.includes(cite));
      if (!source) ajouter('avis', 'bloque', ou, diapo.texte, 'Cet avis n’existe dans aucune source. Un faux avis expose à 2 ans de prison et 300 000 € d’amende (articles L121-4 et L132-2 du Code de la consommation).');
      else {
        prouve.push({ extrait: diapo.texte, faitId: source.f.id });
        if (diapo.note && source.f.source.note && diapo.note > source.f.source.note) ajouter('avis', 'bloque', ou, `${diapo.note}/5`, `La note d’origine est ${source.f.source.note}/5.`);
        const nom = normaliser(source.f.source.auteur ?? '');
        if (nom && !normaliser(diapo.auteur).includes(nom)) ajouter('avis', 'alerte', ou, diapo.auteur, `Dans la source, l’avis est signé « ${source.f.source.auteur} ».`);
      }
    }
    if (diapo?.genre !== 'avis') {
      const cites = diapo?.genre === 'livraison' ? diapo.texte : texte;
      for (const m of cites.matchAll(/[«“"]\s*([^»”"]{18,}?)\s*[»”"]/g)) {
        const cite = normaliser(m[1]!.replace(/…/g, ' '));
        const source = sources.find((s) => s.brut.includes(cite));
        if (source) prouve.push({ extrait: m[1]!, faitId: source.f.id });
        else if (diapo?.genre !== 'dialogue') ajouter('avis', 'alerte', ou, m[1]!, 'Cette citation ne se trouve dans aucun fait. Qui l’a dite ?');
      }
    }
    for (const m of texte.matchAll(SUPERLATIFS)) ajouter('superlatif', 'alerte', ou, m[0], `« ${m[0]} » ne se prouve pas. Décris plutôt ce que ça change.`);
    for (const m of texte.matchAll(URGENCE)) ajouter('urgence', 'alerte', ou, m[0], 'Une fausse urgence est une pratique trompeuse (article L121-4 du Code de la consommation). Garde-la seulement si la date limite est réelle.');
    for (const m of texte.matchAll(COMPARAISON)) if (normaliser(m[1]!) !== normaliser(projet.nom)) ajouter('comparaison', 'alerte', ou, m[0], `Comparer avec ${m[1]} demande un critère objectif et vérifiable (article L122-1).`);
    for (const m of texte.matchAll(POPULARITE)) ajouter('source', 'alerte', ou, m[0], `« ${m[0]} » suppose un nombre de personnes. Aucun fait ne le montre.`);
    for (const mot of projet.interdits) {
      const net = normaliser(mot);
      if (net && ` ${normaliser(texte)} `.includes(` ${net} `)) ajouter('interdit', 'bloque', ou, mot, `« ${mot} » est dans ta liste de mots interdits.`);
    }
    if (diapo) {
      const mots = texte.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length;
      const max = MOTS_MAX[diapo.genre] ?? 30;
      if (mots > max) ajouter('longueur', 'conseil', ou, `${mots} mots`, `${mots} mots sur cette diapo : au-delà de ${max}, on ne lit plus jusqu’au bout.`);
    }
  }

  const appuis = contenu.faits.filter((id) => faits.some((f) => f.id === id));
  if (!appuis.length) ajouter('source', 'alerte', 'tout', 'aucun fait', 'Ce contenu ne s’appuie sur aucun fait. Rattache-le à une nouveauté, un avis ou un chiffre.');
  const autreLangue = blocs.find((b) => typeof b.ou === 'number' && b.texte.split(' ').length > 3 && langueDe(b.texte) !== null && langueDe(b.texte) !== projet.langue);
  if (autreLangue) ajouter('langue', 'conseil', autreLangue.ou, autreLangue.texte.slice(0, 60), projet.langue === 'fr' ? 'Ce passage est en anglais.' : 'This part is in French.');

  let proche: { id: string; part: number } | undefined;
  for (const v of voisins) {
    if (v.id === contenu.id) continue;
    const part = ressemblance(contenu.diapos, v.diapos);
    if (part > (proche?.part ?? 0)) proche = { id: v.id, part };
  }
  if (proche && proche.part >= 0.7) ajouter('doublon', 'alerte', 'tout', `${Math.round(proche.part * 100)} % en commun`, 'Trop proche d’un contenu récent. YouTube et Meta écartent les contenus répétés en série : change la formule ou le fait.');

  return { etat: points.some((p) => p.gravite === 'bloque') ? 'rouge' : points.some((p) => p.gravite === 'alerte') ? 'orange' : 'vert', points, prouve: dedoublonner(prouve) };
}

const dedoublonner = (l: Verification['prouve']) => l.filter((a, i) => l.findIndex((b) => b.extrait === a.extrait && b.faitId === a.faitId) === i);

/** Peut partir : rien de bloquant, et chaque alerte a été relue par l'auteur. */
export function publiable(c: Pick<Contenu, 'verif' | 'assumes'>): boolean {
  return c.verif.points.every((p) => p.gravite === 'conseil' || (p.gravite === 'alerte' && c.assumes.includes(p.id)));
}
