import { DatabaseSync } from 'node:sqlite';
import type {
  AlergenoFilterOptions,
  AlergenoMenor,
  CreateAlergenoDTO,
  GravedadAlergeno,
  UpdateAlergenoDTO,
} from '../../core/domain/entities/Alergeno.ts';
import type { IAlergenoRepository } from '../../core/domain/repositories/IAlergenoRepository.ts';
import { DatabaseConnection } from '../database/connection.ts';

const UPDATABLE_COLUMNS: ReadonlyArray<keyof UpdateAlergenoDTO> = [
  'tipo_alergeno',
  'gravedad',
  'pauta_medica',
  'medicacion_urgencia',
  'activo',
];

/**
 * Implementación SQLite del repositorio CRUD 03 para `alergenos_menores`.
 */
export class AlergenoRepository implements IAlergenoRepository {
  private readonly db: DatabaseSync;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
  }

  public create(data: CreateAlergenoDTO): AlergenoMenor {
    const stmt = this.db.prepare(`
      INSERT INTO alergenos_menores (
        id_menor, tipo_alergeno, gravedad, pauta_medica, medicacion_urgencia, activo
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    const medicacionUrgencia =
      typeof data.medicacion_urgencia === 'string' && data.medicacion_urgencia.trim().length > 0
        ? data.medicacion_urgencia.trim()
        : null;

    const result = stmt.run(
      data.id_menor,
      data.tipo_alergeno.trim(),
      data.gravedad.trim().toUpperCase() as GravedadAlergeno,
      data.pauta_medica.trim(),
      medicacionUrgencia,
      data.activo ?? 1
    );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Error al recuperar el alérgeno recién registrado');
    }
    return created;
  }

  public findById(id: number): AlergenoMenor | null {
    const row = this.db.prepare('SELECT * FROM alergenos_menores WHERE id_alergeno = ?').get(id);
    return row ? (row as unknown as AlergenoMenor) : null;
  }

  public findByMenorId(idMenor: number, activo: number | 'all' = 1): AlergenoMenor[] {
    if (activo === 'all') {
      return this.db
        .prepare('SELECT * FROM alergenos_menores WHERE id_menor = ? ORDER BY id_alergeno ASC')
        .all(idMenor) as unknown as AlergenoMenor[];
    }

    return this.db
      .prepare(
        'SELECT * FROM alergenos_menores WHERE id_menor = ? AND activo = ? ORDER BY id_alergeno ASC'
      )
      .all(idMenor, activo) as unknown as AlergenoMenor[];
  }

  public findAll(options: AlergenoFilterOptions = {}): AlergenoMenor[] {
    const conditions: string[] = [];
    const params: Array<string | number> = [];

    if (options.id_menor !== undefined) {
      conditions.push('id_menor = ?');
      params.push(options.id_menor);
    }
    if (options.gravedad !== undefined) {
      conditions.push('gravedad = ?');
      params.push(options.gravedad);
    }
    if (options.activo !== 'all') {
      conditions.push('activo = ?');
      params.push(options.activo ?? 1);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `SELECT * FROM alergenos_menores ${whereClause} ORDER BY id_alergeno ASC`;
    return this.db.prepare(sql).all(...params) as unknown as AlergenoMenor[];
  }

  public update(id: number, data: UpdateAlergenoDTO): AlergenoMenor {
    const existing = this.findById(id);
    if (!existing) {
      throw new Error(`No existe ningún alérgeno con ID ${id}`);
    }

    const assignments: string[] = [];
    const values: Array<string | number | null> = [];

    for (const key of UPDATABLE_COLUMNS) {
      const value = data[key];
      if (value !== undefined) {
        assignments.push(`${key} = ?`);
        if (key === 'gravedad' && typeof value === 'string') {
          values.push(value.trim().toUpperCase());
        } else if (key === 'medicacion_urgencia') {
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
      .prepare(`UPDATE alergenos_menores SET ${assignments.join(', ')} WHERE id_alergeno = ?`)
      .run(...values);

    const updated = this.findById(id);
    if (!updated) {
      throw new Error(`Error al recuperar el alérgeno actualizado con ID ${id}`);
    }
    return updated;
  }

  public softDelete(id: number): boolean {
    const result = this.db
      .prepare(
        'UPDATE alergenos_menores SET activo = 0, actualizado_en = CURRENT_TIMESTAMP WHERE id_alergeno = ?'
      )
      .run(id);
    return Number(result.changes) > 0;
  }

  public softDeleteByMenorId(idMenor: number): number {
    const result = this.db
      .prepare(
        'UPDATE alergenos_menores SET activo = 0, actualizado_en = CURRENT_TIMESTAMP WHERE id_menor = ? AND activo = 1'
      )
      .run(idMenor);
    return Number(result.changes);
  }
}
