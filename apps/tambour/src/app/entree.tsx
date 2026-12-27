import { StrictMode, Suspense, lazy } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import './base.css';
import './app.css';
import '../site/site.css';
import { useHash } from './client';
import { Site } from '../site/Site';

const App = lazy(() => import('./App').then((m) => ({ default: m.App })));
const Envoi = lazy(() => import('./vues/Envoi').then((m) => ({ default: m.Envoi })));

/** Sur claude.ai il n'y a qu'une page : l'ancre choisit entre le site et l'app. */
const DANS_APP = /^(semaine|faits|studio|veille|resultats|reglages|depart)(-|$)/;
function Apercu() {
  return DANS_APP.test(useHash()) ? <Suspense><App /></Suspense> : <Site />;
}

const racine = document.getElementById('racine')!;
const chemin = location.pathname;
const jeton = /^\/envoi\/([\w-]+)/.exec(chemin)?.[1];
const page = __APERCU__ ? <Apercu /> : jeton ? <Suspense><Envoi jeton={jeton} /></Suspense> : chemin.startsWith('/app') ? <Suspense><App /></Suspense> : null;
if (page) {
  racine.textContent = '';
  createRoot(racine).render(<StrictMode>{page}</StrictMode>);
} else if (racine.firstElementChild) hydrateRoot(racine, <StrictMode><Site /></StrictMode>);
else createRoot(racine).render(<StrictMode><Site /></StrictMode>);
