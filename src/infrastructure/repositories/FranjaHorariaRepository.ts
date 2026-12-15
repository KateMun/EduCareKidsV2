import { DatabaseSync } from 'node:sqlite';
import type {
  CreateFranjaHorariaDTO,
  FranjaHoraria,
  FranjaHorariaFilterOptions,
  TurnoFranja,
  UpdateFranjaHorariaDTO,
} from '../../core/domain/entities/FranjaHoraria.ts';
import type { IFranjaHorariaRepository } from '../../core/domain/repositories/IFranjaHorariaRepository.ts';
import { DatabaseConnection } from '../database/connection.ts';

const UPDATABLE_COLUMNS: ReadonlyArray<keyof UpdateFranjaHorariaDTO> = [
  'dia_semana',
  'hora_inicio',
  'hora_fin',
  'turno',
  'es_laborable',
  'activo',
];

/**
 * Implementación SQLite del repositorio CRUD 08 para la tabla `franjas_horarias`.
 */
export class FranjaHorariaRepository implements IFranjaHorariaRepository {
  private readonly db: DatabaseSync;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
  }

  public create(data: CreateFranjaHorariaDTO): FranjaHoraria {
    const stmt = this.db.prepare(`
      INSERT INTO franjas_horarias (
        dia_semana, hora_inicio, hora_fin, turno, es_laborable, activo
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      data.dia_semana,
      data.hora_inicio.trim(),
      data.hora_fin.trim(),
      data.turno.trim().toUpperCase() as TurnoFranja,
      data.es_laborable ?? 1,
      data.activo ?? 1
    );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Error al recuperar la franja horaria recién registrada');
    }
    return created;
  }

  public findById(id: number): FranjaHoraria | null {
    const row = this.db
      .prepare('SELECT * FROM franjas_horarias WHERE id_franja = ?')
      .get(id);
    return row ? (row as unknown as FranjaHoraria) : null;
  }

  public findByDiaSemana(diaSemana: number, activo: number | 'all' = 1): FranjaHoraria[] {
    if (activo === 'all') {
      return this.db
        .prepare('SELECT * FROM franjas_horarias WHERE dia_semana = ? ORDER BY hora_inicio ASC')
        .all(diaSemana) as unknown as FranjaHoraria[];
    }

    return this.db
      .prepare(
        'SELECT * FROM franjas_horarias WHERE dia_semana = ? AND activo = ? ORDER BY hora_inicio ASC'
      )
      .all(diaSemana, activo) as unknown as FranjaHoraria[];
  }

  public findAll(options: FranjaHorariaFilterOptions = {}): FranjaHoraria[] {
    const conditions: string[] = [];
    const params: Array<number> = [];

    if (options.dia_semana !== undefined) {
      conditions.push('dia_semana = ?');
      params.push(options.dia_semana);
    }
    if (options.es_laborable !== undefined && options.es_laborable !== 'all') {
      conditions.push('es_laborable = ?');
      params.push(options.es_laborable);
    }
    if (options.activo !== 'all') {
      conditions.push('activo = ?');
      params.push(options.activo ?? 1);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return this.db
      .prepare(
        `SELECT * FROM franjas_horarias ${whereClause} ORDER BY dia_semana ASC, hora_inicio ASC`
      )
      .all(...params) as unknown as FranjaHoraria[];
  }

  public update(id: number, data: UpdateFranjaHorariaDTO): FranjaHoraria {
    const existing = this.findById(id);
    if (!existing) {
      throw new Error(`No existe ninguna franja horaria con ID ${id}`);
    }

    const assignments: string[] = [];
    const values: Array<string | number> = [];

    for (const key of UPDATABLE_COLUMNS) {
      const value = data[key];
      if (value !== undefined) {
        assignments.push(`${key} = ?`);
        if (key === 'turno' && typeof value === 'string') {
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
      .prepare(`UPDATE franjas_horarias SET ${assignments.join(', ')} WHERE id_franja = ?`)
      .run(...values);

    const updated = this.findById(id);
    if (!updated) {
      throw new Error(`Error al recuperar la franja horaria actualizada con ID ${id}`);
    }
    return updated;
  }

  public softDelete(id: number): boolean {
    const result = this.db
      .prepare('UPDATE franjas_horarias SET activo = 0 WHERE id_franja = ?')
      .run(id);
    return Number(result.changes) > 0;
  }
}
