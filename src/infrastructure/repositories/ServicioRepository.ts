import { DatabaseSync } from 'node:sqlite';
import {
  roundCurrency,
  type CreateServicioDTO,
  type Servicio,
  type ServicioFilterOptions,
  type UpdateServicioDTO,
} from '../../core/domain/entities/Servicio.ts';
import type { IServicioRepository } from '../../core/domain/repositories/IServicioRepository.ts';
import { DatabaseConnection } from '../database/connection.ts';

const UPDATABLE_COLUMNS: ReadonlyArray<keyof UpdateServicioDTO> = [
  'codigo_servicio',
  'nombre_servicio',
  'descripcion',
  'precio_base_hora',
  'requiere_desplazamiento',
  'activo',
];

/**
 * Implementación SQLite del repositorio CRUD 04 para la tabla `servicios`.
 */
export class ServicioRepository implements IServicioRepository {
  private readonly db: DatabaseSync;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
  }

  public create(data: CreateServicioDTO): Servicio {
    const stmt = this.db.prepare(`
      INSERT INTO servicios (
        codigo_servicio, nombre_servicio, descripcion, precio_base_hora, requiere_desplazamiento, activo
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    const descripcion =
      typeof data.descripcion === 'string' && data.descripcion.trim().length > 0
        ? data.descripcion.trim()
        : null;

    const result = stmt.run(
      data.codigo_servicio.trim().toUpperCase(),
      data.nombre_servicio.trim(),
      descripcion,
      roundCurrency(data.precio_base_hora),
      data.requiere_desplazamiento ?? 0,
      data.activo ?? 1
    );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Error al recuperar el servicio recién registrado');
    }
    return created;
  }

  public findById(id: number): Servicio | null {
    const row = this.db.prepare('SELECT * FROM servicios WHERE id_servicio = ?').get(id);
    return row ? (row as unknown as Servicio) : null;
  }

  public findByCodigo(codigoServicio: string): Servicio | null {
    const row = this.db
      .prepare('SELECT * FROM servicios WHERE UPPER(codigo_servicio) = ?')
      .get(codigoServicio.trim().toUpperCase());
    return row ? (row as unknown as Servicio) : null;
  }

  public findAll(options: ServicioFilterOptions = {}): Servicio[] {
    const { whereClause, params } = this.buildWhereClause(options);
    const limit = options.limit ?? 50;
    const offset = options.offset ?? 0;

    const sql = `SELECT * FROM servicios ${whereClause} ORDER BY id_servicio ASC LIMIT ? OFFSET ?`;
    return this.db.prepare(sql).all(...params, limit, offset) as unknown as Servicio[];
  }

  public count(options: Omit<ServicioFilterOptions, 'limit' | 'offset'> = {}): number {
    const { whereClause, params } = this.buildWhereClause(options);
    const row = this.db
      .prepare(`SELECT COUNT(*) AS total FROM servicios ${whereClause}`)
      .get(...params) as { total: number };
    return row.total;
  }

  public update(id: number, data: UpdateServicioDTO): Servicio {
    const existing = this.findById(id);
    if (!existing) {
      throw new Error(`No existe ningún servicio con ID ${id}`);
    }

    const assignments: string[] = [];
    const values: Array<string | number | null> = [];

    for (const key of UPDATABLE_COLUMNS) {
      const value = data[key];
      if (value !== undefined) {
        assignments.push(`${key} = ?`);
        if (key === 'codigo_servicio' && typeof value === 'string') {
          values.push(value.trim().toUpperCase());
        } else if (key === 'precio_base_hora' && typeof value === 'number') {
          values.push(roundCurrency(value));
        } else if (key === 'descripcion') {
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

    this.db
      .prepare(`UPDATE servicios SET ${assignments.join(', ')} WHERE id_servicio = ?`)
      .run(...values);

    const updated = this.findById(id);
    if (!updated) {
      throw new Error(`Error al recuperar el servicio actualizado con ID ${id}`);
    }
    return updated;
  }

  public softDelete(id: number): boolean {
    const result = this.db
      .prepare('UPDATE servicios SET activo = 0, actualizado_en = CURRENT_TIMESTAMP WHERE id_servicio = ?')
      .run(id);
    return Number(result.changes) > 0;
  }

  private buildWhereClause(options: ServicioFilterOptions): {
    whereClause: string;
    params: Array<string | number>;
  } {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (options.activo !== 'all') {
      conditions.push('activo = ?');
      params.push(options.activo ?? 1);
    }

    if (
      options.requiere_desplazamiento !== undefined &&
      options.requiere_desplazamiento !== 'all'
    ) {
      conditions.push('requiere_desplazamiento = ?');
      params.push(options.requiere_desplazamiento);
    }

    if (options.query && options.query.trim().length > 0) {
      const term = `%${options.query.trim()}%`;
      conditions.push('(codigo_servicio LIKE ? OR nombre_servicio LIKE ? OR descripcion LIKE ?)');
      params.push(term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return { whereClause, params };
  }
}
