import { EST_NATIF } from './partage';

/** Accorde la barre d'état du téléphone au haut de l'écran : texte clair sur l'encre, foncé sur le papier. */
export function teinterBarre(sombre: boolean): void {
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', sombre ? '#16215b' : '#f6f7fb');
  if (!EST_NATIF) return;
  void import('@capacitor/status-bar').then(({ StatusBar, Style }) => StatusBar.setStyle({ style: sombre ? Style.Dark : Style.Light })).catch(() => undefined);
}
