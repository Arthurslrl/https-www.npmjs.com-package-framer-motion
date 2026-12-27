import { formaterEuros, formaterTaux } from './argent';
import { ajouterJours, dateLongue, type Jour } from './dates';
import type { Decompte } from './penalites';
import type { EtapeId, Facture } from './types';

export interface Emetteur {
  nom: string;
  adresse: string;
  siret: string;
  email: string;
  telephone: string;
  iban: string;
}

export interface Message {
  objet: string;
  corps: string;
  /** Version courte, pour SMS et WhatsApp. */
  court: string;
}

export interface Contexte {
  etape: Exclude<EtapeId, 'demeure' | 'suites'>;
  facture: Facture;
  compte: Decompte;
  emetteur: Emetteur;
  aujourdhui: Jour;
  /** Relance ferme : renoncer aux frais si le client paie sous huit jours. */
  geste: boolean;
}

/** « la facture 2026-041 (refonte du site) », ou « ma facture » sans numéro. */
function designation(f: Facture): string {
  const objet = f.objet.trim();
  const numero = f.numero.trim();
  const nom = numero ? `la facture ${numero}` : 'ma facture';
  return objet ? `${nom} (${objet})` : nom;
}

function objetMail(f: Facture): string {
  const numero = f.numero.trim();
  return `Facture${numero ? ` ${numero}` : ''}, échue le ${dateLongue(f.echeance)}`;
}

function blocs(...lignes: (string | false | null)[]): string {
  return lignes.filter(Boolean).join('\n\n');
}

export function redigerMessage(c: Contexte): Message {
  const { facture: f, compte: k, emetteur: moi } = c;
  const quoi = designation(f);
  const numero = f.numero.trim();
  const quoiCourt = numero ? `la facture ${numero}` : 'ma facture';
  const echue = dateLongue(f.echeance);
  const reste = formaterEuros(k.resteFacture);
  const acompte = k.verse > 0 && k.verse < k.facture && `J’ai bien reçu ${formaterEuros(k.verse)}, il reste donc ${reste} à régler.`;
  const iban = moi.iban.trim() && `Vous pouvez payer par virement sur ce compte :\n${moi.iban.trim()}`;
  const signature = moi.nom.trim() || null;
  const signe = signature ? ` ${signature}` : '';
  const pro = f.client.type === 'entreprise';
  const objet = objetMail(f);

  if (c.etape === 'rappel') {
    return {
      objet,
      corps: blocs(
        'Bonjour,',
        `Sauf erreur de ma part, ${quoi} de ${formaterEuros(k.facture)} est arrivée à échéance le ${echue} et je n’ai pas encore reçu le règlement.`,
        acompte,
        'Pouvez-vous me dire quand il est prévu ? S’il est déjà parti, ne tenez pas compte de ce message.',
        iban,
        'Merci et bonne journée,',
        signature,
      ),
      court: `Bonjour, sauf erreur de ma part, ${quoiCourt} (${reste}) est arrivée à échéance le ${echue}. Pouvez-vous me dire quand le règlement est prévu ? Merci,${signe}`,
    };
  }

  if (c.etape === 'relance') {
    return {
      objet: `Relance : ${objet.charAt(0).toLowerCase()}${objet.slice(1)}`,
      corps: blocs(
        'Bonjour,',
        `Je reviens vers vous au sujet de ${quoi} de ${formaterEuros(k.facture)}, échue depuis le ${echue}. Elle reste impayée à ce jour.`,
        acompte,
        'Merci de procéder au règlement cette semaine, ou de me dire aujourd’hui ce qui le bloque.',
        pro && 'Je vous rappelle qu’un retard de paiement entre professionnels entraîne des pénalités et une indemnité de recouvrement.',
        iban,
        'Cordialement,',
        signature,
      ),
      court: `Bonjour, ${quoiCourt} (${reste}) reste impayée depuis le ${echue}. Merci de la régler cette semaine, ou de me dire ce qui bloque. Cordialement,${signe}`,
    };
  }

  const limite = dateLongue(ajouterJours(c.aujourdhui, 8));
  const frais = pro && k.penalites + k.indemnite > 0;
  const detail = `À ce jour, vous devez ${formaterEuros(k.total)} : ${reste} de facture, ${formaterEuros(k.penalites)} de pénalités de retard et ${formaterEuros(k.indemnite)} d’indemnité forfaitaire de recouvrement (article L441-10 du code de commerce).`;
  const somme = frais && !c.geste ? formaterEuros(k.total) : reste;
  return {
    objet: `Dernière relance avant mise en demeure : ${objet.charAt(0).toLowerCase()}${objet.slice(1)}`,
    corps: blocs(
      'Bonjour,',
      `Malgré mes relances, ${quoi}, échue le ${echue}, n’est toujours pas réglée.`,
      acompte,
      frais && detail,
      frais && c.geste
        ? `Si je reçois ${reste} avant le ${limite}, je renonce aux pénalités et à l’indemnité.`
        : `Merci de me régler ${somme} avant le ${limite}.`,
      'Sans paiement à cette date, je vous adresserai une mise en demeure.',
      iban,
      'Cordialement,',
      signature,
    ),
    court: `Bonjour, malgré mes relances, ${quoiCourt} n’est pas réglée. Merci de payer ${somme} avant le ${limite}, faute de quoi je vous adresserai une mise en demeure. Cordialement,${signe}`,
  };
}

export interface Lettre {
  objet: string;
  paragraphes: string[];
}

/** Mise en demeure de payer, prête à partir en recommandé. */
export function lettreDemeure(c: { facture: Facture; compte: Decompte; emetteur: Emetteur; aujourdhui: Jour; delai: number }): Lettre {
  const { facture: f, compte: k } = c;
  const pro = f.client.type === 'entreprise';
  const numero = f.numero.trim();
  const emission = f.emission ? ` du ${dateLongue(f.emission)}` : '';
  const relances = f.actions.filter((a) => a.etape !== 'demeure').map((a) => dateLongue(a.date));
  const taux = k.lignes.at(-1)?.taux;
  const reste = formaterEuros(k.resteFacture);

  const paragraphes = [
    'Madame, Monsieur,',
    `Sauf erreur de ma part, vous restez me devoir la somme de ${reste} au titre de ${designation(f)}${emission}, d’un montant de ${formaterEuros(k.facture)} TTC, échue le ${dateLongue(f.echeance)}.`,
  ];
  if (k.verse > 0) paragraphes.push(`Vos versements, soit ${formaterEuros(k.verse)}, ont été déduits.`);
  if (relances.length > 0) {
    paragraphes.push(
      relances.length === 1 ? `Ma relance du ${relances[0]} est restée sans effet.` : `Mes relances des ${enumerer(relances)} sont restées sans effet.`,
    );
  }
  if (pro) {
    paragraphes.push(
      `En application de l’article L441-10 du code de commerce, s’y ajoutent ${formaterEuros(k.penalites)} de pénalités de retard${taux ? `, au taux annuel en vigueur de ${formaterTaux(taux)}` : ''}, et l’indemnité forfaitaire pour frais de recouvrement de ${formaterEuros(k.indemnite)} fixée par l’article D441-5 du même code. Le décompte est joint.`,
      `En conséquence, je vous mets en demeure de me régler la somme totale de ${formaterEuros(k.total)}, arrêtée au ${dateLongue(c.aujourdhui)}, dans un délai de ${c.delai} jours à compter de la réception de cette lettre. Les pénalités continuent de courir jusqu’au paiement complet.`,
    );
  } else {
    paragraphes.push(
      `En conséquence, je vous mets en demeure de me régler la somme de ${formaterEuros(k.total)} dans un délai de ${c.delai} jours à compter de la réception de cette lettre.`,
      'Cette mise en demeure fait courir les intérêts au taux légal, conformément à l’article 1231-6 du code civil.',
    );
  }
  paragraphes.push(
    'Sans règlement dans ce délai, je saisirai la justice pour obtenir le paiement, sans autre avis.',
    'Je vous prie d’agréer, Madame, Monsieur, mes salutations distinguées.',
  );
  return { objet: `Mise en demeure de payer${numero ? `, facture ${numero}` : ''}`, paragraphes };
}

function enumerer(elements: string[]): string {
  if (elements.length < 2) return elements.join('');
  return `${elements.slice(0, -1).join(', ')} et ${elements.at(-1)}`;
}
