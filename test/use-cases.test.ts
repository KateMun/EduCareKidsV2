import { afterAll, describe, expect, it } from 'vitest';
import {
  getUseCaseByCrud,
  getUseCaseById,
  getUseCasesByEpic,
  getUseCasesByJiraKey,
  getUseCasesByModule,
  USE_CASES_CATALOG,
} from '@/core/use-cases/traceability.ts';
import { closeTestDatabase, createTestDatabase } from './helpers/testDatabase.ts';

describe('Catálogo de Casos de Uso CU-01..CU-16 y Trazabilidad Jira (ECK-35 / SUB-102-04)', () => {
  const db = createTestDatabase();

  afterAll(() => {
    closeTestDatabase(db);
  });

  it('contiene exactamente los 16 casos de uso asociados a CRUD 1..16 sin duplicados', () => {
    expect(USE_CASES_CATALOG).toHaveLength(16);

    const ids = new Set(USE_CASES_CATALOG.map((cu) => cu.id));
    const cruds = new Set(USE_CASES_CATALOG.map((cu) => cu.crudNumber));
    const tables = new Set(USE_CASES_CATALOG.map((cu) => cu.tableName));

    expect(ids.size).toBe(16);
    expect(cruds.size).toBe(16);
    expect(tables.size).toBe(16);

    for (let n = 1; n <= 16; n++) {
      expect(getUseCaseByCrud(n)).toBeDefined();
    }
  });

  it('cada caso de uso referencia una tabla física real creada en el esquema SQLite 3FN', () => {
    const dbTables = new Set(
      (
        db
          .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%';")
          .all() as Array<{ name: string }>
      ).map((r) => r.name)
    );

    for (const cu of USE_CASES_CATALOG) {
      expect(dbTables.has(cu.tableName)).toBe(true);
      expect(cu.jiraKey).toMatch(/^ECK-\d+$/);
    }
  });

  it('resuelve búsquedas por ID, CRUD, clave Jira (ECK-*) y módulo/épica', () => {
    const cu15 = getUseCaseById('cu-15');
    expect(cu15?.tableName).toBe('configuracion_sede');
    expect(cu15?.jiraKey).toBe('ECK-7');
    expect(cu15?.component).toBe('M07-Configuracion');

    expect(getUseCasesByJiraKey('ECK-11').map((c) => c.id)).toEqual(['CU-02', 'CU-03']);
    expect(getUseCasesByModule('M01')).toHaveLength(3);
    expect(getUseCasesByEpic('EP01')).toHaveLength(4);
  });
});
