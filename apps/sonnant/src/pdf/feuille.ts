import { jsPDF } from 'jspdf';
import urlGras from '../polices/pdf-gras.ttf?url';
import urlTexte from '../polices/pdf-texte.ttf?url';
import urlTitre from '../polices/pdf-titre.ttf?url';

export const MARGE = 22;
const LARGEUR = 210;
const BAS = 297 - 24;
export const UTILE = LARGEUR - MARGE * 2;

const ENCRE = '#16215b';
const GRIS = '#4a5480';
const FILET = '#c9cede';

export type Police = 'texte' | 'gras' | 'titre';

async function enBase64(url: string): Promise<string> {
  // Dans l'aperçu en un seul fichier, la police est déjà dans l'adresse.
  if (url.startsWith('data:')) return url.slice(url.indexOf(',') + 1);
  const octets = new Uint8Array(await (await fetch(url)).arrayBuffer());
  let binaire = '';
  for (let i = 0; i < octets.length; i += 0x8000) binaire += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  return btoa(binaire);
}

let polices: Promise<[Police, string][]> | null = null;

function chargerPolices(): Promise<[Police, string][]> {
  polices ??= Promise.all(
    ([['texte', urlTexte], ['gras', urlGras], ['titre', urlTitre]] as const).map(async ([nom, url]): Promise<[Police, string]> => [nom, await enBase64(url)]),
  ).catch((e: unknown) => {
    polices = null;
    throw e;
  });
  return polices;
}

/** Nos polices couvrent l'alphabet latin accentué. Un autre caractère s'imprimerait en carré vide : on l'adapte. */
export function imprimable(texte: string): string {
  return Array.from(texte.replace(/\u202f/g, '\u00a0'), (c) => {
    if (/[\n\u0020-\u007e\u00a0-\u017f\u0218-\u021b\u2009\u200a\u2013\u2014\u2018-\u201e\u2020-\u2022\u2026\u2039\u203a\u20ac\u2116\u2122\u2212]/.test(c)) return c;
    const simple = c.normalize('NFKD').replace(/[^\u0020-\u007e]/g, '');
    return simple || (/[\p{M}\p{Cf}\p{Cc}\p{So}]/u.test(c) ? '' : '?');
  }).join('');
}

/** Page A4 avec un curseur qui descend et change de page tout seul. */
export class Feuille {
  y = MARGE;
  private constructor(readonly pdf: jsPDF) {}

  static async creer(titre: string): Promise<Feuille> {
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
    for (const [nom, donnees] of await chargerPolices()) {
      pdf.addFileToVFS(`${nom}.ttf`, donnees);
      pdf.addFont(`${nom}.ttf`, nom, 'normal');
    }
    pdf.setProperties({ title: imprimable(titre) });
    pdf.setLanguage('fr-FR');
    return new Feuille(pdf);
  }

  style(police: Police, taille: number, couleur = ENCRE): void {
    this.pdf.setFont(police, 'normal').setFontSize(taille).setTextColor(couleur);
  }

  private hauteurLigne(interligne: number): number {
    return (this.pdf.getFontSize() * interligne * 25.4) / 72;
  }

  reserver(hauteur: number): void {
    if (this.y + hauteur <= BAS) return;
    this.pdf.addPage();
    this.y = MARGE;
  }

  texte(contenu: string, o: { police?: Police; taille?: number; gris?: boolean; x?: number; largeur?: number; interligne?: number; apres?: number } = {}): void {
    const { police = 'texte', taille = 10.5, gris = false, x = MARGE, largeur = UTILE, interligne = 1.45, apres = 0 } = o;
    this.style(police, taille, gris ? GRIS : ENCRE);
    const pas = this.hauteurLigne(interligne);
    const lignes = this.pdf.splitTextToSize(imprimable(contenu), largeur) as string[];
    // Un paragraphe court ne se coupe pas entre deux pages.
    if (lignes.length < 12) this.reserver(pas * lignes.length);
    for (const ligne of lignes) {
      this.reserver(pas);
      this.style(police, taille, gris ? GRIS : ENCRE);
      this.pdf.text(ligne, x, this.y + pas * 0.72);
      this.y += pas;
    }
    this.y += apres;
  }

  filet(): void {
    this.pdf.setDrawColor(FILET).setLineWidth(0.2).line(MARGE, this.y, LARGEUR - MARGE, this.y);
  }

  /** Ligne de tableau. Les colonnes numériques s'alignent à droite. */
  rangee(cellules: string[], largeurs: number[], o: { entete?: boolean; gras?: boolean; droite?: number[] } = {}): void {
    const { entete = false, gras = false, droite = [] } = o;
    const taille = entete ? 8.5 : 10;
    const police: Police = gras ? 'gras' : 'texte';
    this.style(police, taille, entete ? GRIS : ENCRE);
    const pas = this.hauteurLigne(1.35);
    const lignes = cellules.map((c, i) => this.pdf.splitTextToSize(imprimable(c), largeurs[i] - 3) as string[]);
    const hauteur = Math.max(...lignes.map((l) => l.length)) * pas + 3.4;
    this.reserver(hauteur);
    this.style(police, taille, entete ? GRIS : ENCRE);
    let x = MARGE;
    lignes.forEach((l, i) => {
      const aDroite = droite.includes(i);
      l.forEach((ligne, n) => this.pdf.text(ligne, aDroite ? x + largeurs[i] : x, this.y + 1.7 + pas * (n + 0.72), { align: aDroite ? 'right' : 'left' }));
      x += largeurs[i];
    });
    this.y += hauteur;
    this.filet();
  }

  /** Pied de page sur toutes les pages, à poser en dernier. */
  pied(mention: string): void {
    const total = this.pdf.getNumberOfPages();
    for (let n = 1; n <= total; n++) {
      this.pdf.setPage(n);
      this.style('texte', 8, GRIS);
      if (mention) this.pdf.text(imprimable(mention), MARGE, 297 - 13);
      if (total > 1) this.pdf.text(`${n} / ${total}`, LARGEUR - MARGE, 297 - 13, { align: 'right' });
    }
  }

  blob(): Blob {
    return this.pdf.output('blob');
  }
}
