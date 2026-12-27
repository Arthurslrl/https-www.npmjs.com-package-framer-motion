/** Le kit de lancement de Tambour, fabriqué par Tambour : `npx tsx outils/lancement.ts <dossier>` */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Diapo, Format, Scenario, SonId, StyleId } from '../src/moteur';
import { rendre } from '../src/serveur/rendu/rendre';

const marque = { nom: 'Tambour', url: '', fond: '#FF4B24', encre: '#14131A', accent: '#CFE1FF', logo: 'logo' };
const logo: [string, Uint8Array] = ['logo', readFileSync(new URL('../public/icone-512.png', import.meta.url))];
const kit: { nom: string; format: Format; style: StyleId; son: SonId; diapos: Diapo[] }[] = [
  { nom: '1-tu-livres', format: 'video', style: 'affiche', son: 'marche', diapos: [
    { genre: 'accroche', texte: 'Tu livres. *Personne* ne le sait.' },
    { genre: 'chiffre', valeur: '+84 %', legende: 'de nouvelles apps sur l’App Store début 2026, en un an' },
    { genre: 'bascule', avant: 'Chercher quoi poster le dimanche soir', apres: 'Coller ce que tu viens de *livrer*' },
    { genre: 'liste', titre: 'Tambour s’occupe', lignes: ['De la vidéo', 'De la musique', 'Du calendrier', 'Du compte des clients'] },
    { genre: 'appel', texte: 'Commence *gratuitement*', mention: 'Lien en bio' },
  ] },
  { nom: '2-pas-de-faux-chiffre', format: 'video', style: 'bulles', son: 'soleil', diapos: [
    { genre: 'accroche', texte: 'Une IA qui *refuse* de mentir ?' },
    { genre: 'dialogue', lignes: [{ de: 'eux', texte: 'Écris « 10 000 clients ravis »' }, { de: 'nous', texte: 'Tu as la source ?' }, { de: 'eux', texte: 'Non' }, { de: 'nous', texte: 'Alors ça ne part pas' }] },
    { genre: 'point', texte: 'Chaque chiffre vient d’un *fait réel*', detail: 'Une nouveauté, un avis ou un chiffre que tu as fourni.' },
    { genre: 'appel', texte: 'Du vrai, *publié*', mention: 'Lien en bio' },
  ] },
  { nom: '3-commit-en-video', format: 'video', style: 'console', son: 'tension', diapos: [
    { genre: 'accroche', texte: 'Ton commit devient une *vidéo*' },
    { genre: 'livraison', commande: 'git commit -m "feat: export PDF"', texte: 'L’export PDF est en ligne' },
    { genre: 'point', texte: 'Écrite par *ton IA*', detail: 'Claude, ChatGPT ou Cursor. Celle que tu paies déjà.' },
    { genre: 'appel', texte: 'Branche ton *dépôt*', mention: 'Lien en bio' },
  ] },
  { nom: '4-carrousel-cinq-idees', format: 'carrousel', style: 'blocs', son: 'muet', diapos: [
    { genre: 'accroche', texte: 'Rien à poster ? Tu as déjà *5 idées*' },
    { genre: 'point', texte: 'Ta dernière *mise à jour*', detail: 'Dis ce qu’elle change, pas ce qu’elle ajoute.' },
    { genre: 'point', texte: 'Un avis *mot pour mot*', detail: 'Avec le prénom et la note, sans retouche.' },
    { genre: 'point', texte: 'Un *vrai* chiffre', detail: 'Petit et vrai, plutôt que gros et flou.' },
    { genre: 'point', texte: 'La question du *support*', detail: 'Si un client la pose, d’autres se la posent.' },
    { genre: 'point', texte: 'Les *coulisses*', detail: 'Le premier prototype, même moche.' },
    { genre: 'appel', texte: 'Tambour en fait des *vidéos*', mention: 'Lien en bio' },
  ] },
];
const dossier = process.argv[2] ?? 'lancement';
mkdirSync(dossier, { recursive: true });
await Promise.all(kit.map(async ({ nom, ...s }) => {
  const scenario: Scenario = { ...s, langue: 'fr', filigrane: false, marque };
  const fichiers = await rendre({ scenario, images: [logo], ecritParIa: true });
  fichiers.forEach((f, i) => writeFileSync(`${dossier}/${nom}${fichiers.length > 1 ? `-${i + 1}` : ''}.${s.format === 'video' ? 'mp4' : 'png'}`, f.octets));
}));
