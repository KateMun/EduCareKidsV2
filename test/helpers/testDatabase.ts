import { DatabaseSync } from 'node:sqlite';
import { DatabaseConnection } from '@/infrastructure/database/connection.ts';
import { seedInitialData } from '@/infrastructure/database/seed.ts';

export interface TestDatabaseOptions {
  seed?: boolean;
  foreignKeys?: boolean;
}

/**
 * Crea una instancia aislada de SQLite en memoria (:memory:) con el DDL completo aplicado
 * y PRAGMA foreign_keys = ON por defecto.
 */
export function createTestDatabase(options: TestDatabaseOptions = {}): DatabaseSync {
  const { seed = false, foreignKeys = true } = options;
  const db = new DatabaseSync(':memory:');

  DatabaseConnection.initSchema(db);
  if (!foreignKeys) {
    db.exec('PRAGMA foreign_keys = OFF;');
  }

  if (seed) {
    seedInitialData(db);
  }

  return db;
}

/**
 * Cierra de forma segura una base de datos de prueba en memoria para garantizar aislamiento total.
 */
export function closeTestDatabase(db: DatabaseSync | null | undefined): void {
  if (!db) return;
  try {
    db.close();
  } catch {
    // Ignora si la instancia ya fue cerrada previamente.
  }
}

/**
 * Utilidad de clase equivalente para limpieza o reinicio explícito entre pruebas.
 */
export class TestDatabaseHelper {
  public static create(options: TestDatabaseOptions = {}): DatabaseSync {
    return createTestDatabase(options);
  }

  public static close(db: DatabaseSync | null | undefined): void {
    closeTestDatabase(db);
  }
}
