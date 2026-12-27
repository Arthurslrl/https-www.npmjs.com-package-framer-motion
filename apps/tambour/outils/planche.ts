/** Planche de contrôle : `npx tsx outils/planche.ts <style> <format> <sortie.png> [fixe]` */
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { readdirSync, writeFileSync } from 'node:fs';
import { dessinerDiapo, dessinerInstant, chronologie, DIMENSIONS, STYLES, type Diapo, type Format, type Scenario, type StyleId, type Toile } from '../src/moteur';

const dossier = new URL('../src/polices/', import.meta.url).pathname;
const noms: Record<string, string> = { 'tb-affiche': 'TbAffiche', 'tb-blocs': 'TbBlocs', 'tb-direct': 'TbDirect', 'tb-texte': 'TbTexte', 'tb-console': 'TbConsole', 'tb-revue': 'TbRevue' };
for (const f of readdirSync(dossier)) if (noms[f.replace('.woff2', '')]) GlobalFonts.registerFromPath(dossier + f, noms[f.replace('.woff2', '')]!);

const diapos: Diapo[] = [
  { genre: 'accroche', texte: 'Tu jettes combien de yaourts *par mois* ?' },
  { genre: 'bascule', avant: 'Fouiller le frigo à 19 h', apres: 'Voir ce qui périme *avant* de cuisiner' },
  { genre: 'point', texte: 'Scanne ton ticket de caisse', detail: 'Bocal range tes courses et retient les dates pour toi.' },
  { genre: 'chiffre', valeur: '12 400', legende: 'produits sauvés de la poubelle par nos utilisateurs en novembre' },
  { genre: 'avis', texte: 'Je ne jette presque plus rien depuis septembre', auteur: 'Maïlys, App Store', note: 5 },
  { genre: 'liste', titre: 'Livré cette semaine', lignes: ['Scan du ticket de caisse', 'Liste partagée à deux', 'Alerte la veille de la date'] },
  { genre: 'dialogue', lignes: [{ de: 'eux', texte: 'On peut partager la liste avec mon coloc ?' }, { de: 'nous', texte: 'Pas encore' }, { de: 'nous', texte: 'Attends' }, { de: 'nous', texte: 'C’est en ligne !' }] },
  { genre: 'livraison', commande: 'git push origin main', texte: 'Le partage de liste est là' },
  { genre: 'appel', texte: 'Vide ton frigo, pas ta *poubelle*', mention: 'Lien en bio' },
];
const [style, format, sortie, mode] = process.argv.slice(2) as [StyleId | 'tous', Format, string, string?];
const styles = style === 'tous' ? (Object.keys(STYLES) as StyleId[]) : [style];
const { l, h } = DIMENSIONS[format];
const k = Number(process.env.ECHELLE ?? 0.2);
const planche = createCanvas(Math.ceil((l * k + 10) * diapos.length), Math.ceil((h * k + 10) * styles.length));
const x = planche.getContext('2d');
x.fillStyle = '#888';
x.fillRect(0, 0, planche.width, planche.height);
styles.forEach((s, r) => {
  const scenario: Scenario = { format, style: s, son: 'marche', langue: 'fr', filigrane: true, marque: { nom: 'Bocal', url: 'https://bocal.app', fond: '#1F7A4D', encre: '#10231A', accent: '#FFC531' }, diapos };
  const chrono = chronologie(scenario);
  diapos.forEach((_, i) => {
    const c = createCanvas(l, h);
    const ctx = c.getContext('2d') as unknown as Toile;
    if (mode === 'fixe') dessinerDiapo(ctx, scenario, i);
    else dessinerInstant(ctx, scenario, chrono.scenes[i]!.debut + (mode ? Number(mode) : chrono.scenes[i]!.duree - 0.1));
    x.drawImage(c, i * (l * k + 10), r * (h * k + 10), l * k, h * k);
  });
});
writeFileSync(sortie, planche.encodeSync('jpeg', 88));
console.log('ok', planche.width, planche.height);
