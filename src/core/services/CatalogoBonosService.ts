import {
  DEFAULT_CATALOGO_BONOS,
  HORAS_BONO_PERMITIDAS,
  type CatalogoBono,
  type CatalogoBonoFilterOptions,
  type CreateCatalogoBonoDTO,
  type HorasBonoPermitidas,
  type UpdateCatalogoBonoDTO,
} from '../domain/entities/CatalogoBono.ts';
import type { ICatalogoBonoRepository } from '../domain/repositories/ICatalogoBonoRepository.ts';

export class CatalogoBonoValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CatalogoBonoValidationError';
  }
}

export class CatalogoBonoNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CatalogoBonoNotFoundError';
  }
}

function validateHoras(horas: number): asserts horas is HorasBonoPermitidas {
  if (!HORAS_BONO_PERMITIDAS.includes(horas as HorasBonoPermitidas)) {
    throw new CatalogoBonoValidationError(
      `La duración del bono (${horas} h) no es válida. Valores permitidos: ${HORAS_BONO_PERMITIDAS.join(', ')} h`
    );
  }
}

function validateCatalogoBonoData(
  data: CreateCatalogoBonoDTO | UpdateCatalogoBonoDTO,
  isCreate: boolean
): void {
  if (isCreate || data.nombre_bono !== undefined) {
    if (!data.nombre_bono || data.nombre_bono.trim().length < 3) {
      throw new CatalogoBonoValidationError('El nombre del bono debe tener al menos 3 caracteres');
    }
  }

  if (isCreate || data.horas_totales !== undefined) {
    if (data.horas_totales === undefined) {
      throw new CatalogoBonoValidationError('Debe especificarse la cantidad de horas totales del bono');
    }
    validateHoras(data.horas_totales);
  }

  if (isCreate || data.precio_total !== undefined) {
    if (data.precio_total === undefined || !Number.isFinite(data.precio_total) || data.precio_total <= 0) {
      throw new CatalogoBonoValidationError('El precio total del bono debe ser mayor que 0');
    }
  }

  if (data.porcentaje_descuento !== undefined) {
    if (
      !Number.isFinite(data.porcentaje_descuento) ||
      data.porcentaje_descuento < 0 ||
      data.porcentaje_descuento > 100
    ) {
      throw new CatalogoBonoValidationError('El porcentaje de descuento debe estar entre 0 y 100');
    }
  }

  if (data.dias_validez !== undefined) {
    if (!Number.isInteger(data.dias_validez) || data.dias_validez <= 0) {
      throw new CatalogoBonoValidationError('Los días de validez del bono deben ser un entero positivo');
    }
  }
}

/**
 * Servicio de negocio CRUD 11 para gestión del catálogo de bonos prepago (M05).
 */
export class CatalogoBonosService {
  private readonly repository: ICatalogoBonoRepository;

  constructor(repository: ICatalogoBonoRepository) {
    this.repository = repository;
  }

  public crearBonoCatalogo(data: CreateCatalogoBonoDTO): CatalogoBono {
    validateCatalogoBonoData(data, true);
    return this.repository.create(data);
  }

  public asegurarCatalogoPorDefecto(): CatalogoBono[] {
    const existing = this.repository.findAll({ activo: 'all' });
    if (existing.length > 0) {
      return this.repository.findAll({ activo: 1 });
    }
    return DEFAULT_CATALOGO_BONOS.map((item) => this.repository.create(item));
  }

  public obtenerPorId(id: number): CatalogoBono {
    const bono = this.repository.findById(id);
    if (!bono) {
      throw new CatalogoBonoNotFoundError(`No existe ningún bono comercial con ID ${id}`);
    }
    return bono;
  }

  public listarBonos(options: CatalogoBonoFilterOptions = {}): CatalogoBono[] {
    return this.repository.findAll(options);
  }

  public actualizarBono(id: number, data: UpdateCatalogoBonoDTO): CatalogoBono {
    this.obtenerPorId(id);
    validateCatalogoBonoData(data, false);
    return this.repository.update(id, data);
  }

  public desactivarBono(id: number): void {
    this.obtenerPorId(id);
    this.repository.softDelete(id);
  }
}
