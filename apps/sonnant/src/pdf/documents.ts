import type { Fichier } from '../appareil/partage';
import { formaterEuros, formaterTaux } from '../domaine/argent';
import { dateChiffres, dateLongue, type Jour } from '../domaine/dates';
import { NOM_ETAPE } from '../domaine/etapes';
import type { Emetteur, Lettre } from '../domaine/messages';
import type { Decompte } from '../domaine/penalites';
import type { Facture } from '../domaine/types';
import { Feuille, MARGE, UTILE } from './feuille';
import { methode, NOM_CANAL } from './libelles';

interface Base {
  facture: Facture;
  compte: Decompte;
  emetteur: Emetteur;
  aujourdhui: Jour;
}

const nomDeFichier = (debut: string, f: Facture): string => {
  const suite = (f.numero.trim() || f.client.nom.trim())
    .normalize('NFKD')
    .replace(/[^\w-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${debut}${suite ? `-${suite}` : ''}.pdf`;
};

const lignes = (...parts: string[]): string[] => parts.flatMap((p) => p.split('\n')).map((p) => p.trim()).filter(Boolean);

function coordonnees(e: Emetteur): string[] {
  return lignes(e.nom, e.adresse, e.siret && `SIRET ${e.siret}`, e.email, e.telephone);
}

function bloc(p: Feuille, contenu: string[], x: number, y: number, largeur: number): number {
  p.y = y;
  contenu.forEach((l, i) => p.texte(l, { police: i === 0 ? 'gras' : 'texte', taille: 10, x, largeur, interligne: 1.4 }));
  return p.y;
}

function tableauDecompte(p: Feuille, { facture: f, compte: k }: Base): void {
  const colonnes = [58, 18, 32, 26, 32];
  const droite = [1, 2, 3, 4];
  if (k.lignes.length > 0) {
    p.rangee(['Période', 'Jours', 'Somme due', 'Taux annuel', 'Pénalités'], colonnes, { entete: true, droite });
    for (const l of k.lignes) {
      p.rangee([`${dateChiffres(l.du)} au ${dateChiffres(l.au)}`, String(l.jours), formaterEuros(l.base), formaterTaux(l.taux), formaterEuros(l.montant)], colonnes, { droite });
    }
    p.y += 6;
  }
  const somme = [UTILE - 40, 40];
  const total = (nom: string, valeur: number, gras = false) => p.rangee([nom, formaterEuros(valeur)], somme, { droite: [1], gras });
  total(`Facture${f.numero.trim() ? ` ${f.numero.trim()}` : ''}, échue le ${dateLongue(f.echeance)}`, k.facture);
  if (k.penalites > 0) total(f.client.type === 'entreprise' ? 'Pénalités de retard' : 'Intérêts au taux légal', k.penalites);
  if (k.indemnite > 0) total('Indemnité forfaitaire pour frais de recouvrement', k.indemnite);
  if (k.verse > 0) total('Versements reçus', -k.verse);
  total('Total dû', k.total, true);
  p.y += 5;
  p.texte(methode(f, k), { taille: 8.5, gris: true });
}

export async function pdfDemeure(b: Base & { lettre: Lettre }): Promise<Fichier> {
  const p = await Feuille.creer(b.lettre.objet);
  const hautGauche = bloc(p, coordonnees(b.emetteur), MARGE, MARGE, 78);
  // Le destinataire tombe dans la fenêtre d'une enveloppe longue.
  const hautDroite = bloc(p, lignes(b.facture.client.nom, b.facture.client.adresse), 112, 48, 76);
  p.y = Math.max(hautGauche, hautDroite, 78) + 8;
  p.texte(`Le ${dateLongue(b.aujourdhui)}`, { x: 112, largeur: 76, apres: 6 });
  p.texte('Lettre recommandée avec avis de réception', { gris: true, taille: 9.5, apres: 2 });
  p.texte(`Objet : ${b.lettre.objet.charAt(0).toLowerCase()}${b.lettre.objet.slice(1)}`, { police: 'gras', taille: 11, apres: 6 });
  for (const paragraphe of b.lettre.paragraphes) p.texte(paragraphe, { apres: 3.4 });
  p.y += 4;
  p.reserver(26);
  p.texte(b.emetteur.nom, { police: 'gras', x: 112, largeur: 76 });
  p.texte('Signature :', { x: 112, largeur: 76, gris: true, taille: 9 });

  if (b.compte.lignes.length > 0) {
    p.pdf.addPage();
    p.y = MARGE;
    p.texte('Décompte joint', { police: 'titre', taille: 20, apres: 1 });
    p.texte(`Somme arrêtée au ${dateLongue(b.aujourdhui)}`, { gris: true, apres: 7 });
    tableauDecompte(p, b);
  }
  if (b.emetteur.iban.trim()) {
    p.reserver(20);
    p.y += 6;
    p.texte('Pour payer par virement', { police: 'gras' });
    p.texte(b.emetteur.iban.trim());
  }
  p.pied('');
  return { nom: nomDeFichier('mise-en-demeure', b.facture), type: 'application/pdf', contenu: p.blob() };
}

export async function pdfDecompte(b: Base & { signe: boolean }): Promise<Fichier> {
  const p = await Feuille.creer('Décompte');
  const bas = bloc(p, coordonnees(b.emetteur), MARGE, MARGE, 78);
  const basDroite = bloc(p, lignes(b.facture.client.nom, b.facture.client.adresse), 112, MARGE, 76);
  p.y = Math.max(bas, basDroite) + 12;
  p.texte('Décompte des sommes dues', { police: 'titre', taille: 20, apres: 1 });
  p.texte(`Arrêté au ${dateLongue(b.aujourdhui)}`, { gris: true, apres: 7 });
  tableauDecompte(p, b);
  if (b.emetteur.iban.trim()) {
    p.y += 6;
    p.texte('Pour payer par virement', { police: 'gras' });
    p.texte(b.emetteur.iban.trim());
  }
  p.pied(b.signe ? 'Décompte établi avec Sonnant, l’app qui fait payer les factures en retard' : '');
  return { nom: nomDeFichier('decompte', b.facture), type: 'application/pdf', contenu: p.blob() };
}

export async function pdfDossier(b: Base): Promise<Fichier> {
  const { facture: f, compte: k } = b;
  const p = await Feuille.creer('Dossier de recouvrement');
  p.texte('Dossier de recouvrement', { police: 'titre', taille: 22, apres: 1 });
  p.texte(`Établi le ${dateLongue(b.aujourdhui)}`, { gris: true, apres: 8 });

  const haut = p.y;
  p.texte('Créancier', { gris: true, taille: 9 });
  const gauche = bloc(p, coordonnees(b.emetteur), MARGE, p.y, 78);
  p.y = haut;
  p.texte('Débiteur', { gris: true, taille: 9, x: 112, largeur: 76 });
  const c = f.client;
  const droite = bloc(p, lignes(c.nom, c.adresse, c.email, c.telephone), 112, p.y, 76);
  p.y = Math.max(gauche, droite) + 8;

  const titre = (t: string) => {
    p.reserver(24);
    p.texte(t, { police: 'gras', taille: 12.5, apres: 2 });
  };

  titre('La créance');
  const deux = [58, UTILE - 58];
  if (f.numero.trim()) p.rangee(['Facture', f.numero.trim()], deux);
  if (f.objet.trim()) p.rangee(['Objet', f.objet.trim()], deux);
  if (f.emission) p.rangee(['Émise le', dateLongue(f.emission)], deux);
  p.rangee(['Échue le', `${dateLongue(f.echeance)}, soit ${k.joursRetard} ${k.joursRetard > 1 ? 'jours' : 'jour'} de retard`], deux);
  p.rangee(['Montant TTC', formaterEuros(f.montant)], deux);
  p.y += 8;

  titre('Les démarches déjà faites');
  const demarches = [
    ...f.actions.map((a) => ({ date: a.date, texte: `${NOM_ETAPE[a.etape]}${a.canal === 'autre' ? '' : `, par ${NOM_CANAL[a.canal]}`}` })),
    ...f.paiements.map((v) => ({ date: v.date, texte: `Versement reçu : ${formaterEuros(v.montant)}` })),
  ].sort((x, y) => x.date.localeCompare(y.date));
  if (f.actions.length === 0) p.texte('Aucune relance enregistrée.');
  for (const d of demarches) p.rangee([dateLongue(d.date), d.texte], deux);
  p.y += 8;

  titre(`Les sommes dues au ${dateLongue(b.aujourdhui)}`);
  tableauDecompte(p, b);
  p.y += 8;

  titre('Pièces à joindre');
  for (const piece of [
    'La facture',
    'Le devis signé, le contrat ou le bon de commande',
    'La preuve que le travail est fait ou livré : bon de livraison, procès-verbal, échanges',
    'Les relances envoyées',
    'La mise en demeure, avec la preuve de dépôt et l’avis de réception',
    ...(f.client.type === 'entreprise' ? ['Un extrait Kbis récent du client, ou sa fiche annuaire-entreprises.data.gouv.fr'] : []),
  ]) {
    p.reserver(7);
    p.pdf.setDrawColor('#16215b').setLineWidth(0.25).rect(MARGE, p.y + 1.1, 3, 3);
    p.texte(piece, { x: MARGE + 6, largeur: UTILE - 6, apres: 1 });
  }
  p.pied('');
  return { nom: nomDeFichier('dossier', f), type: 'application/pdf', contenu: p.blob() };
}
