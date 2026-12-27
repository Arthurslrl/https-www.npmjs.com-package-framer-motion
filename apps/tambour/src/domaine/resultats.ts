import { FORMULES } from './formules';
import { ASSEZ, bras, chances, valeurDe, type Critere, type Mesure } from './pilote';
import { hasard } from '../moteur/temps';
import type { Compteur, Contenu, FormuleId, Resultat } from './types';

export const RIEN: Resultat = { visites: 0, bio: 0, inscriptions: 0, ventes: 0, montant: 0 };

export const cumuler = (l: Pick<Compteur, keyof Resultat>[]): Resultat =>
  l.reduce<Resultat>((s, x) => ({ visites: s.visites + x.visites, bio: s.bio + x.bio, inscriptions: s.inscriptions + x.inscriptions, ventes: s.ventes + x.ventes, montant: s.montant + x.montant }), RIEN);

export interface Bilan {
  total: Resultat;
  precedent: Resultat;
  jours: { jour: string; visites: number; inscriptions: number; ventes: number; montant: number }[];
  contenus: { id: string; resultat: Resultat; valeur: number }[];
  lecons: Lecon[];
  mesures: number;
}

export interface Lecon {
  critere: Critere;
  id: string;
  essais: number;
  rang: number;
  chance: number;
}

export function mesurer(contenus: Contenu[], compteurs: Compteur[]): Mesure[] {
  const par = new Map<string, Compteur[]>();
  for (const c of compteurs) par.set(c.contenuId, [...(par.get(c.contenuId) ?? []), c]);
  return contenus.filter((c) => c.statut === 'publie').map((contenu) => ({ contenu, resultat: cumuler(par.get(contenu.id) ?? []) }));
}

const jourDe = (d: Date) => d.toISOString().slice(0, 10);

export function bilan(contenus: Contenu[], compteurs: Compteur[], maintenant: Date, periode = 28): Bilan {
  const jours = Array.from({ length: periode }, (_, i) => jourDe(new Date(maintenant.getTime() - (periode - 1 - i) * 86_400_000)));
  const debut = jours[0]!;
  const avant = jourDe(new Date(maintenant.getTime() - (2 * periode - 1) * 86_400_000));
  const dans = compteurs.filter((c) => c.jour >= debut);
  const mesures = mesurer(contenus, compteurs);
  const lecons: Lecon[] = [];
  if (mesures.length >= ASSEZ) {
    const alea = hasard(`${mesures.length}:${maintenant.toISOString().slice(0, 10)}`);
    for (const critere of ['formule', 'style', 'format'] as const) {
      const choix = [...new Set(mesures.map((m) => m.contenu[critere] as string))];
      const b = bras(mesures, critere, choix);
      const p = chances(b, alea);
      lecons.push(...b.map((x) => ({ critere, id: x.id, essais: x.essais, rang: x.rang, chance: p.get(x.id)! })).sort((x, y) => y.rang - x.rang));
    }
  }
  return {
    total: cumuler(dans),
    precedent: cumuler(compteurs.filter((c) => c.jour >= avant && c.jour < debut)),
    jours: jours.map((jour) => {
      const { visites, bio, inscriptions, ventes, montant } = cumuler(dans.filter((c) => c.jour === jour));
      return { jour, visites: visites + bio, inscriptions, ventes, montant };
    }),
    contenus: mesures.map((m) => ({ id: m.contenu.id, resultat: m.resultat, valeur: valeurDe(m.resultat) })).sort((a, b) => b.valeur - a.valeur),
    lecons,
    mesures: mesures.length,
  };
}

/** Une phrase honnête : ce qu'on sait, et à partir de combien de contenus. */
export function conclure(b: Bilan): string {
  if (b.mesures < ASSEZ) return `${b.mesures} contenu${b.mesures > 1 ? 's' : ''} mesuré${b.mesures > 1 ? 's' : ''} sur les ${ASSEZ} nécessaires pour comparer. D’ici là, Tambour varie les formules.`;
  const f = b.lecons.filter((l) => l.critere === 'formule' && l.essais >= 2).sort((x, y) => y.chance - x.chance)[0];
  if (!f) return 'Les formules sont encore trop dispersées pour conclure.';
  const nom = FORMULES[f.id as FormuleId]?.nom ?? f.id;
  if (f.chance < 0.45) return `« ${nom} » est en tête, sans avance nette. Tambour continue de varier.`;
  return `« ${nom} » est ta meilleure formule : ${Math.round(f.chance * 100)} % de chances d’être la première, sur ${f.essais} contenus.`;
}
