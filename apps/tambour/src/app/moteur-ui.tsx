import { Pause, Play, SpeakerHigh, SpeakerSlash } from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { chronologie, dessinerDiapo, dessinerInstant, DIMENSIONS, oublierMesures, POLICES, synthetiser, coup, FREQUENCE, type Bande, type ImageChargee, type Scenario } from '../moteur';
import { requete } from './client';

/* Polices : le moteur mesure le texte, il doit attendre qu'elles soient là. */
let pretes = false;
const attente = new Set<() => void>();
if (typeof document !== 'undefined') {
  void Promise.allSettled(POLICES.map((p) => document.fonts.load(`40px ${p}`, 'Aé'))).then(() => {
    oublierMesures();
    pretes = true;
    attente.forEach((f) => f());
  });
}
export const usePolices = () => useSyncExternalStore((f) => (attente.add(f), () => void attente.delete(f)), () => pretes, () => false);
export const policesPretes = async () => { await Promise.allSettled(POLICES.map((p) => document.fonts.load(`40px ${p}`, 'Aé'))); oublierMesures(); };

/* Images de l'utilisateur */
const cache = new Map<string, Promise<ImageBitmap | null>>();
export function chargerImage(base: string, id: string): Promise<ImageBitmap | null> {
  const cle = `${base}/${id}`;
  if (!cache.has(cle)) cache.set(cle, requete(cle).then(async (r) => (r.ok ? createImageBitmap(await r.blob()) : null)).catch(() => null));
  return cache.get(cle)!;
}
export async function imagesDe(s: Scenario, base: string): Promise<Map<string, ImageChargee>> {
  const ids = [...new Set([s.marque.logo, ...s.diapos.map((d) => (d.genre === 'ecran' ? d.image : undefined))].filter((x): x is string => !!x))];
  const m = new Map<string, ImageChargee>();
  await Promise.all(ids.map(async (id) => { const i = await chargerImage(base, id); if (i) m.set(id, i); }));
  return m;
}
export function useImages(s: Scenario, base = '') {
  const [images, poser] = useState<Map<string, ImageChargee>>();
  const cle = [s.marque.logo, ...s.diapos.map((d) => (d.genre === 'ecran' ? d.image : ''))].join();
  useEffect(() => {
    let vif = true;
    if (base && cle.replace(/,/g, '')) void imagesDe(s, base).then((m) => vif && poser(m));
    else poser(undefined);
    return () => { vif = false; };
  }, [cle, base]);
  return images;
}

/* Son */
let audio: AudioContext | undefined;
export const contexteAudio = () => {
  audio ??= new AudioContext({ sampleRate: FREQUENCE });
  if (audio.state === 'suspended') void audio.resume();
  return audio;
};
function tampon(b: Bande) {
  const a = contexteAudio();
  const t = a.createBuffer(2, Math.max(1, b.gauche.length), FREQUENCE);
  t.copyToChannel(b.gauche as Float32Array<ArrayBuffer>, 0);
  t.copyToChannel(b.droite as Float32Array<ArrayBuffer>, 1);
  return t;
}
const coups = new Map<string, AudioBuffer>();
export function frapper(genre: Parameters<typeof coup>[0], hauteur = 72, quand = 0, volume = 0.7) {
  const a = contexteAudio();
  const cle = `${genre}${hauteur}`;
  if (!coups.has(cle)) coups.set(cle, tampon(coup(genre, hauteur)));
  const s = a.createBufferSource();
  const g = a.createGain();
  g.gain.value = volume;
  s.buffer = coups.get(cle)!;
  s.connect(g).connect(a.destination);
  s.start(quand ? Math.max(quand, a.currentTime) : a.currentTime);
}

const reduitMaintenant = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function preparer(toile: HTMLCanvasElement, s: Scenario, largeur: number) {
  const { l, h } = DIMENSIONS[s.format];
  const w = Math.min(l, Math.max(60, Math.round(largeur)));
  const haut = Math.round((w * h) / l);
  if (toile.width !== w || toile.height !== haut) { toile.width = w; toile.height = haut; }
  const ctx = toile.getContext('2d')!;
  ctx.setTransform(w / l, 0, 0, haut / h, 0, 0);
  return ctx;
}

/** Image fixe d'une diapo. Se dessine seulement quand elle approche de l'écran. */
export function Vignette({ scenario, i = 0, base = '', className = '' }: { scenario: Scenario; i?: number; base?: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pret = usePolices();
  const images = useImages(scenario, base);
  const { l, h } = DIMENSIONS[scenario.format];
  const cle = JSON.stringify(scenario);
  useEffect(() => {
    const toile = ref.current!;
    if (!pret) return;
    const o = new IntersectionObserver(([e]) => {
      if (!e!.isIntersecting) return;
      o.disconnect();
      dessinerDiapo(preparer(toile, scenario, (toile.clientWidth || 120) * Math.min(2, devicePixelRatio)), scenario, i, images);
    }, { rootMargin: '300px' });
    o.observe(toile);
    return () => o.disconnect();
  }, [cle, i, pret, images]);
  return <span className={`vignette ${className}`} style={{ aspectRatio: `${l} / ${h}`, display: 'block' }}><canvas ref={ref} aria-hidden="true" /></span>;
}

export interface PropsLecteur {
  scenario: Scenario;
  base?: string;
  titre: string;
  auto?: boolean;
  /** Boutons masqués : l'ensemble de la surface met en pause. */
  sobre?: boolean;
  className?: string;
  saut?: { i: number; n: number };
  auChangement?: (i: number) => void;
}

/** Lecture en direct par le vrai moteur : ce que l'on voit est ce qui sera exporté. */
export function Lecteur({ scenario, base = '', titre, auto = false, sobre = false, className = '', saut, auChangement }: PropsLecteur) {
  const toile = useRef<HTMLCanvasElement>(null);
  const boite = useRef<HTMLDivElement>(null);
  const barres = useRef<HTMLDivElement>(null);
  /** À l'arrêt dès l'ouverture, on montre la première scène écrite en entier, puis la lecture part du début. */
  const fixe = useRef(!(auto && !reduitMaintenant()));
  const T = useRef(-1);
  const visible = useRef(false);
  const source = useRef<AudioBufferSourceNode | null>(null);
  const pret = usePolices();
  const images = useImages(scenario, base);
  const [joue, setJoue] = useState(false);
  /** Après l'hydratation seulement : la page pré-rendue ne connaît pas le réglage du visiteur. */
  useEffect(() => { if (auto && !reduitMaintenant()) setJoue(true); }, []);
  const [son, setSon] = useState(false);
  const video = scenario.format === 'video';
  const cle = JSON.stringify(scenario);
  const chrono = useMemo(() => chronologie(scenario), [cle]);
  const { l, h } = DIMENSIONS[scenario.format];
  if (T.current < 0) T.current = fixe.current ? chrono.scenes[0]!.duree * 0.92 : 0;
  const rappel = useRef(auChangement);
  rappel.current = auChangement;

  const couper = () => { try { source.current?.stop(); } catch { /* Déjà arrêté. */ } source.current = null; };
  const peindre = () => {
    const c = toile.current;
    if (!c || !pret) return;
    const ctx = preparer(c, scenario, (c.clientWidth || 270) * Math.min(2, devicePixelRatio));
    const i = Math.max(0, chrono.scenes.findIndex((s) => T.current < s.debut + s.duree));
    if (video) dessinerInstant(ctx, scenario, T.current, images, chrono);
    else dessinerDiapo(ctx, scenario, i, images);
    [...(barres.current?.children ?? [])].forEach((b, k) => {
      const s = chrono.scenes[k];
      if (s) (b as HTMLElement).style.setProperty('--part', `${Math.min(100, Math.max(0, ((T.current - s.debut) / s.duree) * 100))}%`);
    });
    return i;
  };

  useEffect(() => { T.current = Math.min(T.current, chrono.duree - 0.01); peindre(); }, [cle, pret, images]);
  useEffect(() => {
    if (!saut) return;
    const s = chrono.scenes[Math.min(saut.i, chrono.scenes.length - 1)];
    if (!s) return;
    couper();
    fixe.current = false;
    setJoue(false);
    T.current = s.debut + s.duree * 0.92;
    peindre();
  }, [saut?.i, saut?.n]);

  useEffect(() => {
    const o = new IntersectionObserver(([e]) => { visible.current = e!.isIntersecting; if (!e!.isIntersecting) couper(); }, { threshold: 0.2 });
    o.observe(boite.current!);
    const r = new ResizeObserver(() => peindre());
    r.observe(boite.current!);
    return () => { o.disconnect(); r.disconnect(); };
  }, [cle, pret, images]);

  useEffect(() => {
    if (!joue || !pret) return;
    let avant = performance.now();
    let dernier = -1;
    let vif = true;
    let id = requestAnimationFrame(function image(t) {
      if (!vif) return;
      const pas = Math.min(0.1, (t - avant) / 1000);
      avant = t;
      if (visible.current && !document.hidden) {
        T.current += pas;
        if (T.current >= chrono.duree) { T.current = 0; if (son) lancerSon(); }
        const i = peindre();
        if (i !== undefined && i !== dernier) { dernier = i; rappel.current?.(i); }
      }
      id = requestAnimationFrame(image);
    });
    return () => { vif = false; cancelAnimationFrame(id); };
  }, [joue, cle, pret, images, son]);

  const lancerSon = () => {
    couper();
    if (scenario.son === 'muet' || !video) return;
    const a = contexteAudio();
    const s = a.createBufferSource();
    s.buffer = tampon(synthetiser(scenario.son, chrono));
    s.connect(a.destination);
    s.start(0, T.current);
    source.current = s;
  };
  useEffect(() => {
    if (joue && son) lancerSon();
    return couper;
  }, [joue, son, cle]);

  const partir = () => { if (fixe.current) { fixe.current = false; T.current = 0; } };
  const actionner = () => { partir(); setJoue((j) => !j); };
  return (
    <div ref={boite} className={`lecteur ${className}`} style={{ aspectRatio: `${l} / ${h}` }}>
      <canvas ref={toile} role="img" aria-label={titre} />
      <button className="lecteur-voile" onClick={actionner} aria-label={joue ? 'Mettre en pause' : 'Lire'}>{!joue && !saut && <span><Play size={28} weight="fill" /></span>}</button>
      {!sobre && (
        <div className="lecteur-bas">
          <button onClick={actionner} aria-label={joue ? 'Mettre en pause' : 'Lire'}>{joue ? <Pause size={18} weight="fill" /> : <Play size={18} weight="fill" />}</button>
          <div className="lecteur-temps" ref={barres} aria-hidden="true">{scenario.diapos.map((_, i) => <i key={i} />)}</div>
          {video && scenario.son !== 'muet' && <button onClick={() => { contexteAudio(); setSon(!son); if (!joue) { partir(); setJoue(true); } }} aria-pressed={son} aria-label={son ? 'Couper le son' : 'Activer le son'}>{son ? <SpeakerHigh size={18} weight="fill" /> : <SpeakerSlash size={18} weight="fill" />}</button>}
        </div>
      )}
    </div>
  );
}
