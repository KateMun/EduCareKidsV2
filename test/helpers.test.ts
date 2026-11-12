import { afterEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { closeTestDatabase, createTestDatabase } from './helpers/testDatabase.ts';

describe('Helper SQLite en Memoria (ECK-33 / SUB-102-02)', () => {
  const openedDbs: DatabaseSync[] = [];

  afterEach(() => {
    while (openedDbs.length > 0) {
      closeTestDatabase(openedDbs.pop());
    }
  });

  it('inicializa de forma síncrona las 17 tablas 3FN con PRAGMA foreign_keys = ON', () => {
    const db = createTestDatabase();
    openedDbs.push(db);

    const fk = db.prepare('PRAGMA foreign_keys;').get() as { foreign_keys: number };
    expect(fk.foreign_keys).toBe(1);

    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%';")
      .all() as Array<{ name: string }>;
    expect(tables).toHaveLength(17);
  });

  it('mantiene aislamiento absoluto entre instancias sin contaminar pruebas siguientes', () => {
    const db1 = createTestDatabase({ seed: true });
    const db2 = createTestDatabase({ seed: false });
    openedDbs.push(db1, db2);

    const countDb1 = (db1.prepare('SELECT COUNT(*) AS total FROM configuracion_sede;').get() as { total: number }).total;
    const countDb2 = (db2.prepare('SELECT COUNT(*) AS total FROM configuracion_sede;').get() as { total: number }).total;

    expect(countDb1).toBe(1);
    expect(countDb2).toBe(0);
  });

  it('permite cerrar de forma segura e idempotente con closeTestDatabase()', () => {
    const db = createTestDatabase();
    closeTestDatabase(db);
    expect(() => closeTestDatabase(db)).not.toThrow();
    expect(() => closeTestDatabase(null)).not.toThrow();
  });
});
