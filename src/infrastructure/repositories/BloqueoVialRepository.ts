import { DatabaseSync } from 'node:sqlite';
import type {
  BloqueoVial,
  BloqueoVialFilterOptions,
  CreateBloqueoVialDTO,
  TipoBloqueoVial,
  UpdateBloqueoVialDTO,
} from '../../core/domain/entities/BloqueoVial.ts';
import type { IBloqueoVialRepository } from '../../core/domain/repositories/IBloqueoVialRepository.ts';
import { DatabaseConnection } from '../database/connection.ts';

const UPDATABLE_COLUMNS: ReadonlyArray<keyof UpdateBloqueoVialDTO> = [
  'tipo_bloqueo',
  'fecha_bloqueo',
  'hora_inicio',
  'hora_fin',
  'motivo',
];

/**
 * Implementación SQLite del repositorio CRUD 10 para la tabla `bloqueos_viales`.
 */
export class BloqueoVialRepository implements IBloqueoVialRepository {
  private readonly db: DatabaseSync;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
  }

  public create(data: CreateBloqueoVialDTO): BloqueoVial {
    const stmt = this.db.prepare(`
      INSERT INTO bloqueos_viales (
        id_cita, tipo_bloqueo, fecha_bloqueo, hora_inicio, hora_fin, motivo
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    const motivo =
      typeof data.motivo === 'string' && data.motivo.trim().length > 0
        ? data.motivo.trim()
        : 'Margen de desplazamiento vial de 20 min (P01)';

    const result = stmt.run(
      data.id_cita,
      data.tipo_bloqueo.trim().toUpperCase() as TipoBloqueoVial,
      data.fecha_bloqueo.trim(),
      data.hora_inicio.trim(),
      data.hora_fin.trim(),
      motivo
    );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Error al recuperar el bloqueo vial recién registrado');
    }
    return created;
  }

  public findById(id: number): BloqueoVial | null {
    const row = this.db
      .prepare('SELECT * FROM bloqueos_viales WHERE id_bloqueo = ?')
      .get(id);
    return row ? (row as unknown as BloqueoVial) : null;
  }

  public findByCitaId(idCita: number): BloqueoVial[] {
    return this.db
      .prepare('SELECT * FROM bloqueos_viales WHERE id_cita = ? ORDER BY hora_inicio ASC, id_bloqueo ASC')
      .all(idCita) as unknown as BloqueoVial[];
  }

  public findAll(options: BloqueoVialFilterOptions = {}): BloqueoVial[] {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (options.id_cita !== undefined) {
      conditions.push('id_cita = ?');
      params.push(options.id_cita);
    }
    if (options.fecha_bloqueo) {
      conditions.push('fecha_bloqueo = ?');
      params.push(options.fecha_bloqueo.trim());
    }
    if (options.fecha_desde) {
      conditions.push('fecha_bloqueo >= ?');
      params.push(options.fecha_desde.trim());
    }
    if (options.fecha_hasta) {
      conditions.push('fecha_bloqueo <= ?');
      params.push(options.fecha_hasta.trim());
    }
    if (options.tipo_bloqueo && options.tipo_bloqueo !== 'ALL') {
      conditions.push('tipo_bloqueo = ?');
      params.push(options.tipo_bloqueo);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return this.db
      .prepare(`SELECT * FROM bloqueos_viales ${whereClause} ORDER BY fecha_bloqueo ASC, hora_inicio ASC`)
      .all(...params) as unknown as BloqueoVial[];
  }

  public countOverlappingBlocks(
    fechaBloqueo: string,
    horaInicio: string,
    horaFin: string,
    excludeIdCita?: number
  ): number {
    const params: Array<string | number> = [
      fechaBloqueo.trim(),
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
        FROM bloqueos_viales
        WHERE fecha_bloqueo = ?
          AND (hora_inicio < ? AND hora_fin > ?)
          ${excludeClause}
      `
      )
      .get(...params) as { total: number };

    return row.total;
  }

  public update(id: number, data: UpdateBloqueoVialDTO): BloqueoVial {
    const existing = this.findById(id);
    if (!existing) {
      throw new Error(`No existe ningún bloqueo vial con ID ${id}`);
    }

    const assignments: string[] = [];
    const values: Array<string | number> = [];

    for (const key of UPDATABLE_COLUMNS) {
      const value = data[key];
      if (value !== undefined) {
        assignments.push(`${key} = ?`);
        if (key === 'tipo_bloqueo' && typeof value === 'string') {
          values.push(value.trim().toUpperCase());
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
      .prepare(`UPDATE bloqueos_viales SET ${assignments.join(', ')} WHERE id_bloqueo = ?`)
      .run(...values);

    const updated = this.findById(id);
    if (!updated) {
      throw new Error(`Error al recuperar el bloqueo vial actualizado con ID ${id}`);
    }
    return updated;
  }

  public deleteById(id: number): boolean {
    const result = this.db.prepare('DELETE FROM bloqueos_viales WHERE id_bloqueo = ?').run(id);
    return Number(result.changes) > 0;
  }

  public deleteByCitaId(idCita: number): number {
    const result = this.db.prepare('DELETE FROM bloqueos_viales WHERE id_cita = ?').run(idCita);
    return Number(result.changes);
  }
}
