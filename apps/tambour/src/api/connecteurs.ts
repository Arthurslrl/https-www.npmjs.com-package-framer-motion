import { descriptionDe, legendePour, RESEAUX, titreDe, type Connexion, type Contenu, type GenreConnexion, type Projet, type ReseauId } from '../domaine';
import { DIMENSIONS } from '../moteur/types';
import { hmac, Souci, type Env, type Fichier } from './env';

export interface Champ {
  cle: string;
  libelle: string;
  exemple: string;
  secret?: boolean;
}

export interface FicheConnecteur {
  nom: string;
  resume: string;
  reseaux: ReseauId[];
  champs: Champ[];
  /** Où trouver ces informations. */
  aide: string;
  lien?: string;
}

export const CONNECTEURS: Record<GenreConnexion, FicheConnecteur> = {
  telephone: { nom: 'Ton téléphone', resume: 'À l’heure dite, un lien ouvre la vidéo et la légende, prêtes à partager. Gratuit, sans intermédiaire.', reseaux: ['telephone'], champs: [], aide: 'Rien à régler.' },
  uploadpost: { nom: 'Upload-Post', resume: 'TikTok, Instagram, YouTube, Facebook, LinkedIn, X et Threads, en automatique.', reseaux: ['tiktok', 'instagram', 'youtube', 'facebook', 'linkedin', 'x', 'threads'], champs: [{ cle: 'cle', libelle: 'Clé d’API', exemple: 'Copiée depuis Upload-Post', secret: true }, { cle: 'profil', libelle: 'Profil', exemple: 'mon-app' }, { cle: 'reseaux', libelle: 'Réseaux', exemple: 'tiktok, instagram, youtube' }], aide: 'Service tiers, avec son propre abonnement. Crée un profil, relie tes comptes, puis copie la clé.', lien: 'https://www.upload-post.com' },
  bluesky: { nom: 'Bluesky', resume: 'Publication directe, sans intermédiaire.', reseaux: ['bluesky'], champs: [{ cle: 'identifiant', libelle: 'Identifiant', exemple: 'monapp.bsky.social' }, { cle: 'mdp', libelle: 'Mot de passe d’application', exemple: 'xxxx-xxxx-xxxx-xxxx', secret: true }], aide: 'Réglages, Confidentialité et sécurité, Mots de passe d’application. N’utilise jamais ton mot de passe principal.', lien: 'https://bsky.app/settings/app-passwords' },
  mastodon: { nom: 'Mastodon', resume: 'Publication directe sur ton instance.', reseaux: ['mastodon'], champs: [{ cle: 'instance', libelle: 'Instance', exemple: 'mastodon.social' }, { cle: 'jeton', libelle: 'Jeton d’accès', exemple: 'Copié depuis l’instance', secret: true }], aide: 'Préférences, Développement, Nouvelle application, avec les droits write:media et write:statuses.' },
  telegram: { nom: 'Telegram', resume: 'Dans ton canal ou ton groupe.', reseaux: ['telegram'], champs: [{ cle: 'jeton', libelle: 'Jeton du bot', exemple: 'Donné par @BotFather', secret: true }, { cle: 'canal', libelle: 'Canal', exemple: '@moncanal' }], aide: 'Crée un bot avec @BotFather, puis ajoute-le comme administrateur du canal.' },
  discord: { nom: 'Discord', resume: 'Dans le salon de ta communauté.', reseaux: ['discord'], champs: [{ cle: 'adresse', libelle: 'Adresse du webhook', exemple: 'https://discord.com/api/webhooks/…', secret: true }], aide: 'Paramètres du salon, Intégrations, Webhooks.' },
  webhook: { nom: 'Webhook', resume: 'Vers n8n, Make, Zapier ou ton propre code.', reseaux: ['webhook'], champs: [{ cle: 'adresse', libelle: 'Adresse', exemple: 'https://…' }, { cle: 'secret', libelle: 'Secret de signature', exemple: 'Au choix', secret: true }], aide: 'Chaque envoi est signé en HMAC SHA-256, dans l’en-tête X-Tambour-Signature.' },
};

export interface Envoi {
  projet: Projet;
  contenu: Contenu;
  connexion: Connexion;
  secrets: Record<string, string>;
  fichiers: Fichier[];
  lien: string;
  /** Page publique où récupérer le fichier. */
  page: string;
  /** Identifiant stable : rejouer un envoi ne publie pas deux fois. */
  cle: string;
}
export type Retour = { reseau: ReseauId; url?: string; reference?: string; erreur?: string }[];

const blob = (f: Fichier) => new Blob([f.octets as Uint8Array<ArrayBuffer>], { type: f.type });

async function lire(r: Response, service: string): Promise<any> {
  const texte = await r.text();
  let json: any;
  try {
    json = texte ? JSON.parse(texte) : {};
  } catch {
    json = {};
  }
  if (r.ok) return json;
  const raison = json.message ?? json.description ?? json.detail ?? json.error ?? `réponse ${r.status}`;
  throw new Souci(502, `${service} : ${typeof raison === 'string' ? raison.slice(0, 200) : `réponse ${r.status}`}`);
}

const instance = (t = '') => `https://${t.replace(/^https?:\/\//, '').replace(/\/.*$/, '')}`;
const legende = (r: ReseauId, e: Envoi) => legendePour(r, e.contenu, e.lien, e.projet.mentionIa);

export function reseauxChoisis(t = ''): ReseauId[] {
  const connus = CONNECTEURS.uploadpost.reseaux;
  return [...new Set(t.toLowerCase().split(/[\s,;]+/).filter((x): x is ReseauId => connus.includes(x as ReseauId)))];
}

async function sessionBluesky(env: Env, reglages: Record<string, string>, secrets: Record<string, string>) {
  return lire(await env.appeler('https://bsky.social/xrpc/com.atproto.server.createSession', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ identifier: reglages.identifiant?.replace(/^@/, ''), password: secrets.mdp }) }), 'Bluesky');
}

/** Vérifie les accès avant d'enregistrer. Rend le nom du compte et ses réseaux. */
export async function tester(env: Env, genre: GenreConnexion, r: Record<string, string>, s: Record<string, string>): Promise<{ libelle: string; reseaux: ReseauId[] }> {
  switch (genre) {
    case 'telephone':
      return { libelle: 'Partage depuis ton téléphone', reseaux: ['telephone'] };
    case 'uploadpost': {
      const reseaux = reseauxChoisis(r.reseaux);
      if (!reseaux.length) throw new Souci(422, `Choisis au moins un réseau parmi ${CONNECTEURS.uploadpost.reseaux.join(', ')}.`);
      const d = await lire(await env.appeler('https://api.upload-post.com/api/uploadposts/users', { headers: { authorization: `Apikey ${s.cle}` } }), 'Upload-Post');
      const profils: string[] = (d.profiles ?? d.users ?? []).map((p: any) => p.username ?? p);
      if (profils.length && !profils.includes(r.profil!)) throw new Souci(422, `Profil introuvable. Profils disponibles : ${profils.join(', ')}.`);
      return { libelle: r.profil!, reseaux };
    }
    case 'bluesky':
      return { libelle: `@${(await sessionBluesky(env, r, s)).handle}`, reseaux: ['bluesky'] };
    case 'mastodon': {
      const d = await lire(await env.appelerInconnu(`${instance(r.instance)}/api/v1/accounts/verify_credentials`, { headers: { authorization: `Bearer ${s.jeton}` } }), 'Mastodon');
      return { libelle: `@${d.acct ?? d.username}@${instance(r.instance).slice(8)}`, reseaux: ['mastodon'] };
    }
    case 'telegram': {
      const d = await lire(await env.appeler(`https://api.telegram.org/bot${encodeURIComponent(s.jeton!).replace('%3A', ':')}/getChat?chat_id=${encodeURIComponent(r.canal!)}`), 'Telegram');
      return { libelle: d.result?.title ?? r.canal!, reseaux: ['telegram'] };
    }
    case 'discord': {
      if (!/^https:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(s.adresse ?? '')) throw new Souci(422, 'Cette adresse n’est pas celle d’un webhook Discord.');
      return { libelle: (await lire(await env.appeler(s.adresse!), 'Discord')).name ?? 'Discord', reseaux: ['discord'] };
    }
    case 'webhook': {
      let hote: string;
      try {
        hote = new URL(r.adresse!).hostname;
      } catch {
        throw new Souci(422, 'Adresse invalide.');
      }
      return { libelle: hote, reseaux: ['webhook'] };
    }
  }
}

export async function envoyer(env: Env, e: Envoi): Promise<Retour> {
  const { connexion: c, secrets: s, contenu, fichiers } = e;
  const r = c.reglages;
  const video = contenu.format === 'video';
  const { l, h } = DIMENSIONS[contenu.format];
  const alt = descriptionDe(contenu.diapos);
  switch (c.genre) {
    case 'telephone':
      return [];
    case 'uploadpost': {
      const f = new FormData();
      const reseaux = c.reseaux.filter((x) => video || RESEAUX[x].images);
      f.set('user', r.profil!);
      for (const x of reseaux) {
        f.append('platform[]', x);
        if (x !== 'youtube') f.set(`${x}_title`, legende(x, e));
      }
      f.set('title', titreDe(contenu.diapos));
      f.set('youtube_description', legende('youtube', e));
      f.set('async_upload', 'false');
      if (video) f.set('video', blob(fichiers[0]!), 'video.mp4');
      else fichiers.forEach((x) => f.append('photos[]', blob(x), x.nom));
      const d = await lire(await env.appeler(`https://api.upload-post.com/api/${video ? 'upload' : 'upload_photos'}`, { method: 'POST', headers: { authorization: `Apikey ${s.cle}`, 'idempotency-key': e.cle }, body: f }), 'Upload-Post');
      const par = d.results ?? {};
      const reference = d.request_id ?? d.job_id;
      return reseaux.map((reseau) => {
        const x = par[reseau];
        return x && x.success === false
          ? { reseau, erreur: String(x.error ?? x.message ?? 'refusé').slice(0, 200) }
          : { reseau, ...(x?.url ?? x?.post_url ? { url: x.url ?? x.post_url } : {}), ...(reference ? { reference: String(reference) } : {}) };
      });
    }
    case 'bluesky': {
      const session = await sessionBluesky(env, r, s);
      const pds = session.didDoc?.service?.find((x: any) => x.id === '#atproto_pds')?.serviceEndpoint ?? 'https://bsky.social';
      const auth = { authorization: `Bearer ${session.accessJwt}` };
      const deposer = async (f: Fichier) => (await lire(await env.appelerInconnu(`${pds}/xrpc/com.atproto.repo.uploadBlob`, { method: 'POST', headers: { ...auth, 'content-type': f.type }, body: blob(f) }), 'Bluesky')).blob;
      const texte = legende('bluesky', e);
      const octets = new TextEncoder();
      const debut = texte.indexOf(e.lien);
      const facets = debut < 0 ? [] : [{ index: { byteStart: octets.encode(texte.slice(0, debut)).length, byteEnd: octets.encode(texte.slice(0, debut + e.lien.length)).length }, features: [{ $type: 'app.bsky.richtext.facet#link', uri: e.lien }] }];
      const aspectRatio = { width: l, height: h };
      const embed = video
        ? { $type: 'app.bsky.embed.video', video: await deposer(fichiers[0]!), alt, aspectRatio }
        : { $type: 'app.bsky.embed.images', images: await Promise.all(fichiers.slice(0, 4).map(async (f) => ({ image: await deposer(f), alt, aspectRatio }))) };
      const d = await lire(await env.appelerInconnu(`${pds}/xrpc/com.atproto.repo.createRecord`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ repo: session.did, collection: 'app.bsky.feed.post', record: { $type: 'app.bsky.feed.post', text: texte, facets, langs: [contenu.langue], embed, createdAt: env.maintenant().toISOString() } }) }), 'Bluesky');
      return [{ reseau: 'bluesky', reference: d.uri, url: `https://bsky.app/profile/${session.handle}/post/${String(d.uri).split('/').pop()}` }];
    }
    case 'mastodon': {
      const base = instance(r.instance);
      const auth = { authorization: `Bearer ${s.jeton}` };
      const ids: string[] = [];
      for (const f of fichiers.slice(0, 4)) {
        const corps = new FormData();
        corps.set('file', blob(f), f.nom);
        corps.set('description', alt);
        const m = await lire(await env.appelerInconnu(`${base}/api/v2/media`, { method: 'POST', headers: auth, body: corps }), 'Mastodon');
        for (let i = 0; !m.url && i < 40; i++) {
          const etat = await env.appelerInconnu(`${base}/api/v1/media/${m.id}`, { headers: auth });
          if (etat.status === 200) break;
          if (etat.status !== 206) await lire(etat, 'Mastodon');
          await new Promise((ok) => setTimeout(ok, 1500));
        }
        ids.push(m.id);
      }
      const d = await lire(await env.appelerInconnu(`${base}/api/v1/statuses`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json', 'idempotency-key': e.cle }, body: JSON.stringify({ status: legende('mastodon', e), media_ids: ids, language: contenu.langue }) }), 'Mastodon');
      return [{ reseau: 'mastodon', url: d.url, reference: d.id }];
    }
    case 'telegram': {
      const f = new FormData();
      f.set('chat_id', r.canal!);
      const texte = legende('telegram', e);
      if (video || fichiers.length === 1) {
        f.set(video ? 'video' : 'photo', blob(fichiers[0]!), fichiers[0]!.nom);
        f.set('caption', texte);
        if (video) for (const [k, v] of Object.entries({ width: l, height: h, supports_streaming: true })) f.set(k, String(v));
      } else {
        fichiers.slice(0, 10).forEach((x, i) => f.set(`f${i}`, blob(x), x.nom));
        f.set('media', JSON.stringify(fichiers.slice(0, 10).map((_, i) => ({ type: 'photo', media: `attach://f${i}`, ...(i ? {} : { caption: texte }) }))));
      }
      const methode = video ? 'sendVideo' : fichiers.length === 1 ? 'sendPhoto' : 'sendMediaGroup';
      const d = await lire(await env.appeler(`https://api.telegram.org/bot${encodeURIComponent(s.jeton!).replace('%3A', ':')}/${methode}`, { method: 'POST', body: f }), 'Telegram');
      const m = Array.isArray(d.result) ? d.result[0] : d.result;
      return [{ reseau: 'telegram', reference: String(m?.message_id ?? ''), ...(m?.chat?.username ? { url: `https://t.me/${m.chat.username}/${m.message_id}` } : {}) }];
    }
    case 'discord': {
      const f = new FormData();
      f.set('payload_json', JSON.stringify({ content: legende('discord', e), allowed_mentions: { parse: [] } }));
      fichiers.slice(0, 10).forEach((x, i) => f.set(`files[${i}]`, blob(x), x.nom));
      const d = await lire(await env.appeler(`${s.adresse}?wait=true`, { method: 'POST', body: f }), 'Discord');
      return [{ reseau: 'discord', reference: String(d.id ?? '') }];
    }
    case 'webhook': {
      const corps = JSON.stringify({ evenement: 'contenu.a_publier', id: e.cle, projet: e.projet.slug, format: contenu.format, titre: titreDe(contenu.diapos), legende: legende('webhook', e), lien: e.lien, page: e.page, fichiers: fichiers.map((f, i) => ({ nom: f.nom, type: f.type, url: `${e.page.replace('/envoi/', '/api/envoi/')}/fichier/${i}` })) });
      const rep = await env.appelerInconnu(r.adresse!, { method: 'POST', headers: { 'content-type': 'application/json', 'x-tambour-signature': `sha256=${await hmac(s.secret ?? '', corps)}` }, body: corps });
      if (!rep.ok) throw new Souci(502, `Webhook : réponse ${rep.status}`);
      return [{ reseau: 'webhook' }];
    }
  }
}
