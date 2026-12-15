import { DatabaseSync } from 'node:sqlite';
import { roundCurrency } from '../../core/domain/entities/Servicio.ts';
import type {
  CreateZonaDesplazamientoDTO,
  UpdateZonaDesplazamientoDTO,
  ZonaDesplazamiento,
  ZonaDesplazamientoFilterOptions,
} from '../../core/domain/entities/ZonaDesplazamiento.ts';
import type { IZonaDesplazamientoRepository } from '../../core/domain/repositories/IZonaDesplazamientoRepository.ts';
import { DatabaseConnection } from '../database/connection.ts';

const UPDATABLE_COLUMNS: ReadonlyArray<keyof UpdateZonaDesplazamientoDTO> = [
  'nombre_zona',
  'distancia_min_km',
  'distancia_max_km',
  'suplemento_desplazamiento',
  'tiempo_estimado_minutos',
  'activo',
];

/**
 * Implementación SQLite del repositorio CRUD 09 para la tabla `zonas_desplazamiento`.
 */
export class ZonaDesplazamientoRepository implements IZonaDesplazamientoRepository {
  private readonly db: DatabaseSync;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
  }

  public create(data: CreateZonaDesplazamientoDTO): ZonaDesplazamiento {
    const stmt = this.db.prepare(`
      INSERT INTO zonas_desplazamiento (
        nombre_zona, distancia_min_km, distancia_max_km, suplemento_desplazamiento, tiempo_estimado_minutos, activo
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      data.nombre_zona.trim(),
      roundCurrency(data.distancia_min_km),
      roundCurrency(data.distancia_max_km),
      roundCurrency(data.suplemento_desplazamiento),
      data.tiempo_estimado_minutos ?? 20,
      data.activo ?? 1
    );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Error al recuperar la zona de desplazamiento recién registrada');
    }
    return created;
  }

  public findById(id: number): ZonaDesplazamiento | null {
    const row = this.db
      .prepare('SELECT * FROM zonas_desplazamiento WHERE id_zona = ?')
      .get(id);
    return row ? (row as unknown as ZonaDesplazamiento) : null;
  }

  public findMatchingByDistanceKm(distanciaKm: number): ZonaDesplazamiento | null {
    const row = this.db
      .prepare(
        `
        SELECT * FROM zonas_desplazamiento
        WHERE activo = 1
          AND distancia_min_km <= ?
          AND distancia_max_km >= ?
        ORDER BY distancia_min_km ASC, id_zona ASC
        LIMIT 1
      `
      )
      .get(distanciaKm, distanciaKm);

    return row ? (row as unknown as ZonaDesplazamiento) : null;
  }

  public findAll(options: ZonaDesplazamientoFilterOptions = {}): ZonaDesplazamiento[] {
    const whereClause = options.activo === 'all' ? '' : 'WHERE activo = ?';
    const params = options.activo === 'all' ? [] : [options.activo ?? 1];

    return this.db
      .prepare(
        `SELECT * FROM zonas_desplazamiento ${whereClause} ORDER BY distancia_min_km ASC, id_zona ASC`
      )
      .all(...params) as unknown as ZonaDesplazamiento[];
  }

  public update(id: number, data: UpdateZonaDesplazamientoDTO): ZonaDesplazamiento {
    const existing = this.findById(id);
    if (!existing) {
      throw new Error(`No existe ninguna zona de desplazamiento con ID ${id}`);
    }

    const assignments: string[] = [];
    const values: Array<string | number> = [];

    for (const key of UPDATABLE_COLUMNS) {
      const value = data[key];
      if (value !== undefined) {
        assignments.push(`${key} = ?`);
        if (
          (key === 'distancia_min_km' ||
            key === 'distancia_max_km' ||
            key === 'suplemento_desplazamiento') &&
          typeof value === 'number'
        ) {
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
      .prepare(`UPDATE zonas_desplazamiento SET ${assignments.join(', ')} WHERE id_zona = ?`)
      .run(...values);

    const updated = this.findById(id);
    if (!updated) {
      throw new Error(`Error al recuperar la zona de desplazamiento actualizada con ID ${id}`);
    }
    return updated;
  }

  public softDelete(id: number): boolean {
    const result = this.db
      .prepare('UPDATE zonas_desplazamiento SET activo = 0 WHERE id_zona = ?')
      .run(id);
    return Number(result.changes) > 0;
  }
}
