import { DatabaseSync } from 'node:sqlite';
import type {
  CreateFamiliaDTO,
  Familia,
  FamiliaFilterOptions,
  MenorResumen,
  UpdateFamiliaDTO,
} from '../../core/domain/entities/Familia.ts';
import type { IFamiliaRepository } from '../../core/domain/repositories/IFamiliaRepository.ts';
import { DatabaseConnection } from '../database/connection.ts';

const UPDATABLE_COLUMNS: ReadonlyArray<keyof UpdateFamiliaDTO> = [
  'nombre_titular',
  'apellidos_titular',
  'dni_nie',
  'email',
  'telefono',
  'direccion_postal',
  'codigo_postal',
  'ciudad',
  'distancia_sede_km',
  'activo',
];

/**
 * Implementación SQLite del repositorio CRUD 01 para la tabla familias con sentencias preparadas.
 */
export class FamiliaRepository implements IFamiliaRepository {
  private readonly db: DatabaseSync;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
  }

  public create(data: CreateFamiliaDTO): Familia {
    const stmt = this.db.prepare(`
      INSERT INTO familias (
        nombre_titular, apellidos_titular, dni_nie, email, telefono,
        direccion_postal, codigo_postal, ciudad, distancia_sede_km, activo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      data.nombre_titular.trim(),
      data.apellidos_titular.trim(),
      data.dni_nie.trim().toUpperCase(),
      data.email.trim().toLowerCase(),
      data.telefono.trim(),
      data.direccion_postal.trim(),
      data.codigo_postal.trim(),
      (data.ciudad ?? 'Valencia').trim(),
      data.distancia_sede_km,
      data.activo ?? 1
    );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Error al recuperar la familia recién registrada');
    }
    return created;
  }

  public findById(id: number): Familia | null {
    const row = this.db.prepare('SELECT * FROM familias WHERE id_familia = ?').get(id);
    return row ? (row as unknown as Familia) : null;
  }

  public findByDni(dniNie: string): Familia | null {
    const row = this.db
      .prepare('SELECT * FROM familias WHERE UPPER(dni_nie) = ?')
      .get(dniNie.trim().toUpperCase());
    return row ? (row as unknown as Familia) : null;
  }

  public findByEmail(email: string): Familia | null {
    const row = this.db
      .prepare('SELECT * FROM familias WHERE LOWER(email) = ?')
      .get(email.trim().toLowerCase());
    return row ? (row as unknown as Familia) : null;
  }

  public findAll(options: FamiliaFilterOptions = {}): Familia[] {
    const { whereClause, params } = this.buildWhereClause(options);
    const limit = options.limit ?? 50;
    const offset = options.offset ?? 0;

    const sql = `SELECT * FROM familias ${whereClause} ORDER BY id_familia DESC LIMIT ? OFFSET ?`;
    return this.db.prepare(sql).all(...params, limit, offset) as unknown as Familia[];
  }

  public count(options: Omit<FamiliaFilterOptions, 'limit' | 'offset'> = {}): number {
    const { whereClause, params } = this.buildWhereClause(options);
    const row = this.db
      .prepare(`SELECT COUNT(*) AS total FROM familias ${whereClause}`)
      .get(...params) as { total: number };
    return row.total;
  }

  public findMenoresByFamiliaId(idFamilia: number): MenorResumen[] {
    return this.db
      .prepare(
        'SELECT id_menor, id_familia, nombre, apellidos, fecha_nacimiento, observaciones, activo FROM menores WHERE id_familia = ? AND activo = 1 ORDER BY id_menor ASC'
      )
      .all(idFamilia) as unknown as MenorResumen[];
  }

  public update(id: number, data: UpdateFamiliaDTO): Familia {
    const existing = this.findById(id);
    if (!existing) {
      throw new Error(`No existe ninguna familia con ID ${id}`);
    }

    const assignments: string[] = [];
    const values: Array<string | number> = [];

    for (const key of UPDATABLE_COLUMNS) {
      const value = data[key];
      if (value !== undefined) {
        assignments.push(`${key} = ?`);
        if (key === 'dni_nie' && typeof value === 'string') {
          values.push(value.trim().toUpperCase());
        } else if (key === 'email' && typeof value === 'string') {
          values.push(value.trim().toLowerCase());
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

    this.db.prepare(`UPDATE familias SET ${assignments.join(', ')} WHERE id_familia = ?`).run(...values);

    const updated = this.findById(id);
    if (!updated) {
      throw new Error(`Error al recuperar la familia actualizada con ID ${id}`);
    }
    return updated;
  }

  public softDelete(id: number): boolean {
    const result = this.db
      .prepare('UPDATE familias SET activo = 0, actualizado_en = CURRENT_TIMESTAMP WHERE id_familia = ?')
      .run(id);
    return Number(result.changes) > 0;
  }

  private buildWhereClause(options: FamiliaFilterOptions): {
    whereClause: string;
    params: Array<string | number>;
  } {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (options.activo !== 'all') {
      conditions.push('activo = ?');
      params.push(options.activo ?? 1);
    }

    if (options.query && options.query.trim().length > 0) {
      const term = `%${options.query.trim()}%`;
      conditions.push('(apellidos_titular LIKE ? OR nombre_titular LIKE ? OR dni_nie LIKE ? OR email LIKE ?)');
      params.push(term, term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return { whereClause, params };
  }
}
