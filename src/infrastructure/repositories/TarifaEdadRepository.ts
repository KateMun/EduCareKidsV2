import { DatabaseSync } from 'node:sqlite';
import { roundCurrency } from '../../core/domain/entities/Servicio.ts';
import type {
  CreateTarifaEdadDTO,
  TarifaEdad,
  TarifaEdadFilterOptions,
  UpdateTarifaEdadDTO,
} from '../../core/domain/entities/TarifaEdad.ts';
import type { ITarifaEdadRepository } from '../../core/domain/repositories/ITarifaEdadRepository.ts';
import { DatabaseConnection } from '../database/connection.ts';

const UPDATABLE_COLUMNS: ReadonlyArray<keyof UpdateTarifaEdadDTO> = [
  'rango_edad_min_meses',
  'rango_edad_max_meses',
  'etiqueta_rango',
  'porcentaje_recargo',
  'activo',
];

/**
 * Implementación SQLite del repositorio CRUD 05 para la tabla `tarifas_edad`.
 */
export class TarifaEdadRepository implements ITarifaEdadRepository {
  private readonly db: DatabaseSync;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
  }

  public create(data: CreateTarifaEdadDTO): TarifaEdad {
    const stmt = this.db.prepare(`
      INSERT INTO tarifas_edad (
        id_servicio, rango_edad_min_meses, rango_edad_max_meses, etiqueta_rango, porcentaje_recargo, activo
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      data.id_servicio,
      data.rango_edad_min_meses,
      data.rango_edad_max_meses,
      data.etiqueta_rango.trim(),
      roundCurrency(data.porcentaje_recargo),
      data.activo ?? 1
    );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Error al recuperar la tarifa por edad recién registrada');
    }
    return created;
  }

  public findById(id: number): TarifaEdad | null {
    const row = this.db.prepare('SELECT * FROM tarifas_edad WHERE id_tarifa = ?').get(id);
    return row ? (row as unknown as TarifaEdad) : null;
  }

  public findByServicioId(idServicio: number, activo: number | 'all' = 1): TarifaEdad[] {
    if (activo === 'all') {
      return this.db
        .prepare(
          'SELECT * FROM tarifas_edad WHERE id_servicio = ? ORDER BY rango_edad_min_meses ASC, id_tarifa ASC'
        )
        .all(idServicio) as unknown as TarifaEdad[];
    }

    return this.db
      .prepare(
        'SELECT * FROM tarifas_edad WHERE id_servicio = ? AND activo = ? ORDER BY rango_edad_min_meses ASC, id_tarifa ASC'
      )
      .all(idServicio, activo) as unknown as TarifaEdad[];
  }

  public findMatchingTariff(idServicio: number, edadMeses: number): TarifaEdad | null {
    const row = this.db
      .prepare(
        `
        SELECT * FROM tarifas_edad
        WHERE id_servicio = ?
          AND activo = 1
          AND rango_edad_min_meses <= ?
          AND rango_edad_max_meses >= ?
        ORDER BY rango_edad_min_meses ASC, id_tarifa ASC
        LIMIT 1
      `
      )
      .get(idServicio, edadMeses, edadMeses);

    return row ? (row as unknown as TarifaEdad) : null;
  }

  public findAll(options: TarifaEdadFilterOptions = {}): TarifaEdad[] {
    const conditions: string[] = [];
    const params: Array<number> = [];

    if (options.id_servicio !== undefined) {
      conditions.push('id_servicio = ?');
      params.push(options.id_servicio);
    }

    if (options.activo !== 'all') {
      conditions.push('activo = ?');
      params.push(options.activo ?? 1);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `SELECT * FROM tarifas_edad ${whereClause} ORDER BY id_servicio ASC, rango_edad_min_meses ASC`;
    return this.db.prepare(sql).all(...params) as unknown as TarifaEdad[];
  }

  public update(id: number, data: UpdateTarifaEdadDTO): TarifaEdad {
    const existing = this.findById(id);
    if (!existing) {
      throw new Error(`No existe ninguna regla tarifaria con ID ${id}`);
    }

    const assignments: string[] = [];
    const values: Array<string | number> = [];

    for (const key of UPDATABLE_COLUMNS) {
      const value = data[key];
      if (value !== undefined) {
        assignments.push(`${key} = ?`);
        if (key === 'porcentaje_recargo' && typeof value === 'number') {
          values.push(roundCurrency(value));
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
      .prepare(`UPDATE tarifas_edad SET ${assignments.join(', ')} WHERE id_tarifa = ?`)
      .run(...values);

    const updated = this.findById(id);
    if (!updated) {
      throw new Error(`Error al recuperar la regla tarifaria actualizada con ID ${id}`);
    }
    return updated;
  }

  public softDelete(id: number): boolean {
    const result = this.db
      .prepare('UPDATE tarifas_edad SET activo = 0 WHERE id_tarifa = ?')
      .run(id);
    return Number(result.changes) > 0;
  }
}
