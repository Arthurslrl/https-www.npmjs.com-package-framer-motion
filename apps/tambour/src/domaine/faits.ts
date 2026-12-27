import { capitale, normaliser, raccourcir, sansPoint } from './langue';
import type { Fait, TypeFait } from './types';

export type FaitBrut = Pick<Fait, 'type' | 'texte' | 'source' | 'date' | 'force'> & { detail?: string };

const INTERNE = /^(chore|ci|docs?|tests?|refactor|build|style|lint|deps?|wip|release|revert|merge|bump)\b/i;
const BRUIT = /^(merge (branch|pull)|bump |update (dependency|readme|lockfile)|v?\d+\.\d+(\.\d+)?$|initial commit|typo|wip\b|fix(es)? ?(lint|tests?|ci|build|typo)?$|prettier|format(ting)?$|version packages|renovate|dependabot|\.$)/i;

function nettoyer(sujet: string): string {
  return sansPoint(
    sujet
      .replace(/\s*\(#\d+\)\s*$/g, '')
      .replace(/\s+(by|par) @\S+.*$/i, '')
      .replace(/\s+in (https?:\/\/\S+|#\d+)\s*$/i, '')
      .replace(/^:[a-z_]+:\s*/, '')
      .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\*/g, '')
      .trim(),
  );
}

export interface CommitLu {
  /** Première ligne d'origine, pour la montrer telle quelle. */
  brut: string;
  texte: string;
  detail?: string;
  force: 1 | 2 | 3;
}

/** Garde ce qu'un client peut remarquer, jette la plomberie. */
export function lireCommit(message: string): CommitLu | null {
  const [tete = '', ...reste] = message.split('\n');
  const conv = /^(\w+)(?:\(([^)]*)\))?(!)?:\s*(.+)$/.exec(tete.trim());
  const genre = conv?.[1]?.toLowerCase() ?? '';
  if (INTERNE.test(genre) || BRUIT.test(tete.trim())) return null;
  if (!conv && INTERNE.test(tete.trim())) return null;
  const sujet = nettoyer(conv?.[4] ?? tete);
  if (sujet.length < 8 || BRUIT.test(sujet)) return null;
  const detail = reste
    .map((l) => l.trim())
    .filter((l) => l && !/^(co-authored-by|signed-off-by|claude-session|closes?|fixe?s|refs?|see|https?:|🤖)/i.test(l))
    .join(' ')
    .trim();
  const force = conv?.[3] || genre === 'feat' ? 3 : genre === 'perf' ? 2 : genre === 'fix' ? 1 : 2;
  return { brut: tete.trim().slice(0, 160), texte: capitale(raccourcir(sujet, 90)), ...(detail ? { detail: raccourcir(nettoyer(detail), 180) } : {}), force };
}

/** Une note de version devient un fait par nouveauté. */
export function lireVersion(v: { nom: string; corps: string; url: string; date: string }): FaitBrut[] {
  const faits: FaitBrut[] = [];
  let section = '';
  for (const ligne of v.corps.split('\n')) {
    const titre = /^#{1,6}\s+(.*)$/.exec(ligne.trim());
    if (titre) {
      section = normaliser(titre[1]!);
      continue;
    }
    const puce = /^\s*[-*•]\s+(.{6,})$/.exec(ligne);
    if (!puce || /contributor|dependenc|interne|internal|chore|full changelog/.test(section)) continue;
    const lu = lireCommit(puce[1]!);
    if (!lu) continue;
    const correctif = /fix|bug|correct/.test(section);
    faits.push({
      type: 'livraison',
      texte: lu.texte,
      ...(lu.detail ? { detail: lu.detail } : {}),
      force: correctif ? 1 : /feat|new|added|nouveau|ajout/.test(section) ? 3 : lu.force,
      date: v.date,
      source: { genre: 'github', ref: v.nom, url: v.url },
    });
  }
  return faits;
}

const VALEUR = /^\s*(?:d[ée]j[àa]\s+)?(?:\+\s?|plus de\s+)?(\d[\d\s\u00A0\u202F.,]*\s?(?:%|€|\$|k|M|h|min|s|x|×)?)\s+(.{3,})$/i;

/** Devine la nature d'une ligne tapée à la main. */
export function devinerType(ligne: string): TypeFait {
  if (/\?\s*$/.test(ligne)) return 'question';
  if (/^[«"“].+[»"”]/.test(ligne) || /★|⭐|\b[1-5]\s?\/\s?5\b/.test(ligne)) return 'avis';
  if (VALEUR.test(ligne)) return 'chiffre';
  return 'livraison';
}

/** Lit un texte libre, une ligne par fait. Formats acceptés : commit, puce, avis « … » Prénom, chiffre. */
export function lireTexte(texte: string, date: string): FaitBrut[] {
  const faits: FaitBrut[] = [];
  for (const brute of texte.split('\n')) {
    const ligne = brute.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim();
    if (ligne.length < 4 || /^#{1,6}\s/.test(ligne)) continue;
    const type = devinerType(ligne);
    if (type === 'avis') {
      const m = /^[«"“]\s*(.+?)\s*[»"”]\s*[,.\-–—:]*\s*(.*)$/.exec(ligne);
      const note = /([1-5])\s?\/\s?5/.exec(ligne)?.[1] ?? (/(★|⭐)/.test(ligne) ? String((ligne.match(/★|⭐/g) ?? []).length) : undefined);
      const auteur = (m?.[2] ?? '').replace(/[★⭐\uFE0F]/g, '').replace(/[1-5]\s?\/\s?5/, '').replace(/^[\s,.\-–—:]+|[\s,]+$/g, '');
      faits.push({ type, texte: m?.[1] ?? ligne, force: 3, date, source: { genre: 'manuel', ...(auteur ? { auteur } : {}), ...(note ? { note: Math.min(5, Number(note)) } : {}) } });
      continue;
    }
    if (type === 'question') {
      faits.push({ type, texte: ligne, force: 2, date, source: { genre: 'manuel' } });
      continue;
    }
    const lu: Omit<CommitLu, 'brut'> | null = type === 'livraison' ? lireCommit(ligne) : { texte: ligne, force: 3 };
    if (!lu) continue;
    const [tete, ...suite] = lu.texte.split(/\s[:|]\s|\s-\s/);
    const detail = suite.join(' ').trim();
    faits.push({
      type,
      texte: type === 'livraison' && detail ? sansPoint(tete!) : lu.texte,
      ...(type === 'livraison' && detail ? { detail: capitale(detail) } : lu.detail ? { detail: lu.detail } : {}),
      force: lu.force,
      date,
      source: { genre: 'manuel' },
    });
  }
  return faits;
}

/** « 12 400 produits sauvés » devient une valeur et sa légende. */
export function lireChiffre(texte: string): { valeur: string; legende: string } | null {
  const m = VALEUR.exec(texte);
  return m ? { valeur: m[1]!.trim(), legende: m[2]!.trim() } : null;
}

interface FicheApple {
  trackName?: string;
  description?: string;
  artworkUrl512?: string;
  screenshotUrls?: string[];
  releaseNotes?: string;
  version?: string;
  currentVersionReleaseDate?: string;
  trackViewUrl?: string;
  sellerUrl?: string;
}

export function lireFicheApple(fiche: FicheApple): { nom: string; url: string; description: string; icone?: string; captures: string[]; faits: FaitBrut[] } {
  const date = fiche.currentVersionReleaseDate ?? new Date(0).toISOString();
  const faits = lireTexte(fiche.releaseNotes ?? '', date)
    .filter((f) => f.type === 'livraison' && !/corrections? de bugs?|bug fixes|améliorations? des performances|performance improvements/i.test(f.texte))
    .map((f): FaitBrut => ({ ...f, source: { genre: 'appstore', ref: `Version ${fiche.version ?? ''}`.trim(), ...(fiche.trackViewUrl ? { url: fiche.trackViewUrl } : {}) } }));
  return {
    nom: (fiche.trackName ?? '').split(/\s[-–—:|]\s|: /)[0]!.trim(),
    url: fiche.sellerUrl ?? fiche.trackViewUrl ?? '',
    description: raccourcir((fiche.description ?? '').split('\n').find((l) => l.trim().length > 20) ?? '', 160),
    ...(fiche.artworkUrl512 ? { icone: fiche.artworkUrl512 } : {}),
    captures: (fiche.screenshotUrls ?? []).slice(0, 5),
    faits,
  };
}

interface EntreeAvis {
  content?: { label?: string };
  title?: { label?: string };
  author?: { name?: { label?: string } };
  'im:rating'?: { label?: string };
  id?: { label?: string };
  updated?: { label?: string };
}

/** Flux public d'avis de l'App Store : on ne retient que les avis à partir de 4 étoiles, tels quels. */
export function lireAvisApple(flux: { feed?: { entry?: EntreeAvis | EntreeAvis[] } }): FaitBrut[] {
  const entrees = flux.feed?.entry ?? [];
  return (Array.isArray(entrees) ? entrees : [entrees])
    .filter((e) => Number(e['im:rating']?.label ?? 0) >= 4 && (e.content?.label ?? '').trim().length >= 15)
    .map((e) => ({
      type: 'avis' as const,
      texte: e.content!.label!.replace(/\s+/g, ' ').trim(),
      force: 3 as const,
      date: e.updated?.label ?? new Date(0).toISOString(),
      source: { genre: 'appstore' as const, note: Number(e['im:rating']!.label), ...(e.author?.name?.label ? { auteur: e.author.name.label } : {}), ...(e.id?.label ? { ref: e.id.label } : {}) },
    }));
}

/** Extrait court et fidèle d'un avis : une phrase entière, jamais réécrite. */
export function extraitAvis(texte: string, max = 110): string {
  const net = texte.replace(/\s+/g, ' ').trim();
  if (net.length <= max) return sansPoint(net);
  const phrases = net.match(/[^.!?]+[.!?]?/g)?.map((p) => p.trim()).filter((p) => p.length >= 18 && p.length <= max) ?? [];
  return phrases.length ? sansPoint(phrases.sort((a, b) => b.length - a.length)[0]!) : raccourcir(net, max);
}

export const cleFait = (f: Pick<Fait, 'type' | 'texte'>) => `${f.type}:${normaliser(f.texte)}`;
