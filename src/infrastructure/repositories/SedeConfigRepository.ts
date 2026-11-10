import { DatabaseSync } from 'node:sqlite';
import type {
  CreateSedeConfigDTO,
  SedeConfig,
  UpdateSedeConfigDTO,
} from '../../core/domain/entities/SedeConfig.ts';
import type { ISedeConfigRepository } from '../../core/domain/repositories/ISedeConfigRepository.ts';
import { DatabaseConnection } from '../database/connection.ts';

const UPDATABLE_COLUMNS: ReadonlyArray<keyof UpdateSedeConfigDTO> = [
  'nombre_sede',
  'direccion',
  'codigo_postal',
  'ciudad',
  'radio_max_km',
  'margen_minutos',
  'normativa_interna',
  'activo',
];

/**
 * Implementación SQLite del repositorio CRUD 15 para configuracion_sede.
 */
export class SedeConfigRepository implements ISedeConfigRepository {
  private readonly db: DatabaseSync;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
  }

  public create(data: CreateSedeConfigDTO): SedeConfig {
    const stmt = this.db.prepare(`
      INSERT INTO configuracion_sede (
        nombre_sede, direccion, codigo_postal, ciudad, radio_max_km, margen_minutos, normativa_interna, activo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      data.nombre_sede.trim(),
      data.direccion.trim(),
      data.codigo_postal ?? '46001',
      data.ciudad ?? 'Valencia',
      data.radio_max_km ?? 25.0,
      data.margen_minutos ?? 20,
      data.normativa_interna ?? null,
      data.activo ?? 1
    );

    const insertedId = Number(result.lastInsertRowid);
    const created = this.findById(insertedId);
    if (!created) {
      throw new Error(`Error al recuperar la sede recién creada con ID ${insertedId}`);
    }
    return created;
  }

  public findById(id: number): SedeConfig | null {
    const row = this.db.prepare('SELECT * FROM configuracion_sede WHERE id_sede = ?').get(id);
    return row ? (row as unknown as SedeConfig) : null;
  }

  public findActive(): SedeConfig | null {
    const row = this.db
      .prepare('SELECT * FROM configuracion_sede WHERE activo = 1 ORDER BY id_sede DESC LIMIT 1')
      .get();
    return row ? (row as unknown as SedeConfig) : null;
  }

  public findAll(): SedeConfig[] {
    return this.db
      .prepare('SELECT * FROM configuracion_sede ORDER BY id_sede DESC')
      .all() as unknown as SedeConfig[];
  }

  public update(id: number, data: UpdateSedeConfigDTO): SedeConfig {
    const existing = this.findById(id);
    if (!existing) {
      throw new Error(`No existe configuración de sede con ID ${id}`);
    }

    const assignments: string[] = [];
    const values: Array<string | number | null> = [];

    for (const key of UPDATABLE_COLUMNS) {
      const value = data[key];
      if (value !== undefined) {
        assignments.push(`${key} = ?`);
        values.push(typeof value === 'string' ? value.trim() : value);
      }
    }

    if (assignments.length === 0) {
      return existing;
    }

    assignments.push('actualizado_en = CURRENT_TIMESTAMP');
    values.push(id);

    this.db.prepare(`UPDATE configuracion_sede SET ${assignments.join(', ')} WHERE id_sede = ?`).run(...values);

    const updated = this.findById(id);
    if (!updated) {
      throw new Error(`Error al recuperar la sede actualizada con ID ${id}`);
    }
    return updated;
  }

  public softDelete(id: number): boolean {
    const result = this.db
      .prepare('UPDATE configuracion_sede SET activo = 0, actualizado_en = CURRENT_TIMESTAMP WHERE id_sede = ?')
      .run(id);
    return Number(result.changes) > 0;
  }
}
