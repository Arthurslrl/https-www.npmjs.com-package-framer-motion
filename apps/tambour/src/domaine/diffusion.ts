import type { Diapo, Scenario } from '../moteur/types';
import { sansBalises } from '../moteur/texte';
import { textesDe } from '../moteur/temps';
import { raccourcir } from './langue';
import type { Contenu, OffreId, Projet, ReseauId } from './types';

export interface Reseau {
  nom: string;
  legendeMax: number;
  /** Le lien est cliquable dans la légende. */
  lienCliquable: boolean;
  /** Formats acceptés tels quels. */
  video: boolean;
  images: boolean;
}

export const RESEAUX: Record<ReseauId, Reseau> = {
  tiktok: { nom: 'TikTok', legendeMax: 2200, lienCliquable: false, video: true, images: true },
  instagram: { nom: 'Instagram', legendeMax: 2200, lienCliquable: false, video: true, images: true },
  youtube: { nom: 'YouTube Shorts', legendeMax: 5000, lienCliquable: false, video: true, images: false },
  facebook: { nom: 'Facebook', legendeMax: 5000, lienCliquable: true, video: true, images: true },
  linkedin: { nom: 'LinkedIn', legendeMax: 3000, lienCliquable: true, video: true, images: true },
  x: { nom: 'X', legendeMax: 280, lienCliquable: true, video: true, images: true },
  threads: { nom: 'Threads', legendeMax: 500, lienCliquable: true, video: true, images: true },
  bluesky: { nom: 'Bluesky', legendeMax: 300, lienCliquable: true, video: true, images: true },
  mastodon: { nom: 'Mastodon', legendeMax: 500, lienCliquable: true, video: true, images: true },
  telegram: { nom: 'Telegram', legendeMax: 1024, lienCliquable: true, video: true, images: true },
  discord: { nom: 'Discord', legendeMax: 2000, lienCliquable: true, video: true, images: true },
  webhook: { nom: 'Webhook', legendeMax: 5000, lienCliquable: true, video: true, images: true },
  telephone: { nom: 'Ton téléphone', legendeMax: 2200, lienCliquable: false, video: true, images: true },
};

/** Pourquoi un contenu ne peut pas partir sur un réseau, ou `null` si tout va bien. */
export function refus(reseau: ReseauId, format: Contenu['format']): string | null {
  return format !== 'video' && !RESEAUX[reseau].images ? `${RESEAUX[reseau].nom} n’accepte que la vidéo` : null;
}

export function legendePour(reseau: ReseauId, c: Pick<Contenu, 'legende' | 'langue' | 'origine'>, lien: string, mentionIa = false): string {
  const r = RESEAUX[reseau];
  const dieses = c.legende.match(/(?:^|\s)#[\p{L}\p{N}_]+/gu)?.map((x) => x.trim()).join(' ') ?? '';
  const corps = c.legende.replace(/(?:^|\s)#[\p{L}\p{N}_]+/gu, '').trim();
  const fin = [
    r.lienCliquable ? lien : c.langue === 'fr' ? 'Lien en bio' : 'Link in bio',
    mentionIa && c.origine === 'ia' ? (c.langue === 'fr' ? 'Texte écrit avec une IA.' : 'Text written with AI.') : '',
    dieses,
  ].filter(Boolean).join('\n');
  return `${raccourcir(corps, Math.max(40, r.legendeMax - fin.length - 2))}\n\n${fin}`;
}

export const titreDe = (diapos: Diapo[], max = 90) => raccourcir(sansBalises(textesDe(diapos[0]!).filter(Boolean).join(' ')), max);

/** Texte de remplacement pour les lecteurs d'écran, demandé par Bluesky et Mastodon. */
export const descriptionDe = (diapos: Diapo[]) => raccourcir(sansBalises(diapos.map((d) => textesDe(d).filter(Boolean).join(', ')).join('. ')), 900);

export function scenarioDe(c: Pick<Contenu, 'format' | 'style' | 'son' | 'langue' | 'diapos'>, p: Pick<Projet, 'marque'>, offre: OffreId): Scenario {
  return { format: c.format, style: c.style, son: c.son, langue: c.langue, marque: p.marque, diapos: c.diapos, filigrane: offre === 'gratuit' };
}

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export const nouveauCode = (octets: Uint8Array) => [...octets].map((o) => ALPHABET[o % ALPHABET.length]).join('');
