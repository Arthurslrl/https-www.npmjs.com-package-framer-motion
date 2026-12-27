import { Capacitor, registerPlugin } from '@capacitor/core';
import { EST_NATIF } from './partage';

const PAPIER = '#f6f7fb';

/** Peint le fond de la fenêtre derrière les barres du système, sur les Android où la page ne passe pas dessous. */
const Fond = registerPlugin<{ peindre(o: { haut: string; bas: string }): Promise<void> }>('Fond');

const enHexa = (rgb: string): string => `#${(rgb.match(/\d+/g) ?? []).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;

/** Vrai si un texte blanc se lit mieux qu'un texte noir sur cette couleur. */
export function estSombre(hexa: string): boolean {
  const [r, v, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hexa.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * v + 0.0722 * b < 0.179;
}

/** Couleur du bandeau encore visible en haut de l'écran, ou du papier une fois qu'il a défilé. */
function couleurDuHaut(): string {
  if (matchMedia('(min-width: 1000px)').matches) return PAPIER;
  const barre = document.querySelector('.haut-ecran')?.getBoundingClientRect().height ?? 0;
  for (const bandeau of document.querySelectorAll('.alerte, .caisse, .fiche-haut')) {
    const r = bandeau.getBoundingClientRect();
    if (r.width > 0 && r.bottom > barre + 1) return enHexa(getComputedStyle(bandeau).backgroundColor);
  }
  return PAPIER;
}

let actuelle = '';

/** Accorde la barre d'état du téléphone à ce qui se trouve dessous, pour que l'heure reste lisible. */
export function accorderBarre(): void {
  const couleur = couleurDuHaut();
  if (couleur === actuelle) return;
  actuelle = couleur;
  document.documentElement.style.setProperty('--haut-couleur', couleur);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', couleur);
  if (!EST_NATIF) return;
  void import('@capacitor/status-bar').then(({ StatusBar, Style }) => StatusBar.setStyle({ style: estSombre(couleur) ? Style.Dark : Style.Light })).catch(() => undefined);
  if (Capacitor.getPlatform() === 'android') void Fond.peindre({ haut: couleur, bas: PAPIER }).catch(() => undefined);
}

/** Suit le défilement et la rotation, au plus une fois par image. */
export function suivreBarre(): () => void {
  let prevue = 0;
  const prevoir = () => {
    prevue ||= requestAnimationFrame(() => {
      prevue = 0;
      accorderBarre();
    });
  };
  addEventListener('scroll', prevoir, { passive: true });
  addEventListener('resize', prevoir);
  return () => {
    cancelAnimationFrame(prevue);
    removeEventListener('scroll', prevoir);
    removeEventListener('resize', prevoir);
  };
}
