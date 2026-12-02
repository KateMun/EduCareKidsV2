import { DatabaseSync } from 'node:sqlite';
import type {
  CreateMateriaDTO,
  EtapaEducativa,
  Materia,
  MateriaFilterOptions,
  UpdateMateriaDTO,
} from '../../core/domain/entities/Materia.ts';
import type { IMateriaRepository } from '../../core/domain/repositories/IMateriaRepository.ts';
import { DatabaseConnection } from '../database/connection.ts';

const UPDATABLE_COLUMNS: ReadonlyArray<keyof UpdateMateriaDTO> = [
  'codigo_materia',
  'nombre_materia',
  'etapa_educativa',
  'descripcion',
  'activo',
];

/**
 * Implementación SQLite del repositorio CRUD 06 para la tabla `materias_apoyo`.
 */
export class MateriaRepository implements IMateriaRepository {
  private readonly db: DatabaseSync;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
  }

  public create(data: CreateMateriaDTO): Materia {
    const stmt = this.db.prepare(`
      INSERT INTO materias_apoyo (
        codigo_materia, nombre_materia, etapa_educativa, descripcion, activo
      ) VALUES (?, ?, ?, ?, ?)
    `);

    const descripcion =
      typeof data.descripcion === 'string' && data.descripcion.trim().length > 0
        ? data.descripcion.trim()
        : null;

    const result = stmt.run(
      data.codigo_materia.trim().toUpperCase(),
      data.nombre_materia.trim(),
      data.etapa_educativa.trim().toUpperCase() as EtapaEducativa,
      descripcion,
      data.activo ?? 1
    );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Error al recuperar la materia recién registrada');
    }
    return created;
  }

  public findById(id: number): Materia | null {
    const row = this.db.prepare('SELECT * FROM materias_apoyo WHERE id_materia = ?').get(id);
    return row ? (row as unknown as Materia) : null;
  }

  public findByCodigo(codigoMateria: string): Materia | null {
    const row = this.db
      .prepare('SELECT * FROM materias_apoyo WHERE UPPER(codigo_materia) = ?')
      .get(codigoMateria.trim().toUpperCase());
    return row ? (row as unknown as Materia) : null;
  }

  public findAll(options: MateriaFilterOptions = {}): Materia[] {
    const { whereClause, params } = this.buildWhereClause(options);
    const limit = options.limit ?? 100;
    const offset = options.offset ?? 0;

    const sql = `SELECT * FROM materias_apoyo ${whereClause} ORDER BY etapa_educativa ASC, nombre_materia ASC LIMIT ? OFFSET ?`;
    return this.db.prepare(sql).all(...params, limit, offset) as unknown as Materia[];
  }

  public count(options: Omit<MateriaFilterOptions, 'limit' | 'offset'> = {}): number {
    const { whereClause, params } = this.buildWhereClause(options);
    const row = this.db
      .prepare(`SELECT COUNT(*) AS total FROM materias_apoyo ${whereClause}`)
      .get(...params) as { total: number };
    return row.total;
  }

  public update(id: number, data: UpdateMateriaDTO): Materia {
    const existing = this.findById(id);
    if (!existing) {
      throw new Error(`No existe ninguna materia con ID ${id}`);
    }

    const assignments: string[] = [];
    const values: Array<string | number | null> = [];

    for (const key of UPDATABLE_COLUMNS) {
      const value = data[key];
      if (value !== undefined) {
        assignments.push(`${key} = ?`);
        if (key === 'codigo_materia' && typeof value === 'string') {
          values.push(value.trim().toUpperCase());
        } else if (key === 'etapa_educativa' && typeof value === 'string') {
          values.push(value.trim().toUpperCase());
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

    values.push(id);
    this.db
      .prepare(`UPDATE materias_apoyo SET ${assignments.join(', ')} WHERE id_materia = ?`)
      .run(...values);

    const updated = this.findById(id);
    if (!updated) {
      throw new Error(`Error al recuperar la materia actualizada con ID ${id}`);
    }
    return updated;
  }

  public softDelete(id: number): boolean {
    const result = this.db
      .prepare('UPDATE materias_apoyo SET activo = 0 WHERE id_materia = ?')
      .run(id);
    return Number(result.changes) > 0;
  }

  private buildWhereClause(options: MateriaFilterOptions): {
    whereClause: string;
    params: Array<string | number>;
  } {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (options.activo !== 'all') {
      conditions.push('activo = ?');
      params.push(options.activo ?? 1);
    }

    if (options.etapa_educativa && options.etapa_educativa !== 'ALL') {
      conditions.push('etapa_educativa = ?');
      params.push(options.etapa_educativa.trim().toUpperCase());
    }

    if (options.query && options.query.trim().length > 0) {
      const term = `%${options.query.trim()}%`;
      conditions.push('(codigo_materia LIKE ? OR nombre_materia LIKE ? OR descripcion LIKE ?)');
      params.push(term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return { whereClause, params };
  }
}
