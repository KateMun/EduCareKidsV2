import { DatabaseSync } from 'node:sqlite';
import type {
  CatalogoBono,
  CatalogoBonoFilterOptions,
  CreateCatalogoBonoDTO,
  UpdateCatalogoBonoDTO,
} from '../../core/domain/entities/CatalogoBono.ts';
import { roundCurrency } from '../../core/domain/entities/Servicio.ts';
import type { ICatalogoBonoRepository } from '../../core/domain/repositories/ICatalogoBonoRepository.ts';
import { DatabaseConnection } from '../database/connection.ts';

const UPDATABLE_COLUMNS: ReadonlyArray<keyof UpdateCatalogoBonoDTO> = [
  'nombre_bono',
  'horas_totales',
  'precio_total',
  'porcentaje_descuento',
  'dias_validez',
  'activo',
];

/**
 * Implementación SQLite del repositorio CRUD 11 para la tabla `catalogo_bonos`.
 */
export class CatalogoBonoRepository implements ICatalogoBonoRepository {
  private readonly db: DatabaseSync;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
  }

  public create(data: CreateCatalogoBonoDTO): CatalogoBono {
    const stmt = this.db.prepare(`
      INSERT INTO catalogo_bonos (
        nombre_bono, horas_totales, precio_total, porcentaje_descuento, dias_validez, activo
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      data.nombre_bono.trim(),
      data.horas_totales,
      roundCurrency(data.precio_total),
      roundCurrency(data.porcentaje_descuento ?? 0),
      data.dias_validez ?? 90,
      data.activo ?? 1
    );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Error al recuperar el bono comercial recién creado');
    }
    return created;
  }

  public findById(id: number): CatalogoBono | null {
    const row = this.db
      .prepare('SELECT * FROM catalogo_bonos WHERE id_catalogo_bono = ?')
      .get(id);
    return row ? (row as unknown as CatalogoBono) : null;
  }

  public findAll(options: CatalogoBonoFilterOptions = {}): CatalogoBono[] {
    const clauses: string[] = [];
    const params: Array<number> = [];

    if (options.activo !== 'all') {
      clauses.push('activo = ?');
      params.push(options.activo ?? 1);
    }

    if (options.horas_totales !== undefined) {
      clauses.push('horas_totales = ?');
      params.push(options.horas_totales);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    return this.db
      .prepare(`SELECT * FROM catalogo_bonos ${where} ORDER BY horas_totales ASC, id_catalogo_bono ASC`)
      .all(...params) as unknown as CatalogoBono[];
  }

  public update(id: number, data: UpdateCatalogoBonoDTO): CatalogoBono {
    const existing = this.findById(id);
    if (!existing) {
      throw new Error(`No existe ningún bono en el catálogo con ID ${id}`);
    }

    const assignments: string[] = [];
    const values: Array<string | number> = [];

    for (const key of UPDATABLE_COLUMNS) {
      const value = data[key];
      if (value !== undefined) {
        assignments.push(`${key} = ?`);
        if ((key === 'precio_total' || key === 'porcentaje_descuento') && typeof value === 'number') {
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
      .prepare(`UPDATE catalogo_bonos SET ${assignments.join(', ')} WHERE id_catalogo_bono = ?`)
      .run(...values);

    const updated = this.findById(id);
    if (!updated) {
      throw new Error(`Error al recuperar el bono actualizado con ID ${id}`);
    }
    return updated;
  }

  public softDelete(id: number): boolean {
    const result = this.db
      .prepare('UPDATE catalogo_bonos SET activo = 0 WHERE id_catalogo_bono = ?')
      .run(id);
    return Number(result.changes) > 0;
  }
}
