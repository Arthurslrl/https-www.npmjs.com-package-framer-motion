import { lookup } from 'node:dns';
import { request as http } from 'node:http';
import { request as https } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { Souci } from '../api/env';

const interdits = new BlockList();
for (const [r, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]] as const) interdits.addSubnet(r, n, 'ipv4');
for (const [r, n] of [['::', 128], ['::1', 128], ['64:ff9b::', 96], ['100::', 64], ['2001:db8::', 32], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]] as const) interdits.addSubnet(r, n, 'ipv6');

export function adressePrivee(ip: string): boolean {
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1];
  if (v4) return interdits.check(v4, 'ipv4');
  if (/^::ffff:/i.test(ip)) return true;
  return interdits.check(ip, isIP(ip) === 6 ? 'ipv6' : 'ipv4');
}

/** Résolution contrôlée au moment de la connexion : un DNS qui change de réponse ne passe pas. */
const resoudre: LookupFunction = (hote, options, suite) => {
  lookup(hote, { ...options, all: true }, (e, adresses) => {
    if (e) return suite(e, '', 4);
    if (!adresses.length || adresses.some((a) => adressePrivee(a.address))) return suite(Object.assign(new Error('Adresse interdite'), { code: 'EPRIVE' }), '', 4);
    if ((options as { all?: boolean }).all) (suite as unknown as (e: null, a: typeof adresses) => void)(null, adresses);
    else suite(null, adresses[0]!.address, adresses[0]!.family);
  });
};

export interface Options { prives?: boolean; max?: number; delai?: number }

/** `fetch` pour les adresses données par l'utilisateur : ports web, réseau public, taille et durée bornées. */
export async function appelerInconnu(url: string, init: RequestInit = {}, o: Options = {}, sauts = 0): Promise<Response> {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new Souci(422, 'Adresse invalide.');
  }
  const nu = u.hostname.replace(/^\[|\]$/g, '');
  if (!/^https?:$/.test(u.protocol) || u.username || (!o.prives && ((u.port && !['80', '443', '8080', '8443'].includes(u.port)) || (isIP(nu) && adressePrivee(nu))))) throw new Souci(422, 'Cette adresse n’est pas autorisée.');
  const demande = new Request(url, { ...init, ...(init.body ? { duplex: 'half' } : {}) } as RequestInit);
  const corps = init.body ? Buffer.from(await demande.arrayBuffer()) : undefined;
  const max = o.max ?? 5_000_000;
  const entetes: Record<string, string> = { 'user-agent': 'Tambour/1.0', ...Object.fromEntries(demande.headers), ...(corps ? { 'content-length': String(corps.length) } : {}) };
  const reponse = await new Promise<Response>((ok, non) => {
    const r = (u.protocol === 'https:' ? https : http)(u, { method: demande.method, headers: entetes, timeout: o.delai ?? 60_000, ...(o.prives ? {} : { lookup: resoudre }) }, (res) => {
      const morceaux: Buffer[] = [];
      let taille = 0;
      res.on('data', (d: Buffer) => {
        taille += d.length;
        if (taille > max) r.destroy(new Error('Réponse trop lourde'));
        else morceaux.push(d);
      });
      res.on('end', () => {
        const statut = res.statusCode ?? 502;
        const h = new Headers();
        for (const [k, v] of Object.entries(res.headers)) if (v) h.set(k, Array.isArray(v) ? v.join(', ') : v);
        ok(new Response([204, 205, 304].includes(statut) ? null : Buffer.concat(morceaux), { status: statut, headers: h }));
      });
      res.on('error', non);
    });
    r.on('timeout', () => r.destroy(new Error('Délai dépassé')));
    r.on('error', (e: NodeJS.ErrnoException) => non(e.code === 'EPRIVE' ? new Souci(422, 'Cette adresse n’est pas autorisée.') : new Souci(502, `${u.hostname} ne répond pas.`)));
    r.end(corps);
  });
  const vers = reponse.headers.get('location');
  if (vers && [301, 302, 303, 307, 308].includes(reponse.status) && demande.method === 'GET') {
    if (sauts >= 4) throw new Souci(502, 'Trop de redirections.');
    const suite = new URL(vers, u);
    /** Un jeton ne suit pas une redirection vers un autre site. */
    return appelerInconnu(suite.href, suite.origin === u.origin ? init : { headers: { accept: demande.headers.get('accept') ?? '*/*' } }, o, sauts + 1);
  }
  return reponse;
}
