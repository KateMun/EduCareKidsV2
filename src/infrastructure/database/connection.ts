import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Gestor de conexiones SQLite con activación obligatoria de claves foráneas (3FN).
 */
export class DatabaseConnection {
  private static instance: DatabaseSync | null = null;
  private static currentPath: string | null = null;

  /**
   * Resuelve la ruta de base de datos por defecto (archivo raíz o EDUCARE_DB_PATH).
   */
  public static resolveDefaultDbPath(): string {
    return process.env.EDUCARE_DB_PATH || path.resolve(process.cwd(), 'educare_kids.db');
  }

  /**
   * Obtiene o inicializa la conexión compartida de aplicación.
   */
  public static getInstance(dbPath: string = DatabaseConnection.resolveDefaultDbPath()): DatabaseSync {
    if (!DatabaseConnection.instance || DatabaseConnection.currentPath !== dbPath) {
      DatabaseConnection.resetInstance();
      DatabaseConnection.instance = DatabaseConnection.openAndInitialize(dbPath);
      DatabaseConnection.currentPath = dbPath;
    }
    return DatabaseConnection.instance;
  }

  /**
   * Crea una instancia SQLite aislada (por defecto en memoria) para pruebas o tareas independientes.
   */
  public static createIsolatedInstance(dbPath: string = ':memory:'): DatabaseSync {
    return DatabaseConnection.openAndInitialize(dbPath);
  }

  /**
   * Cierra la conexión singleton actual.
   */
  public static resetInstance(): void {
    if (DatabaseConnection.instance) {
      try {
        DatabaseConnection.instance.close();
      } catch {
        // Ignora errores si la conexión ya estaba cerrada.
      }
      DatabaseConnection.instance = null;
      DatabaseConnection.currentPath = null;
    }
  }

  /**
   * Aplica el script DDL maestro de las 17 tablas en 3FN sobre una conexión abierta.
   */
  public static initSchema(db: DatabaseSync): void {
    db.exec('PRAGMA foreign_keys = ON;');
    const candidates = [
      path.resolve(process.cwd(), 'src', 'infrastructure', 'database', 'schema.sql'),
      path.resolve(process.cwd(), 'migrations', '001_initial_schema.sql'),
    ];

    for (const schemaPath of candidates) {
      if (fs.existsSync(schemaPath)) {
        const sql = fs.readFileSync(schemaPath, 'utf8');
        db.exec(sql);
        return;
      }
    }

    throw new Error('No se encontró el script DDL maestro (schema.sql ni 001_initial_schema.sql)');
  }

  private static openAndInitialize(dbPath: string): DatabaseSync {
    const db = new DatabaseSync(dbPath);
    DatabaseConnection.initSchema(db);
    return db;
  }
}
