import type { Stock, Table } from './env';

interface Ligne { doc: { id: string }; parent: string; cle: string }
export type Instantane = Partial<Record<Table, Ligne[]>>;

/** Rangement en mémoire, pour l'aperçu dans la page et pour les tests. */
export function stockMemoire(depart: Instantane = {}, changer: (i: () => Instantane) => void = () => {}): Stock {
  const tables = new Map<Table, Map<string, Ligne>>();
  for (const [t, l] of Object.entries(depart) as [Table, Ligne[]][]) tables.set(t, new Map(l.map((x) => [x.doc.id, x])));
  const table = (t: Table) => tables.get(t) ?? tables.set(t, new Map()).get(t)!;
  const copie = <T>(x: unknown) => structuredClone(x) as T;
  const prevenir = () => changer(() => Object.fromEntries([...tables].map(([t, m]) => [t, [...m.values()]])));
  return {
    lire: <T>(t: Table, id: string) => { const l = table(t).get(id); return l ? copie<T>(l.doc) : null; },
    trouver: <T>(t: Table, cle: string) => { for (const l of table(t).values()) if (l.cle && l.cle === cle) return copie<T>(l.doc); return null; },
    lister: <T>(t: Table, parent?: string) => [...table(t).values()].filter((l) => parent === undefined || l.parent === parent).map((l) => copie<T>(l.doc)),
    ecrire(t, doc, parent, cle) {
      const avant = table(t).get(doc.id);
      table(t).set(doc.id, { doc: copie(doc), parent: parent ?? avant?.parent ?? '', cle: cle ?? avant?.cle ?? '' });
      prevenir();
      return doc;
    },
    supprimer(t, id) { table(t).delete(id); prevenir(); },
    vider(t, parent) { for (const [id, l] of table(t)) if (l.parent === parent) table(t).delete(id); prevenir(); },
    ensemble: (f) => f(),
  };
}
