import { DatabaseSync } from 'node:sqlite';
import {
  roundHours,
  type BonoFamilia,
  type BonoFamiliaFilterOptions,
  type CreateBonoFamiliaDTO,
  type UpdateBonoFamiliaDTO,
} from '../../core/domain/entities/BonoFamilia.ts';
import type { IBonoFamiliaRepository } from '../../core/domain/repositories/IBonoFamiliaRepository.ts';
import { DatabaseConnection } from '../database/connection.ts';

const UPDATABLE_COLUMNS: ReadonlyArray<keyof UpdateBonoFamiliaDTO> = [
  'horas_restantes',
  'fecha_caducidad',
  'estado_bono',
  'alerta_saldo_bajo_emitida',
];

/**
 * Implementación SQLite del repositorio CRUD 12 para la tabla `bonos_familias`.
 */
export class BonoFamiliaRepository implements IBonoFamiliaRepository {
  private readonly db: DatabaseSync;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
  }

  public create(data: CreateBonoFamiliaDTO): BonoFamilia {
    const horasRestantes = roundHours(data.horas_restantes ?? data.horas_iniciales);
    const stmt = this.db.prepare(`
      INSERT INTO bonos_familias (
        id_familia, id_catalogo_bono, horas_iniciales, horas_restantes,
        fecha_caducidad, estado_bono, alerta_saldo_bajo_emitida
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      data.id_familia,
      data.id_catalogo_bono,
      data.horas_iniciales,
      horasRestantes,
      data.fecha_caducidad.trim(),
      data.estado_bono ?? (horasRestantes === 0 ? 'AGOTADO' : 'ACTIVO'),
      data.alerta_saldo_bajo_emitida ?? 0
    );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Error al recuperar el bono familiar recién registrado');
    }
    return created;
  }

  public findById(id: number): BonoFamilia | null {
    const row = this.db
      .prepare('SELECT * FROM bonos_familias WHERE id_bono_familia = ?')
      .get(id);
    return row ? (row as unknown as BonoFamilia) : null;
  }

  public findAll(options: BonoFamiliaFilterOptions = {}): BonoFamilia[] {
    const clauses: string[] = [];
    const params: Array<number | string> = [];

    if (options.id_familia !== undefined) {
      clauses.push('id_familia = ?');
      params.push(options.id_familia);
    }

    if (options.estado_bono && options.estado_bono !== 'all') {
      clauses.push('estado_bono = ?');
      params.push(options.estado_bono);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    return this.db
      .prepare(
        `SELECT * FROM bonos_familias ${where} ORDER BY fecha_caducidad ASC, id_bono_familia ASC`
      )
      .all(...params) as unknown as BonoFamilia[];
  }

  public findActiveByFamilia(idFamilia: number): BonoFamilia[] {
    return this.findAll({ id_familia: idFamilia, estado_bono: 'ACTIVO' });
  }

  public update(id: number, data: UpdateBonoFamiliaDTO): BonoFamilia {
    const existing = this.findById(id);
    if (!existing) {
      throw new Error(`No existe ningún bono familiar con ID ${id}`);
    }

    const assignments: string[] = ['actualizado_en = CURRENT_TIMESTAMP'];
    const values: Array<string | number> = [];

    for (const key of UPDATABLE_COLUMNS) {
      const value = data[key];
      if (value !== undefined) {
        assignments.push(`${key} = ?`);
        if (key === 'horas_restantes' && typeof value === 'number') {
          values.push(roundHours(value));
        } else if (typeof value === 'string') {
          values.push(value.trim());
        } else {
          values.push(value);
        }
      }
    }

    values.push(id);
    this.db
      .prepare(`UPDATE bonos_familias SET ${assignments.join(', ')} WHERE id_bono_familia = ?`)
      .run(...values);

    const updated = this.findById(id);
    if (!updated) {
      throw new Error(`Error al recuperar el bono familiar actualizado con ID ${id}`);
    }
    return updated;
  }

  public markExpired(id: number): boolean {
    const result = this.db
      .prepare(
        `UPDATE bonos_familias
         SET estado_bono = 'CADUCADO', actualizado_en = CURRENT_TIMESTAMP
         WHERE id_bono_familia = ?`
      )
      .run(id);
    return Number(result.changes) > 0;
  }
}
