import { DatabaseSync } from 'node:sqlite';
import type {
  CreateMenorDTO,
  Menor,
  MenorFilterOptions,
  UpdateMenorDTO,
} from '../../core/domain/entities/Menor.ts';
import type { IMenorRepository } from '../../core/domain/repositories/IMenorRepository.ts';
import { DatabaseConnection } from '../database/connection.ts';

const UPDATABLE_COLUMNS: ReadonlyArray<keyof UpdateMenorDTO> = [
  'id_familia',
  'nombre',
  'apellidos',
  'fecha_nacimiento',
  'observaciones',
  'activo',
];

/**
 * Implementación SQLite del repositorio CRUD 02 para la tabla `menores` con sentencias preparadas.
 */
export class MenorRepository implements IMenorRepository {
  private readonly db: DatabaseSync;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
  }

  public create(data: CreateMenorDTO): Menor {
    const stmt = this.db.prepare(`
      INSERT INTO menores (
        id_familia, nombre, apellidos, fecha_nacimiento, observaciones, activo
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    const observaciones =
      typeof data.observaciones === 'string' && data.observaciones.trim().length > 0
        ? data.observaciones.trim()
        : null;

    const result = stmt.run(
      data.id_familia,
      data.nombre.trim(),
      data.apellidos.trim(),
      data.fecha_nacimiento.trim(),
      observaciones,
      data.activo ?? 1
    );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Error al recuperar el menor recién registrado');
    }
    return created;
  }

  public findById(id: number): Menor | null {
    const row = this.db.prepare('SELECT * FROM menores WHERE id_menor = ?').get(id);
    return row ? (row as unknown as Menor) : null;
  }

  public findByFamiliaId(idFamilia: number, activo: number | 'all' = 1): Menor[] {
    if (activo === 'all') {
      return this.db
        .prepare('SELECT * FROM menores WHERE id_familia = ? ORDER BY id_menor ASC')
        .all(idFamilia) as unknown as Menor[];
    }

    return this.db
      .prepare('SELECT * FROM menores WHERE id_familia = ? AND activo = ? ORDER BY id_menor ASC')
      .all(idFamilia, activo) as unknown as Menor[];
  }

  public findAll(options: MenorFilterOptions = {}): Menor[] {
    const { whereClause, params } = this.buildWhereClause(options);
    const limit = options.limit ?? 50;
    const offset = options.offset ?? 0;

    const sql = `SELECT * FROM menores ${whereClause} ORDER BY id_menor DESC LIMIT ? OFFSET ?`;
    return this.db.prepare(sql).all(...params, limit, offset) as unknown as Menor[];
  }

  public count(options: Omit<MenorFilterOptions, 'limit' | 'offset'> = {}): number {
    const { whereClause, params } = this.buildWhereClause(options);
    const row = this.db
      .prepare(`SELECT COUNT(*) AS total FROM menores ${whereClause}`)
      .get(...params) as { total: number };
    return row.total;
  }

  public update(id: number, data: UpdateMenorDTO): Menor {
    const existing = this.findById(id);
    if (!existing) {
      throw new Error(`No existe ningún menor con ID ${id}`);
    }

    const assignments: string[] = [];
    const values: Array<string | number | null> = [];

    for (const key of UPDATABLE_COLUMNS) {
      const value = data[key];
      if (value !== undefined) {
        assignments.push(`${key} = ?`);
        if (key === 'observaciones') {
          const normalized =
            typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
          values.push(normalized);
        } else if (typeof value === 'string') {
          values.push(value.trim());
        } else {
          values.push(value);
        }
      }
    }

    if (assignments.length === 0) {
      return existing;
    }

    assignments.push('actualizado_en = CURRENT_TIMESTAMP');
    values.push(id);

    this.db.prepare(`UPDATE menores SET ${assignments.join(', ')} WHERE id_menor = ?`).run(...values);

    const updated = this.findById(id);
    if (!updated) {
      throw new Error(`Error al recuperar el menor actualizado con ID ${id}`);
    }
    return updated;
  }

  public softDelete(id: number): boolean {
    const result = this.db
      .prepare('UPDATE menores SET activo = 0, actualizado_en = CURRENT_TIMESTAMP WHERE id_menor = ?')
      .run(id);
    return Number(result.changes) > 0;
  }

  private buildWhereClause(options: MenorFilterOptions): {
    whereClause: string;
    params: Array<string | number>;
  } {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (options.id_familia !== undefined) {
      conditions.push('id_familia = ?');
      params.push(options.id_familia);
    }

    if (options.activo !== 'all') {
      conditions.push('activo = ?');
      params.push(options.activo ?? 1);
    }

    if (options.query && options.query.trim().length > 0) {
      const term = `%${options.query.trim()}%`;
      conditions.push('(nombre LIKE ? OR apellidos LIKE ?)');
      params.push(term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return { whereClause, params };
  }
}
