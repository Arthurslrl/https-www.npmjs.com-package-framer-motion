import { CheckCircle, CircleNotch, Copy, Check, Warning, WarningOctagon, X } from '@phosphor-icons/react';
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Contenu, Verification } from '../domaine';

/** Un tambour vu de face : deux cercles serrés par le zigzag des cordes. */
export function Embleme({ taille = 30 }: { taille?: number }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="2" y="3" width="28" height="26" rx="5" fill="#FF4B24" />
      <path d="M2 8a5 5 0 0 1 5-5h18a5 5 0 0 1 5 5v1.5H2zM2 22.5h28V24a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5z" fill="currentColor" />
      <path d="m2.5 21.5 5.4-11 5.4 11 5.4-11 5.4 11 5.4-11" fill="none" stroke="#fff" strokeWidth="2.3" strokeLinejoin="round" />
    </svg>
  );
}
export const Marque = ({ href = '#', taille }: { href?: string; taille?: number }) => <a className="marque" href={href} translate="no"><Embleme taille={taille ?? 30} />Tambour</a>;

export function Zigzag({ couleur = 'var(--encre)', fond = 'transparent', haut = 34 }: { couleur?: string; fond?: string; haut?: number }) {
  const id = useId();
  return (
    <svg width="100%" height={haut} aria-hidden="true" style={{ background: fond }}>
      <defs><pattern id={id} width={haut * 1.1} height={haut} patternUnits="userSpaceOnUse"><path d={`M0 ${haut * 0.82} L${haut * 0.55} ${haut * 0.18} L${haut * 1.1} ${haut * 0.82}`} fill="none" stroke={couleur} strokeWidth={haut * 0.11} strokeLinejoin="round" strokeLinecap="square" /></pattern></defs>
      <rect width="100%" height={haut} fill={`url(#${id})`} />
    </svg>
  );
}

export const Attente = ({ taille = 18 }: { taille?: number }) => <CircleNotch size={taille} weight="bold" className="tourne" aria-hidden="true" />;

/* Annonces */
interface Annonce { id: number; texte: string; genre: 'ok' | 'erreur'; action?: { nom: string; faire: () => void } }
let annonces: Annonce[] = [];
const oreilles = new Set<() => void>();
const poser = (l: Annonce[]) => { annonces = l; oreilles.forEach((f) => f()); };
export function annoncer(texte: string, genre: Annonce['genre'] = 'ok', action?: Annonce['action']) {
  const id = Date.now() + Math.random();
  poser([{ id, texte, genre, ...(action ? { action } : {}) }]);
  setTimeout(() => poser(annonces.filter((a) => a.id !== id)), action ? 8000 : 4600);
}
export function Annonces() {
  const l = useSyncExternalStore((f) => (oreilles.add(f), () => void oreilles.delete(f)), () => annonces, () => annonces);
  return (
    <div className="annonces" role="status" aria-live="polite">
      {l.map((a) => (
        <div key={a.id} className="annonce">
          {a.genre === 'ok' ? <CheckCircle size={20} weight="fill" color="#6FE0AE" /> : <Warning size={20} weight="fill" color="#FFB49F" />}
          <span>{a.texte}</span>
          {a.action && <button onClick={() => { poser(annonces.filter((x) => x.id !== a.id)); a.action!.faire(); }}>{a.action.nom}</button>}
        </div>
      ))}
    </div>
  );
}

/** Lance une action, montre l'attente, dit ce qui n'a pas marché. */
export function useAction() {
  const [occupe, setOccupe] = useState<string | null>(null);
  const lancer = useCallback(async <T,>(cle: string, f: () => Promise<T>, reussite?: string | ((r: T) => string)): Promise<T | undefined> => {
    setOccupe(cle);
    try {
      const r = await f();
      if (reussite) annoncer(typeof reussite === 'string' ? reussite : reussite(r));
      return r;
    } catch (e) {
      annoncer(e instanceof Error ? e.message : 'Quelque chose a cassé.', 'erreur');
      return undefined;
    } finally {
      setOccupe(null);
    }
  }, []);
  return { occupe, lancer };
}

export function Fenetre({ titre, fermer, children, pied, large }: { titre: string; fermer: () => void; children: ReactNode; pied?: ReactNode; large?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    const o = document.documentElement.style;
    o.overflow = 'hidden';
    return () => { o.overflow = ''; };
  }, []);
  return (
    <dialog ref={ref} className={`fenetre ${large ? 'fenetre-large' : ''}`} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); fermer(); }} onClick={(e) => { if (e.target === ref.current) fermer(); }}>
      <header><h2 id={id}>{titre}</h2><button className="b b-nu b-icone" onClick={fermer} aria-label="Fermer"><X size={20} weight="bold" /></button></header>
      <div className="fenetre-corps">{children}</div>
      {pied && <div className="fenetre-pied">{pied}</div>}
    </dialog>
  );
}

export function Champ({ libelle, aide, faute, children }: { libelle: string; aide?: ReactNode; faute?: string | undefined; children: (p: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode }) {
  const id = useId();
  return (
    <div className="champ">
      <label htmlFor={id}>{libelle}</label>
      {children({ id, ...(aide || faute ? { 'aria-describedby': `${id}-a` } : {}), ...(faute ? { 'aria-invalid': true } : {}) })}
      {(faute || aide) && <small id={`${id}-a`} className={faute ? 'faute' : ''}>{faute ?? aide}</small>}
    </div>
  );
}

export function Segments<T extends string>({ nom, valeur, choix, changer }: { nom: string; valeur: T; choix: readonly { id: T; nom: ReactNode; n?: number }[]; changer: (v: T) => void }) {
  return <div className="segments" role="group" aria-label={nom}>{choix.map((c) => <button key={c.id} type="button" aria-pressed={c.id === valeur} onClick={() => changer(c.id)}>{c.nom}{c.n !== undefined && <span className="chiffres">{c.n}</span>}</button>)}</div>;
}
export const Bascule = ({ actif, changer, children, cache }: { actif: boolean; changer: (v: boolean) => void; children: ReactNode; cache?: boolean }) => <button type="button" role="switch" aria-checked={actif} className="bascule" onClick={() => changer(!actif)}><i aria-hidden="true" /><span className={cache ? 'vh' : ''}>{children}</span></button>;

export async function copier(texte: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    const t = document.createElement('textarea');
    t.value = texte;
    t.style.cssText = 'position:fixed;opacity:0';
    (document.querySelector('dialog[open]') ?? document.body).append(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  }
}
export function Copier({ texte, nom = 'Copier', className = 'b-doux', annonce }: { texte: string | (() => Promise<string>); nom?: string; className?: string; annonce?: string }) {
  const [fait, setFait] = useState(false);
  return (
    <button type="button" className={`b ${className}`} onClick={async () => {
      const ok = await copier(typeof texte === 'string' ? texte : await texte().catch(() => ''));
      if (!ok) return annoncer('Copie refusée par le navigateur. Sélectionne le texte à la main.', 'erreur');
      setFait(true);
      if (annonce) annoncer(annonce);
      setTimeout(() => setFait(false), 1800);
    }}>{fait ? <Check size={18} weight="bold" /> : <Copy size={18} weight="bold" />}{fait ? 'Copié' : nom}</button>
  );
}

export function EtatVerif({ v }: { v: Pick<Verification, 'etat' | 'points'> }) {
  const n = v.points.filter((p) => p.gravite !== 'conseil').length;
  if (v.etat === 'vert') return <span className="puce puce-vert"><CheckCircle size={15} weight="fill" />Vérifié</span>;
  if (v.etat === 'orange') return <span className="puce puce-orange"><Warning size={15} weight="fill" />{n} à relire</span>;
  return <span className="puce puce-rouge"><WarningOctagon size={15} weight="fill" />Bloqué</span>;
}

export const NOMS_STATUT: Record<Contenu['statut'], string> = { a_valider: 'À valider', programme: 'Programmé', publie: 'Publié', echec: 'Échec', ecarte: 'Écarté' };
export const NOMS_FORMAT: Record<Contenu['format'], string> = { video: 'Vidéo', diapos: 'Diaporama', carrousel: 'Carrousel' };

export const quand = (iso: string, fuseau: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) => new Intl.DateTimeFormat('fr', { timeZone: fuseau, ...o }).format(new Date(iso)).replace(',', '');
export const nombre = (n: number) => new Intl.NumberFormat('fr').format(n);
export const euros = (c: number) => new Intl.NumberFormat('fr', { style: 'currency', currency: 'EUR', maximumFractionDigits: c % 100 ? 2 : 0 }).format(c / 100);
export const pluriel = (n: number, un: string, des = `${un}s`) => `${nombre(n)} ${n > 1 ? des : un}`;
