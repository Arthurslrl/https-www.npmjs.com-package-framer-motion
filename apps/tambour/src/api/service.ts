import { hasard } from '../moteur/temps';
import {
  bilan, cleFait, conclure, consigne, creneaux, formulesPour, legendePour, mesurer, PLAFOND, prochain, publiable, rediger, refus, RESEAUX, scenarioDe, titreDe, tendances, verifier,
  type Brief, type Compteur, type Connexion, type Contenu, type Diapo, type Fait, type FaitBrut, type Format, type FormuleId, type Inspiration, type Projet, type Publication, type StyleId,
} from '../domaine';
import type { Brouillon } from '../domaine/schemas';
import { envoyer } from './connecteurs';
import { alea, imagesDe, Souci, type Compte, type Env, type Fichier } from './env';

export const DUREE_JOUR = 86_400_000;
const ESSAIS = [2, 10, 45];

const liste = <T,>(env: Env, t: Parameters<Env['stock']['lister']>[0], p: string) => env.stock.lister<T>(t, p);
export const faitsDe = (env: Env, p: string) => liste<Fait>(env, 'faits', p).sort((a, b) => b.date.localeCompare(a.date) || b.creeLe.localeCompare(a.creeLe));
export const contenusDe = (env: Env, p: string) => liste<Contenu>(env, 'contenus', p);
export const compteDe = (env: Env, p: Projet) => env.compteFixe ?? env.stock.lire<Compte>('comptes', p.compteId)!;


export function ajouterFaits(env: Env, p: Projet, bruts: FaitBrut[]): Fait[] {
  const connus = new Set(faitsDe(env, p.id).map(cleFait));
  const crees: Fait[] = [];
  env.stock.ensemble(() => {
    for (const b of bruts) {
      if (connus.has(cleFait(b))) continue;
      connus.add(cleFait(b));
      crees.push(env.stock.ecrire('faits', { ...b, id: `f_${alea(10)}`, projetId: p.id, creeLe: env.maintenant().toISOString() } satisfies Fait, p.id));
    }
  });
  return crees;
}

const RECENT = 75 * DUREE_JOUR;
export function controler(env: Env, p: Projet, c: Pick<Contenu, 'diapos' | 'legende' | 'faits'> & { id?: string }) {
  const depuis = new Date(env.maintenant().getTime() - RECENT).toISOString();
  return verifier(c, p, faitsDe(env, p.id), contenusDe(env, p.id).filter((x) => x.statut !== 'ecarte' && x.creeLe > depuis));
}

function enregistrer(env: Env, c: Contenu): Contenu {
  return env.stock.ecrire('contenus', { ...c, majLe: env.maintenant().toISOString() }, c.projetId, c.code);
}

interface Nouveau {
  diapos: Diapo[];
  legende: string;
  faits: string[];
  formule: FormuleId;
  format: Format;
  style: StyleId;
  origine: Contenu['origine'];
  prevuLe?: string;
}

export function creer(env: Env, p: Projet, n: Nouveau): Contenu {
  const maintenant = env.maintenant().toISOString();
  const { prevuLe, ...reste } = n;
  return enregistrer(env, {
    ...reste, ...(prevuLe ? { prevuLe } : {}),
    id: `c_${alea(10)}`, projetId: p.id, son: p.son, langue: p.langue, statut: 'a_valider', code: alea(7),
    verif: controler(env, p, n), assumes: [], creeLe: maintenant, majLe: maintenant,
  });
}

/** Écrit avec le rédacteur intégré. Si le texte ressemble trop à un contenu récent, ou reprend son accroche, il essaie une autre variante. */
export function composer(env: Env, p: Projet, fait: Fait, o: { formule?: FormuleId | undefined; format?: Format | undefined; style?: StyleId | undefined; prevuLe?: string | undefined; graine?: string } = {}): Contenu {
  const faits = faitsDe(env, p.id);
  const possibles = formulesPour(fait, faits, p);
  const formule = o.formule && possibles.includes(o.formule) ? o.formule : possibles[0];
  if (!formule) throw new Souci(422, fait.type === 'question' ? 'Ajoute la réponse à cette question, elle deviendra un contenu.' : 'Ce fait demande plus de matière. Complète le détail.');
  const pourLe = o.prevuLe ?? env.maintenant().toISOString();
  const recents = contenusDe(env, p.id).filter((c) => c.statut !== 'ecarte' && Math.abs(Date.parse(c.prevuLe ?? c.creeLe) - Date.parse(pourLe)) < 21 * DUREE_JOUR);
  const accroches = new Set(recents.map((c) => titreDe(c.diapos)));
  const ecrire = (i: number) => rediger({ projet: p, fait, autres: faits, formule, pourLe, graine: `${o.graine ?? ''}${i || ''}` });
  const deja = (t: ReturnType<typeof ecrire>) => accroches.has(titreDe(t.diapos)) || controler(env, p, t).points.some((x) => x.genre === 'doublon');
  let texte = ecrire(0);
  for (let i = 1; i < 14 && deja(texte); i++) texte = ecrire(i);
  return creer(env, p, { ...texte, formule, format: o.format ?? 'video', style: o.style ?? p.styles[0] ?? 'affiche', origine: 'integre', ...(o.prevuLe ? { prevuLe: o.prevuLe } : {}) });
}

export function importer(env: Env, p: Projet, b: Brouillon, o: { prevuLe?: string | undefined; brief?: string | undefined } = {}): Contenu {
  const brief = o.brief ? env.stock.lire<Brief>('briefs', o.brief) : null;
  const mien = brief?.projetId === p.id && brief.statut === 'a_ecrire' ? brief : null;
  const c = creer(env, p, {
    diapos: b.diapos, legende: b.legende, faits: b.faits.length ? b.faits : mien ? [mien.faitId] : [], formule: b.formule, format: b.format,
    style: b.style ?? mien?.style ?? p.styles[0] ?? 'affiche', origine: 'ia', ...((o.prevuLe ?? mien?.pourLe) ? { prevuLe: o.prevuLe ?? mien!.pourLe } : {}),
  });
  if (mien) env.stock.ecrire('briefs', { ...mien, statut: 'rendu', contenuId: c.id } satisfies Brief, p.id);
  return auto(env, p, c);
}

/** En mode « si vérifié », un contenu sans aucun point à relire part tout seul. */
function auto(env: Env, p: Projet, c: Contenu): Contenu {
  return p.cadence.validation === 'si_verifie' && c.verif.etat === 'vert' && c.prevuLe ? enregistrer(env, { ...c, statut: 'programme' }) : c;
}

export function modifier(env: Env, p: Projet, c: Contenu, m: Partial<Pick<Contenu, 'diapos' | 'legende' | 'style' | 'son' | 'format' | 'faits' | 'assumes' | 'prevuLe'>>): Contenu {
  if (c.statut === 'publie') throw new Souci(409, 'Ce contenu est déjà publié. Fais-en une variante.');
  const suite = { ...c, ...m };
  const touche = m.diapos || m.legende !== undefined || m.faits;
  suite.verif = controler(env, p, suite);
  const ids = new Set(suite.verif.points.map((x) => x.id));
  suite.assumes = suite.assumes.filter((x) => ids.has(x));
  if (touche && c.statut === 'programme' && !publiable(suite)) suite.statut = 'a_valider';
  return enregistrer(env, suite);
}

const occupe = (c: Contenu) => !!c.prevuLe && c.statut !== 'ecarte';

export function creneauLibre(env: Env, p: Projet, depuis = env.maintenant()): string | null {
  const pris = new Set(contenusDe(env, p.id).filter(occupe).map((c) => c.prevuLe!));
  return creneaux(p.cadence, p.fuseau, depuis, 60).map((x) => x.date.toISOString()).find((d) => !pris.has(d)) ?? null;
}

export function valider(env: Env, p: Projet, c: Contenu, prevuLe?: string): Contenu {
  if (c.statut === 'publie') return c;
  const frais = { ...c, verif: controler(env, p, c) };
  if (!publiable(frais)) throw new Souci(422, frais.verif.etat === 'rouge' ? 'Le garde-fou bloque ce contenu : corrige les points en rouge.' : 'Relis les alertes et assume-les avant de programmer.');
  const maintenant = env.maintenant().toISOString();
  let date = prevuLe ?? c.prevuLe;
  if (!date || date <= maintenant) date = creneauLibre(env, p) ?? new Date(env.maintenant().getTime() + 3600_000).toISOString();
  return enregistrer(env, { ...frais, prevuLe: date, statut: 'programme' });
}

/** Remplit les créneaux libres à venir. Rend ce qui a été créé. */
export function remplir(env: Env, p: Projet, jours = 7): { contenus: Contenu[]; briefs: Brief[]; manque: 'faits' | 'pads' | 'plafond' | null } {
  const cr: Contenu[] = [];
  const br: Brief[] = [];
  const maintenant = env.maintenant();
  const plafond = PLAFOND[compteDe(env, p).offre];
  const places = creneaux(p.cadence, p.fuseau, maintenant, jours);
  if (!places.length) return { contenus: cr, briefs: br, manque: 'pads' };
  let manque: 'faits' | 'plafond' | null = null;
  const briefs = liste<Brief>(env, 'briefs', p.id).filter((b) => b.statut === 'a_ecrire');
  for (const place of places) {
    const contenus = contenusDe(env, p.id);
    const date = place.date.toISOString();
    if (contenus.some((c) => occupe(c) && c.prevuLe === date) || [...briefs, ...br].some((b) => b.pourLe === date)) continue;
    const semaine = contenus.filter((c) => occupe(c) && Math.abs(Date.parse(c.prevuLe!) - place.date.getTime()) < 3.5 * DUREE_JOUR).length;
    if (semaine >= plafond) {
      manque = 'plafond';
      continue;
    }
    const faits = faitsDe(env, p.id);
    const enCours = [...briefs, ...br].map((b) => ({ faits: [b.faitId], formule: b.formule, style: b.style, format: b.format, statut: 'a_valider' as const, prevuLe: b.pourLe, creeLe: b.creeLe }));
    const choix = prochain({ projet: p, faits, contenus: [...contenus, ...enCours], mesures: mesurer(contenus, liste<Compteur>(env, 'compteurs', p.id)), maintenant, alea: hasard(`${p.id}:${date}:${contenus.length}`) });
    if (!choix) {
      manque = 'faits';
      break;
    }
    const loin = place.date.getTime() - maintenant.getTime() > DUREE_JOUR / 2;
    if (p.cadence.redacteur === 'mon_ia' && loin) {
      br.push(env.stock.ecrire('briefs', { id: `b_${alea(10)}`, projetId: p.id, faitId: choix.fait.id, formule: choix.formule, format: choix.format, style: choix.style, pourLe: date, statut: 'a_ecrire', creeLe: maintenant.toISOString() } satisfies Brief, p.id));
    } else cr.push(auto(env, p, composer(env, p, choix.fait, { formule: choix.formule, format: choix.format, style: choix.style, prevuLe: date })));
  }
  return { contenus: cr, briefs: br, manque };
}

export const lienDe = (env: Env, c: Pick<Contenu, 'code'>) => `${env.url}/l/${c.code}`;

export async function fichiersDe(env: Env, p: Projet, c: Contenu): Promise<Fichier[]> {
  if (!env.rendre) throw new Souci(503, 'Le rendu se fait dans ton navigateur.');
  return env.rendre(scenarioDe(c, p, compteDe(env, p).offre), imagesDe(env, p), c.origine === 'ia');
}

/** Lien secret vers la page de partage depuis le téléphone. */
export function pageEnvoi(env: Env, c: Contenu): string {
  const connu = env.stock.trouver<{ id: string }>('envois', c.id);
  const id = connu?.id ?? env.stock.ecrire('envois', { id: alea(22), contenuId: c.id, projetId: c.projetId }, c.projetId, c.id).id;
  return `${env.url}/envoi/${id}`;
}

export const publicationsDe = (env: Env, p: string) => liste<Publication>(env, 'publications', p);

/** Publie partout, reprend plus tard ce qui a échoué. Sans danger si on l'appelle deux fois. */
export async function publier(env: Env, p: Projet, contenu: Contenu): Promise<Contenu> {
  const connexions = liste<Connexion>(env, 'connexions', p.id);
  if (!connexions.length) throw new Souci(422, 'Branche au moins une sortie dans Réglages : un réseau, ou ton téléphone.');
  const maintenant = env.maintenant();
  const iso = maintenant.toISOString();
  const existantes = publicationsDe(env, p.id).filter((x) => x.contenuId === contenu.id);
  const noter = (x: Publication) => env.stock.ecrire('publications', { ...x, majLe: iso }, p.id);
  let fichiers: Fichier[] | undefined;
  for (const connexion of connexions) {
    const miennes = existantes.filter((x) => x.connexionId === connexion.id);
    const visees = connexion.reseaux.map((reseau) => miennes.find((x) => x.reseau === reseau) ?? { id: `p_${alea(10)}`, projetId: p.id, contenuId: contenu.id, connexionId: connexion.id, reseau, statut: 'attente' as const, essais: 0, majLe: iso });
    const aFaire = visees.filter((x) => x.statut === 'attente' && (!x.prochainEssai || x.prochainEssai <= iso));
    if (!aFaire.length) continue;
    if (connexion.genre === 'telephone') {
      noter({ ...aFaire[0]!, statut: 'a_faire' });
      const page = pageEnvoi(env, contenu);
      const compte = compteDe(env, p);
      await env.courrier?.(compte.email, `À publier : ${titreDe(contenu.diapos)}`, `C’est l’heure. Ouvre ce lien sur ton téléphone pour partager la vidéo et sa légende :\n${page}`).catch((e) => env.journal('courrier', e));
      continue;
    }
    const exclues = aFaire.filter((x) => refus(x.reseau, contenu.format));
    for (const x of exclues) noter({ ...x, statut: 'echec', erreur: refus(x.reseau, contenu.format)! });
    const partantes = aFaire.filter((x) => !exclues.includes(x));
    if (!partantes.length) continue;
    /** Réservé avant l'envoi : un arrêt brutal ne fait pas repartir la publication deux fois de suite. */
    for (const x of partantes) noter({ ...x, prochainEssai: new Date(maintenant.getTime() + 10 * 60_000).toISOString() });
    try {
      fichiers ??= await fichiersDe(env, p, contenu);
      const secrets = connexion.coffre ? (JSON.parse(await env.coffre.ouvrir(connexion.coffre)) as Record<string, string>) : {};
      const retours = await envoyer(env, { projet: p, contenu, connexion: { ...connexion, reseaux: partantes.map((x) => x.reseau) }, secrets, fichiers, lien: lienDe(env, contenu), page: pageEnvoi(env, contenu), cle: `${contenu.id}-${connexion.id}` });
      for (const x of partantes) {
        const r = retours.find((y) => y.reseau === x.reseau);
        const { erreur: _e, prochainEssai: _p, ...net } = x;
        noter(r?.erreur ? { ...net, statut: 'echec', essais: x.essais + 1, erreur: r.erreur } : { ...net, statut: 'publiee', essais: x.essais + 1, ...(r?.url ? { url: r.url } : {}), ...(r?.reference ? { reference: r.reference } : {}) });
      }
    } catch (e) {
      env.journal(`publication ${contenu.id}`, e);
      const message = e instanceof Souci ? e.message : 'Le service n’a pas répondu.';
      for (const x of partantes) {
        const attente = ESSAIS[x.essais];
        noter({ ...x, essais: x.essais + 1, erreur: message, ...(attente ? { prochainEssai: new Date(maintenant.getTime() + attente * 60_000).toISOString() } : {}), statut: attente ? 'attente' : 'echec' });
      }
    }
  }
  return conclurePublication(env, contenu);
}

export function conclurePublication(env: Env, contenu: Contenu): Contenu {
  const etats = publicationsDe(env, contenu.projetId).filter((x) => x.contenuId === contenu.id).map((x) => x.statut);
  const statut = etats.includes('publiee') ? 'publie' : etats.length && etats.every((x) => x === 'echec') ? 'echec' : contenu.statut;
  if (statut === contenu.statut) return contenu;
  return enregistrer(env, { ...contenu, statut, ...(statut === 'publie' && !contenu.publieLe ? { publieLe: env.maintenant().toISOString() } : {}) });
}

/** Battement du planificateur : appelé chaque minute par le serveur. */
export async function tic(env: Env): Promise<void> {
  const maintenant = env.maintenant();
  const iso = maintenant.toISOString();
  for (const p of env.stock.lister<Projet>('projets')) {
    try {
      for (const b of liste<Brief>(env, 'briefs', p.id)) {
        if (b.statut !== 'a_ecrire' || Date.parse(b.pourLe) - maintenant.getTime() > DUREE_JOUR / 4) continue;
        env.stock.ecrire('briefs', { ...b, statut: 'repris' } satisfies Brief, p.id);
        const f = env.stock.lire<Fait>('faits', b.faitId);
        if (f && b.pourLe > iso) auto(env, p, composer(env, p, f, { formule: b.formule, format: b.format, style: b.style, prevuLe: b.pourLe }));
      }
      if (p.cadence.actif) remplir(env, p);
      const pubs = publicationsDe(env, p.id);
      for (const c of contenusDe(env, p.id)) {
        const siennes = pubs.filter((x) => x.contenuId === c.id);
        const du = c.statut === 'programme' && !!c.prevuLe && c.prevuLe <= iso && !siennes.length;
        const reprise = siennes.some((x) => x.statut === 'attente' && !!x.prochainEssai && x.prochainEssai <= iso);
        if (du || reprise) await publier(env, p, c).catch((e) => env.journal(`contenu ${c.id}`, e));
      }
    } catch (e) {
      env.journal(`projet ${p.id}`, e);
    }
  }
}

export function compter(env: Env, c: Contenu, quoi: Partial<Record<'visites' | 'bio' | 'inscriptions' | 'ventes' | 'montant', number>>): void {
  const jour = env.maintenant().toISOString().slice(0, 10);
  const id = `${c.id}:${jour}`;
  const x = env.stock.lire<Compteur>('compteurs', id) ?? { id, projetId: c.projetId, contenuId: c.id, jour, visites: 0, bio: 0, inscriptions: 0, ventes: 0, montant: 0 };
  for (const [k, v] of Object.entries(quoi) as [keyof typeof quoi, number][]) x[k] += v;
  env.stock.ecrire('compteurs', x, c.projetId);
}

export const consignePour = (env: Env, p: Projet, faits: Fait[], formule: FormuleId, format: Format) =>
  consigne({ projet: p, faits, formule, format, inspirations: liste<Inspiration>(env, 'inspirations', p.id), dejaDit: contenusDe(env, p.id).filter((c) => c.statut !== 'ecarte').sort((a, b) => b.creeLe.localeCompare(a.creeLe)).slice(0, 8).map((c) => titreDe(c.diapos)) });

/** Tout ce que l'application affiche pour un projet. */
export function etat(env: Env, p: Projet, periode = 28) {
  const contenus = contenusDe(env, p.id).filter((c) => c.statut !== 'ecarte');
  const inspirations = liste<Inspiration>(env, 'inspirations', p.id).sort((a, b) => b.creeLe.localeCompare(a.creeLe));
  const b = bilan(contenus, liste<Compteur>(env, 'compteurs', p.id), env.maintenant(), periode);
  return {
    projet: p,
    offre: compteDe(env, p).offre,
    faits: faitsDe(env, p.id),
    contenus,
    briefs: liste<Brief>(env, 'briefs', p.id).filter((x) => x.statut === 'a_ecrire'),
    connexions: liste<Connexion>(env, 'connexions', p.id).map(({ coffre: _, ...c }) => c),
    publications: publicationsDe(env, p.id),
    inspirations,
    tendances: tendances(inspirations),
    bilan: b,
    conclusion: conclure(b),
  };
}
export type Etat = ReturnType<typeof etat>;

export function legendes(env: Env, p: Projet, c: Contenu, connexions: Pick<Connexion, 'reseaux'>[]) {
  const vus = new Set(connexions.flatMap((x) => x.reseaux));
  return [...vus].map((r) => ({ reseau: r, nom: RESEAUX[r].nom, texte: legendePour(r, c, lienDe(env, c), p.mentionIa) }));
}
