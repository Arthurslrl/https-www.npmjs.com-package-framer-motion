import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Stock, Table } from '../api/env';

export function stockSqlite(fichier: string): Stock & { fermer(): void; copier(vers: string): void } {
  if (fichier !== ':memory:') mkdirSync(dirname(fichier), { recursive: true });
  const db = new DatabaseSync(fichier);
  db.exec(`
    PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 4000;
    CREATE TABLE IF NOT EXISTS docs (t TEXT NOT NULL, id TEXT NOT NULL, parent TEXT NOT NULL DEFAULT '', cle TEXT, doc TEXT NOT NULL, PRIMARY KEY (t, id)) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS docs_parent ON docs (t, parent);
    CREATE UNIQUE INDEX IF NOT EXISTS docs_cle ON docs (t, cle) WHERE cle IS NOT NULL;
  `);
  const q = {
    lire: db.prepare('SELECT doc FROM docs WHERE t = ? AND id = ?'),
    trouver: db.prepare('SELECT doc FROM docs WHERE t = ? AND cle = ?'),
    tous: db.prepare('SELECT doc FROM docs WHERE t = ?'),
    lister: db.prepare('SELECT doc FROM docs WHERE t = ? AND parent = ?'),
    ecrire: db.prepare('INSERT INTO docs (t, id, parent, cle, doc) VALUES (?1, ?2, COALESCE(?3, \'\'), ?4, ?5) ON CONFLICT (t, id) DO UPDATE SET doc = ?5, parent = COALESCE(?3, parent), cle = COALESCE(?4, cle)'),
    supprimer: db.prepare('DELETE FROM docs WHERE t = ? AND id = ?'),
    vider: db.prepare('DELETE FROM docs WHERE t = ? AND parent = ?'),
  };
  const lu = <T>(l: unknown) => (l ? (JSON.parse((l as { doc: string }).doc) as T) : null);
  let profondeur = 0;
  return {
    lire: <T>(t: Table, id: string) => lu<T>(q.lire.get(t, id)),
    trouver: <T>(t: Table, cle: string) => lu<T>(q.trouver.get(t, cle)),
    lister: <T>(t: Table, parent?: string) => (parent === undefined ? q.tous.all(t) : q.lister.all(t, parent)).map((l) => lu<T>(l)!),
    ecrire(t, doc, parent, cle) {
      q.ecrire.run(t, doc.id, parent ?? null, cle ?? null, JSON.stringify(doc));
      return doc;
    },
    supprimer: (t, id) => void q.supprimer.run(t, id),
    vider: (t, parent) => void q.vider.run(t, parent),
    ensemble(f) {
      if (profondeur++) try { return f(); } finally { profondeur--; }
      db.exec('BEGIN IMMEDIATE');
      try {
        const r = f();
        db.exec('COMMIT');
        return r;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      } finally {
        profondeur--;
      }
    },
    fermer: () => db.close(),
    copier: (vers) => void db.prepare('VACUUM INTO ?').run(vers),
  };
}
