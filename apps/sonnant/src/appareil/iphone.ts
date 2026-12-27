import { EST_APERCU } from '../config';
import { EST_NATIF } from './partage';

/** Un iPad récent se présente comme un Mac : seul l'écran tactile le trahit. */
const estAppleTactile = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const estInstalle = (): boolean => (navigator as { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches;

/**
 * Vrai quand le site est ouvert dans un navigateur d'iPhone ou d'iPad au lieu de l'app de l'écran d'accueil.
 * Safari peut y effacer les données d'un site non visité pendant sept jours, et l'app installée ne voit pas ces données.
 */
export const DANS_SAFARI = !EST_NATIF && !EST_APERCU && estAppleTactile() && !estInstalle();
