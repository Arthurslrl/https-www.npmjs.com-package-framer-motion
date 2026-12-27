import { createRoot } from 'react-dom/client';
import './styles.css';
import { ecouterRappels, programmerRappels } from './appareil/rappels';
import { EST_NATIF } from './appareil/partage';
import { EST_APERCU } from './config';
import { abonner, demarrer, lireEtat } from './etat/magasin';
import { boutique } from './pro/boutique';
import { annoncer, annoncerErreur } from './ui/annonce';
import { App } from './ui/App';
import { aller, remplacer, retourMateriel } from './ui/routes';

async function brancherAppareil(): Promise<void> {
  if (!EST_NATIF) return;
  const { App: Appli } = await import('@capacitor/app');
  await Appli.addListener('backButton', () => {
    const ouvert = document.querySelector<HTMLDialogElement>('dialog[open]');
    if (ouvert) ouvert.close();
    else if (!retourMateriel()) void Appli.exitApp();
  });
  await ecouterRappels((id) => aller({ nom: 'facture', id }));

  // Les notifications suivent chaque changement, une fois que l'utilisateur a fini de taper.
  let dernieres = lireEtat().donnees;
  let minuterie: ReturnType<typeof setTimeout> | undefined;
  const programmer = () => void programmerRappels(lireEtat().donnees, lireEtat().aujourdhui).catch(() => undefined);
  programmer();
  abonner(() => {
    if (lireEtat().donnees === dernieres) return;
    dernieres = lireEtat().donnees;
    clearTimeout(minuterie);
    minuterie = setTimeout(programmer, 800);
  });
}

async function lancer(): Promise<void> {
  await demarrer();
  createRoot(document.getElementById('app') as HTMLElement).render(<App />);
  await brancherAppareil();
  try {
    if ((await (await boutique()).demarrer()) === 'active') {
      remplacer({ nom: 'pro' });
      annoncer('Sonnant Pro est actif');
    }
  } catch (e) {
    annoncerErreur(e);
  }
  if (!EST_NATIF && !EST_APERCU && import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js');
}

// Une nouvelle version est en ligne et l'ancienne page demande un fichier qui n'existe plus : on recharge.
// Une seule fois par minute, sinon un fichier vraiment absent ferait recharger la page sans fin.
window.addEventListener('vite:preloadError', () => {
  try {
    const dernier = Number(sessionStorage.getItem('sonnant.recharge') ?? 0);
    if (Date.now() - dernier < 60_000) return;
    sessionStorage.setItem('sonnant.recharge', String(Date.now()));
    location.reload();
  } catch {
    // Sans mémoire de session, on ne peut pas éviter la boucle : l'erreur s'affiche.
  }
});

void lancer();
