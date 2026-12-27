const MONTANT_MAX = 100_000_000_000; // un milliard d'euros, en centimes

/**
 * Lit un montant tapé au clavier et le rend en centimes, ou null s'il n'est pas clair.
 * Accepte « 1200 », « 1 200,50 », « 1200.5 », « 1.200,50 », « 1,200.50 ».
 */
export function lireMontant(saisie: string): number | null {
  const texte = saisie.replace(/[\s\u00a0\u202f€]/g, '');
  if (!/^\d[\d.,]*$/.test(texte)) return null;

  const dernierPoint = texte.lastIndexOf('.');
  const derniereVirgule = texte.lastIndexOf(',');
  let entiers = texte;
  let decimales = '';

  if (dernierPoint >= 0 && derniereVirgule >= 0) {
    const decimal = dernierPoint > derniereVirgule ? '.' : ',';
    const milliers = decimal === '.' ? ',' : '.';
    const morceaux = texte.split(decimal);
    if (morceaux.length !== 2) return null;
    [entiers, decimales] = morceaux;
    if (!estGroupeParMilliers(entiers, milliers)) return null;
    entiers = entiers.split(milliers).join('');
  } else if (dernierPoint >= 0 || derniereVirgule >= 0) {
    const separateur = dernierPoint >= 0 ? '.' : ',';
    // En français la virgule annonce les centimes : « 12,345 » est une faute de frappe, pas douze mille euros.
    if (separateur === ',' && derniereVirgule === texte.indexOf(',') && texte.length - derniereVirgule > 3) return null;
    if (estGroupeParMilliers(texte, separateur)) {
      entiers = texte.split(separateur).join('');
    } else {
      const morceaux = texte.split(separateur);
      if (morceaux.length !== 2) return null;
      [entiers, decimales] = morceaux;
    }
  }

  if (!/^\d+$/.test(entiers) || !/^\d{0,2}$/.test(decimales)) return null;
  const centimes = Number(entiers) * 100 + Number(decimales.padEnd(2, '0'));
  return centimes > 0 && centimes <= MONTANT_MAX ? centimes : null;
}

function estGroupeParMilliers(texte: string, separateur: string): boolean {
  const groupes = texte.split(separateur);
  return groupes.length > 1 && /^\d{1,3}$/.test(groupes[0]) && groupes.slice(1).every((g) => /^\d{3}$/.test(g));
}

const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const pourcent = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** L'espace fine d'Intl manque dans nos polices : on la remplace par une espace insécable. */
export const formaterEuros = (centimes: number): string => euros.format(centimes / 100).replace(/\u202f/g, '\u00a0');
/** Taux en centièmes de pour cent : 1240 devient « 12,40 % ». */
export const formaterTaux = (taux: number): string => `${pourcent.format(taux / 100)}\u00a0%`;
/** « 1200,50 », pour préremplir un champ de saisie. */
export const montantPourChamp = (centimes: number): string => (centimes / 100).toFixed(2).replace('.', ',');
