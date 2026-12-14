import { DatabaseSync } from 'node:sqlite';
import {
  ESTADOS_CITA_OCUPANTES,
  type Cita,
  type CitaFilterOptions,
  type CreateCitaDTO,
  type UpdateCitaDTO,
} from '../../core/domain/entities/Cita.ts';
import { roundCurrency } from '../../core/domain/entities/Servicio.ts';
import type { ICitaRepository } from '../../core/domain/repositories/ICitaRepository.ts';
import { DatabaseConnection } from '../database/connection.ts';

const UPDATABLE_COLUMNS: ReadonlyArray<keyof UpdateCitaDTO> = [
  'id_familia',
  'id_menor',
  'id_servicio',
  'id_franja',
  'id_materia',
  'id_zona',
  'fecha_cita',
  'hora_inicio',
  'hora_fin',
  'estado_cita',
  'es_domicilio',
  'direccion_servicio',
  'enlace_reunion',
  'precio_calculado',
  'observaciones',
];

/**
 * Implementación SQLite del repositorio CRUD 07 para la tabla `citas` con detección de colisiones.
 */
export class CitaRepository implements ICitaRepository {
  private readonly db: DatabaseSync;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
  }

  public create(data: CreateCitaDTO): Cita {
    const stmt = this.db.prepare(`
      INSERT INTO citas (
        id_familia, id_menor, id_servicio, id_franja, id_materia, id_zona,
        fecha_cita, hora_inicio, hora_fin, estado_cita, es_domicilio,
        direccion_servicio, enlace_reunion, precio_calculado, observaciones
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const normalizeOptText = (val?: string | null) =>
      typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;

    const result = stmt.run(
      data.id_familia,
      data.id_menor,
      data.id_servicio,
      data.id_franja ?? null,
      data.id_materia ?? null,
      data.id_zona ?? null,
      data.fecha_cita.trim(),
      data.hora_inicio.trim(),
      data.hora_fin.trim(),
      data.estado_cita ?? 'CONFIRMADA',
      data.es_domicilio ?? 0,
      normalizeOptText(data.direccion_servicio),
      normalizeOptText(data.enlace_reunion),
      roundCurrency(data.precio_calculado ?? 0),
      normalizeOptText(data.observaciones)
    );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Error al recuperar la cita recién registrada');
    }
    return created;
  }

  public findById(id: number): Cita | null {
    const row = this.db.prepare('SELECT * FROM citas WHERE id_cita = ?').get(id);
    return row ? (row as unknown as Cita) : null;
  }

  public findAll(options: CitaFilterOptions = {}): Cita[] {
    const { whereClause, params } = this.buildWhereClause(options);
    const limit = options.limit ?? 100;
    const offset = options.offset ?? 0;

    const sql = `SELECT * FROM citas ${whereClause} ORDER BY fecha_cita ASC, hora_inicio ASC LIMIT ? OFFSET ?`;
    return this.db.prepare(sql).all(...params, limit, offset) as unknown as Cita[];
  }

  public count(options: Omit<CitaFilterOptions, 'limit' | 'offset'> = {}): number {
    const { whereClause, params } = this.buildWhereClause(options);
    const row = this.db
      .prepare(`SELECT COUNT(*) AS total FROM citas ${whereClause}`)
      .get(...params) as { total: number };
    return row.total;
  }

  public countOverlappingSlots(
    fechaCita: string,
    horaInicio: string,
    horaFin: string,
    excludeIdCita?: number
  ): number {
    const placeholders = ESTADOS_CITA_OCUPANTES.map(() => '?').join(', ');
    const params: Array<string | number> = [
      ...ESTADOS_CITA_OCUPANTES,
      fechaCita.trim(),
      horaFin.trim(),
      horaInicio.trim(),
    ];

    let excludeClause = '';
    if (excludeIdCita !== undefined) {
      excludeClause = ' AND id_cita != ?';
      params.push(excludeIdCita);
    }

    const row = this.db
      .prepare(
        `
        SELECT COUNT(*) AS total
        FROM citas
        WHERE estado_cita IN (${placeholders})
          AND fecha_cita = ?
          AND (hora_inicio < ? AND hora_fin > ?)
          ${excludeClause}
      `
      )
      .get(...params) as { total: number };

    return row.total;
  }

  public update(id: number, data: UpdateCitaDTO): Cita {
    const existing = this.findById(id);
    if (!existing) {
      throw new Error(`No existe ninguna cita con ID ${id}`);
    }

    const assignments: string[] = [];
    const values: Array<string | number | null> = [];

    for (const key of UPDATABLE_COLUMNS) {
      const value = data[key];
      if (value !== undefined) {
        assignments.push(`${key} = ?`);
        if (key === 'precio_calculado' && typeof value === 'number') {
          values.push(roundCurrency(value));
        } else if (
          key === 'direccion_servicio' ||
          key === 'enlace_reunion' ||
          key === 'observaciones'
        ) {
          values.push(
            typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
          );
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

    this.db.prepare(`UPDATE citas SET ${assignments.join(', ')} WHERE id_cita = ?`).run(...values);

    const updated = this.findById(id);
    if (!updated) {
      throw new Error(`Error al recuperar la cita actualizada con ID ${id}`);
    }
    return updated;
  }

  public softCancel(id: number): boolean {
    const result = this.db
      .prepare(
        "UPDATE citas SET estado_cita = 'CANCELADA', actualizado_en = CURRENT_TIMESTAMP WHERE id_cita = ?"
      )
      .run(id);
    return Number(result.changes) > 0;
  }

  private buildWhereClause(options: CitaFilterOptions): {
    whereClause: string;
    params: Array<string | number>;
  } {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (options.id_familia !== undefined) {
      conditions.push('id_familia = ?');
      params.push(options.id_familia);
    }
    if (options.id_menor !== undefined) {
      conditions.push('id_menor = ?');
      params.push(options.id_menor);
    }
    if (options.id_servicio !== undefined) {
      conditions.push('id_servicio = ?');
      params.push(options.id_servicio);
    }
    if (options.fecha_cita) {
      conditions.push('fecha_cita = ?');
      params.push(options.fecha_cita.trim());
    }
    if (options.fecha_desde) {
      conditions.push('fecha_cita >= ?');
      params.push(options.fecha_desde.trim());
    }
    if (options.fecha_hasta) {
      conditions.push('fecha_cita <= ?');
      params.push(options.fecha_hasta.trim());
    }
    if (options.estado_cita && options.estado_cita !== 'ALL') {
      conditions.push('estado_cita = ?');
      params.push(options.estado_cita);
    } else if (!options.incluir_canceladas) {
      conditions.push("estado_cita != 'CANCELADA'");
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return { whereClause, params };
  }
}
