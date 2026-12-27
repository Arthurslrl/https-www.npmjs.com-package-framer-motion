import { hasard } from '../moteur/temps';
import { extraitAvis, lireChiffre } from './faits';
import { FORMULES, IDS_FORMULES } from './formules';
import { capitale, elider, minuscule, phrase, raccourcir, sansPoint } from './langue';
import type { Diapo, Fait, FormuleId, Langue, Projet } from './types';

export interface Texte {
  diapos: Diapo[];
  legende: string;
  faits: string[];
}

type Ton = 'tu' | 'vous';

const MOTS_TU: [RegExp, string][] = [
  [/\bson\b/gi, 'ton'], [/\bsa\b/gi, 'ta'], [/\bses\b/gi, 'tes'], [/\bse\b/gi, 'te'], [/\bs[’'](?=[aeiouyéèêh])/gi, 't’'],
];
const MOTS_VOUS: [RegExp, string][] = [
  [/\b(?:son|sa|ton|ta)\b/gi, 'votre'], [/\b(?:ses|tes)\b/gi, 'vos'], [/\b(?:se|te)\b/gi, 'vous'], [/\b[st][’'](?=[aeiouyéèêh])/gi, 'vous '],
];

/** « ranger son frigo » devient « ranger ton frigo » ou « ranger votre frigo ». */
export function adresser(texte: string, ton: Ton, langue: Langue): string {
  if (langue === 'en') return texte;
  return (ton === 'tu' ? MOTS_TU : MOTS_VOUS).reduce((t, [de, vers]) => t.replace(de, vers), texte);
}

const NOMS_EN_ER = /^(papier|calendrier|dossier|fichier|clavier|courrier|panier|premier|dernier|escalier|atelier|cahier|métier|quartier|chantier|poster|filter|avenir|plaisir|souvenir|loisir|désir)$/i;
/** Les verbes en -re, par famille : « revendre » suit « vendre ». */
const VERBES_EN_RE = /^(?:\p{L}*(?:mettre|battre|prendre|vendre|tendre|pendre|rendre|fendre|scendre|pondre|fondre|perdre|mordre|soudre|joindre|teindre|peindre|craindre|plaindre|duire|struire|crire|suivre|vivre|naître|paraître|rompre|clure|vaincre|plaire|traire)|être|(?:re|contre|inter|pré)?dire|(?:re|é)?lire|(?:re|dé|satis)?faire|(?:sou)?rire|boire|croire|cuire|nuire|suffire|(?:ac)?croître|coudre|moudre)$/iu;

export function estInfinitif(groupe: string): boolean {
  const mot = /^(?:(?:se|ne|pas|plus|mieux|tout|bien)\s+)*([\p{L}-]+)/iu.exec(groupe.trim())?.[1] ?? '';
  return (/(er|ir|oir|ïr)$/i.test(mot) && mot.length > 3 && !NOMS_EN_ER.test(mot)) || VERBES_EN_RE.test(mot);
}

/** Retire le verbe d'annonce : « Ajout du partage de liste » devient « Partage de liste ». */
export function nommer(texte: string): string {
  const net = sansPoint(texte)
    .replace(/^(?:nouveau(?:té)?|nouvelle(?: fonctionnalité)?|new(?: feature)?)\s*:\s*/i, '')
    .replace(/^(?:ajout(?:e|er|é|ée)?|implémente(?:r)?|introduit|introduire|add(?:s|ed)?|implement(?:s|ed)?|introduc(?:e|es|ed)|support)\s+(?:(?:de la|de l[’']|du|des|de|d[’']un(?:e)?|d[’']|la|le|les|l[’']|une?|support for|for|the|an?)\s*)?/i, '')
    .replace(/^permet(?:tre)?\s+(?:de\s+|d[’'])/i, '');
  return capitale(net || sansPoint(texte));
}

function duree(date: string, reference: string, l: Langue): string {
  const jours = Math.max(0, (Date.parse(reference) - Date.parse(date)) / 86_400_000);
  if (l === 'en') return jours < 1.5 ? 'today' : jours < 8 ? 'this week' : jours < 32 ? 'this month' : 'recently';
  return jours < 1.5 ? 'aujourd’hui' : jours < 8 ? 'cette semaine' : jours < 32 ? 'ce mois-ci' : 'récemment';
}

interface Entree {
  projet: Projet;
  fait: Fait;
  /** Autres faits du projet, pour les récapitulatifs. */
  autres?: Fait[];
  formule: FormuleId;
  /** Date de publication visée : elle change « aujourd'hui » en « cette semaine ». */
  pourLe: string;
  /** Change la variante d'écriture sans changer le fond. */
  graine?: string;
}

const AVEC_ANGLE: FormuleId[] = ['avant_apres', 'arret', 'et_si'];

/** Formules possibles pour un fait. Sans angle renseigné, celles qui racontent « avant, après » n'ont rien à dire. */
export function formulesPour(fait: Fait, autres: Fait[] = [], projet?: Pick<Projet, 'angles'>, integre = true): FormuleId[] {
  return IDS_FORMULES.filter((id) => {
    const f = FORMULES[id];
    if (!f.types.includes(fait.type) || (integre && !f.integre)) return false;
    if (integre && projet && !projet.angles.length && AVEC_ANGLE.includes(id)) return false;
    if (id === 'recap') return autres.filter((x) => x.type === 'livraison' && x.id !== fait.id && !x.archive).length >= 2;
    if (id === 'preuve') return !!lireChiffre(fait.texte);
    if (id === 'reponse') return !!fait.detail;
    return true;
  });
}

/** Écrit un contenu complet à partir d'un fait, sans jamais ajouter d'affirmation. */
export function rediger({ projet: p, fait: f, autres = [], formule, pourLe, graine = '' }: Entree): Texte {
  const l = p.langue;
  const fr = l === 'fr';
  const tu = p.ton === 'tu';
  const alea = hasard(`${f.id}:${formule}:${graine}`);
  const au = <T,>(choix: T[]): T => choix[Math.floor(alea() * choix.length)]!;
  const dit = (tutoie: string, vouvoie: string, anglais: string) => (fr ? (tu ? tutoie : vouvoie) : anglais);

  const angle = p.angles.length ? p.angles[Math.floor(alea() * p.angles.length)]! : null;
  const peut = angle ? adresser(minuscule(sansPoint(angle.peut)), p.ton, l) : '';
  const sinon = angle ? adresser(minuscule(sansPoint(angle.sinon)), p.ton, l) : '';
  const deSinon = elider('de', sinon).replace(sinon, `*${sinon}*`);
  const nouveaute = raccourcir(nommer(f.texte), 70);
  const enVerbe = fr && estInfinitif(nouveaute);
  const annonce = enVerbe
    ? dit(`Tu peux maintenant *${adresser(minuscule(nouveaute), p.ton, l)}*`, `Vous pouvez maintenant *${adresser(minuscule(nouveaute), p.ton, l)}*`, '')
    : dit(`Nouveau : *${minuscule(nouveaute)}*`, `Nouveau : *${minuscule(nouveaute)}*`, `New: *${minuscule(nouveaute)}*`);
  const detail = f.detail ? phrase(raccourcir(adresser(f.detail, p.ton, l), 120)) : undefined;
  const promesse: Diapo[] = angle ? [{ genre: 'point', texte: dit(`Avec ${p.nom}, tu peux *${peut}*`, `Avec ${p.nom}, vous pouvez *${peut}*`, `With ${p.nom}, you can *${peut}*`) }] : [];
  const bascule: Diapo[] = angle ? [{ genre: 'bascule', avant: capitale(sinon), apres: capitale(peut) }] : [];
  const demonstration: Diapo = p.captures[0]
    ? { genre: 'ecran', texte: annonce, image: p.captures[Math.floor(alea() * p.captures.length)]! }
    : { genre: 'point', texte: annonce, ...(detail ? { detail } : {}) };
  const dePeut = elider('de', peut).replace(peut, `*${peut}*`);
  const appel: Diapo = {
    genre: 'appel',
    texte: au([
      dit(`Essaie *${p.nom}*`, `Essayez *${p.nom}*`, `Try *${p.nom}*`),
      dit(`Teste *${p.nom}* ce soir`, `Testez *${p.nom}* aujourd’hui`, `Give *${p.nom}* a go tonight`),
      ...(angle && peut.length < 40 ? [dit(`À toi ${dePeut}`, `À vous ${dePeut}`, `Your turn to *${peut}*`)] : []),
    ]),
    mention: fr ? 'Lien en bio' : 'Link in bio',
  };

  let diapos: Diapo[];
  const faits = [f.id];
  switch (formule) {
    case 'arret':
      diapos = [
        { genre: 'accroche', texte: au(fr
          ? [`${tu ? 'Arrête' : 'Arrêtez'} ${deSinon}`, `Plus besoin ${deSinon}`, `${tu ? 'Tu peux' : 'Vous pouvez'} arrêter ${deSinon}`]
          : [`You don’t have to *${sinon}* anymore`, `No more excuses to *${sinon}*`]) },
        ...promesse, demonstration, appel,
      ];
      break;
    case 'et_si':
      diapos = [
        { genre: 'accroche', texte: au([
          dit(`Et si tu pouvais *${peut}* ?`, `Et si vous pouviez *${peut}* ?`, `What if you could *${peut}*?`),
          dit(`Tu aimerais *${peut}* ?`, `Vous aimeriez *${peut}* ?`, `Want to *${peut}*?`),
        ]) },
        { genre: 'point', texte: fr ? `Plutôt que ${deSinon}` : `Instead of having to *${sinon}*` },
        demonstration, appel,
      ];
      break;
    case 'attendu':
      diapos = [
        { genre: 'accroche', texte: au([fr ? `Il manquait *ça* à ${p.nom}` : `${p.nom} was missing *this*`, fr ? `${p.nom} vient de *changer*` : `${p.nom} just *changed*`, fr ? `C’est *arrivé* dans ${p.nom}` : `It just *landed* in ${p.nom}`]) },
        demonstration,
        ...(detail && p.captures[0] ? [{ genre: 'point' as const, texte: detail }] : []),
        ...bascule, appel,
      ];
      break;
    case 'recap': {
      const liste = [f, ...autres.filter((x) => x.type === 'livraison' && x.id !== f.id && !x.archive)]
        .sort((a, b) => b.force - a.force || b.date.localeCompare(a.date))
        .slice(0, 5);
      if (!liste.includes(f)) liste[liste.length - 1] = f;
      faits.splice(0, 1, ...liste.map((x) => x.id));
      const ancien = liste.reduce((min, x) => (x.date < min ? x.date : min), f.date);
      diapos = [
        { genre: 'accroche', texte: au(fr ? [`*${liste.length} nouveautés* dans ${p.nom}`, `${p.nom} : *${liste.length} choses* ont changé`] : [`*${liste.length} new things* in ${p.nom}`, `*${liste.length} things* changed in ${p.nom}`]) },
        { genre: 'liste', titre: fr ? `Livré ${duree(ancien, pourLe, l)}` : `Shipped ${duree(ancien, pourLe, l)}`, lignes: liste.map((x) => raccourcir(nommer(x.texte), 46)) },
        ...promesse, appel,
      ];
      break;
    }
    case 'coulisses': {
      const quand = duree(f.date, pourLe, l);
      diapos = f.type === 'coulisse'
        ? [
            { genre: 'accroche', texte: fr ? `Dans les *coulisses* de ${p.nom}` : `Behind the *scenes* at ${p.nom}` },
            { genre: 'point', texte: capitale(sansPoint(raccourcir(f.texte, 120))), ...(detail ? { detail } : {}) },
            ...promesse, appel,
          ]
        : [
            { genre: 'accroche', texte: au(fr ? [`Livré *${quand}*`, `On vient de *mettre ça en ligne*`, `Ce qui a changé *${quand}*`] : [`Shipped *${quand}*`, 'We just *put this live*', `What changed *${quand}*`]) },
            ...(f.source.brut
              ? [{ genre: 'livraison' as const, commande: `git commit -m "${raccourcir(f.source.brut.replace(/["`$\\]/g, ''), 46)}"`, texte: enVerbe ? annonce : capitale(nouveaute) }, ...(detail ? [{ genre: 'point' as const, texte: detail }] : [])]
              : [demonstration]),
            ...promesse, appel,
          ];
      break;
    }
    case 'parole_client':
      diapos = [
        { genre: 'accroche', texte: au(fr ? ['On n’aurait pas *mieux dit*', `Ce qu’on dit de *${p.nom}*`, 'Un avis, *mot pour mot*'] : ['We couldn’t have said it *better*', `What people say about *${p.nom}*`, 'One review, *word for word*']) },
        { genre: 'avis', texte: extraitAvis(f.texte), auteur: signatureAvis(f, l), ...(f.source.note ? { note: f.source.note } : {}) },
        ...promesse, appel,
      ];
      break;
    case 'preuve': {
      const c = lireChiffre(f.texte) ?? { valeur: f.texte, legende: f.detail ?? '' };
      diapos = [
        { genre: 'accroche', texte: au(fr ? ['On a *compté*', `${p.nom}, *en vrai*`, 'Un chiffre, *un seul*'] : ['We *counted*', `${p.nom}, *for real*`, 'Just *one number*']) },
        { genre: 'chiffre', valeur: c.valeur, legende: adresser(c.legende, p.ton, l) },
        ...(detail ? [{ genre: 'point' as const, texte: detail }] : []),
        ...promesse, appel,
      ];
      break;
    }
    case 'reponse': {
      const reponse = (f.detail ?? '').match(/[^.!?]+[.!?]?/g)?.map((x) => x.trim()).filter(Boolean).slice(0, 3) ?? [];
      diapos = [
        { genre: 'accroche', texte: raccourcir(f.texte, 90) },
        { genre: 'dialogue', lignes: [{ de: 'eux', texte: raccourcir(f.texte, 90) }, ...reponse.map((texte) => ({ de: 'nous' as const, texte: sansPointSimple(raccourcir(texte, 90)) }))] },
        ...promesse, appel,
      ];
      break;
    }
    default:
      diapos = [
        { genre: 'accroche', texte: au([
          dit(`Tu finis encore par *${sinon}* ?`, `Vous finissez encore par *${sinon}* ?`, `Do you still end up having to *${sinon}*?`),
          fr ? `Il y a plus simple que ${deSinon}` : `There’s a better way than to *${sinon}*`,
          fr ? `*${capitale(sinon)}*, encore ?` : `*${capitale(sinon)}*, again?`,
        ]) },
        ...bascule, demonstration, appel,
      ];
  }
  return { diapos, legende: legender(p, f, formule, diapos, nouveaute, enVerbe, annonce, detail), faits };
}

const sansPointSimple = (t: string) => t.replace(/\.$/, '');

export function signatureAvis(f: Fait, l: Langue): string {
  const qui = f.source.auteur?.trim() || (l === 'fr' ? 'Un utilisateur' : 'A user');
  return f.source.genre === 'appstore' ? `${qui}, App Store` : qui;
}

function legender(p: Projet, f: Fait, formule: FormuleId, diapos: Diapo[], nouveaute: string, enVerbe: boolean, annonce: string, detail?: string): string {
  const fr = p.langue === 'fr';
  const net = annonce.replace(/\*/g, '');
  const liste = diapos.find((d) => d.genre === 'liste');
  const tete =
    liste ? `${fr ? `Du nouveau dans ${p.nom} :` : `New in ${p.nom}:`} ${liste.lignes.map((x) => minuscule(x)).join(', ')}.`
    : f.type === 'avis' ? `${fr ? '« ' : '“'}${extraitAvis(f.texte, 140)}${fr ? ' »' : '”'} ${signatureAvis(f, p.langue)}.`
    : f.type === 'chiffre' ? phrase(capitale(f.texte))
    : f.type === 'question' ? f.texte
    : f.type === 'coulisse' ? phrase(capitale(f.texte))
    : enVerbe ? phrase(net) : fr ? `Nouveau dans ${p.nom} : ${minuscule(nouveaute)}.` : `New in ${p.nom}: ${minuscule(nouveaute)}.`;
  const pour = p.pour ? (fr ? `${p.nom}, pour ${minuscule(sansPoint(p.pour))}.` : `${p.nom}, for ${minuscule(sansPoint(p.pour))}.`) : '';
  const mots = p.motsCles.slice(0, 3).map((m) => `#${m.normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '')}`).filter((m) => m.length > 2).join(' ');
  return [[tete, f.type === 'avis' || liste ? '' : detail, pour].filter(Boolean).join(' '), mots].filter(Boolean).join('\n\n');
}
