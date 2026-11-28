import {
  DEFAULT_TARIFAS_EDAD_TRAMOS,
  type CreateTarifaEdadDTO,
  type TarifaEdad,
  type TarifaEdadFilterOptions,
  type UpdateTarifaEdadDTO,
} from '../domain/entities/TarifaEdad.ts';
import type { IServicioRepository } from '../domain/repositories/IServicioRepository.ts';
import type { ITarifaEdadRepository } from '../domain/repositories/ITarifaEdadRepository.ts';
import { ServicioNotFoundError } from './ServicioService.ts';

export class TarifaEdadNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TarifaEdadNotFoundError';
  }
}

export class TarifaEdadConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TarifaEdadConflictError';
  }
}

export class TarifaEdadValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TarifaEdadValidationError';
  }
}

/**
 * Servicio de dominio para el mantenimiento CRUD 05 de tramos paramétricos de recargo por edad (M02).
 */
export class TarifaEdadService {
  private readonly tarifaRepo: ITarifaEdadRepository;
  private readonly servicioRepo: IServicioRepository;

  constructor(tarifaRepo: ITarifaEdadRepository, servicioRepo: IServicioRepository) {
    this.tarifaRepo = tarifaRepo;
    this.servicioRepo = servicioRepo;
  }

  /**
   * Inicializa los 3 tramos estándar (+30% 0-24m, +15% 25-60m, 0% 61-216m) si el servicio aún no tiene reglas.
   */
  public inicializarTramosPorDefecto(idServicio: number): TarifaEdad[] {
    this.validarServicioExistente(idServicio);
    const existentes = this.tarifaRepo.findByServicioId(idServicio, 1);
    if (existentes.length > 0) {
      return existentes;
    }

    return DEFAULT_TARIFAS_EDAD_TRAMOS.map((tramo) =>
      this.crearTramo({
        id_servicio: idServicio,
        ...tramo,
      })
    );
  }

  /**
   * CREATE: Da de alta una regla paramétrica de recargo por edad para un servicio.
   */
  public crearTramo(data: CreateTarifaEdadDTO): TarifaEdad {
    this.validarServicioExistente(data.id_servicio);
    this.validarDatos(data, true);

    if ((data.activo ?? 1) === 1) {
      this.validarSinSolapamiento(
        data.id_servicio,
        data.rango_edad_min_meses,
        data.rango_edad_max_meses
      );
    }

    return this.tarifaRepo.create(data);
  }

  /**
   * READ: Obtiene una regla tarifaria por ID.
   */
  public obtenerPorId(id: number): TarifaEdad {
    const tarifa = this.tarifaRepo.findById(id);
    if (!tarifa) {
      throw new TarifaEdadNotFoundError(`No existe ninguna tarifa por edad con ID ${id}`);
    }
    return tarifa;
  }

  /**
   * READ: Lista las reglas tarifarias de un servicio ordenadas por edad mínima en meses.
   */
  public listarPorServicio(idServicio: number, activo: number | 'all' = 1): TarifaEdad[] {
    this.validarServicioExistente(idServicio);
    return this.tarifaRepo.findByServicioId(idServicio, activo);
  }

  /**
   * READ: Lista global de tramos filtrada por servicio/estado.
   */
  public listarTramos(options: TarifaEdadFilterOptions = {}): TarifaEdad[] {
    return this.tarifaRepo.findAll(options);
  }

  /**
   * READ: Consulta el tramo de recargo activo aplicable a un servicio y edad en meses.
   */
  public obtenerTramoAplicable(idServicio: number, edadMeses: number): TarifaEdad | null {
    this.validarServicioExistente(idServicio);
    if (!Number.isInteger(edadMeses) || edadMeses < 0) {
      throw new TarifaEdadValidationError(`Edad en meses inválida (${edadMeses}): debe ser entero >= 0`);
    }
    return this.tarifaRepo.findMatchingTariff(idServicio, edadMeses);
  }

  /**
   * UPDATE: Modifica porcentajes de recargo, etiquetas o límites de meses del tramo.
   */
  public actualizarTramo(id: number, data: UpdateTarifaEdadDTO): TarifaEdad {
    const existing = this.obtenerPorId(id);
    const mergedMin = data.rango_edad_min_meses ?? existing.rango_edad_min_meses;
    const mergedMax = data.rango_edad_max_meses ?? existing.rango_edad_max_meses;
    const mergedActivo = data.activo ?? existing.activo;

    this.validarDatos(
      {
        ...data,
        rango_edad_min_meses: mergedMin,
        rango_edad_max_meses: mergedMax,
      },
      false
    );

    if (mergedActivo === 1) {
      this.validarSinSolapamiento(existing.id_servicio, mergedMin, mergedMax, id);
    }

    return this.tarifaRepo.update(id, data);
  }

  /**
   * DELETE: Baja lógica (`activo = 0`) de regla tarifaria obsoleta.
   */
  public darDeBaja(id: number): boolean {
    this.obtenerPorId(id);
    return this.tarifaRepo.softDelete(id);
  }

  private validarServicioExistente(idServicio: number): void {
    if (!Number.isInteger(idServicio) || idServicio <= 0) {
      throw new TarifaEdadValidationError(`ID de servicio inválido: ${idServicio}`);
    }
    const servicio = this.servicioRepo.findById(idServicio);
    if (!servicio) {
      throw new ServicioNotFoundError(`No existe ningún servicio con ID ${idServicio}`);
    }
  }

  private validarSinSolapamiento(
    idServicio: number,
    minMeses: number,
    maxMeses: number,
    excludeIdTarifa?: number
  ): void {
    const activos = this.tarifaRepo.findByServicioId(idServicio, 1);
    const overlapping = activos.find(
      (rule) =>
        rule.id_tarifa !== excludeIdTarifa &&
        rule.rango_edad_min_meses <= maxMeses &&
        minMeses <= rule.rango_edad_max_meses
    );

    if (overlapping) {
      throw new TarifaEdadConflictError(
        `El intervalo [${minMeses}, ${maxMeses}] meses se solapa con la regla activa "${overlapping.etiqueta_rango}" ([${overlapping.rango_edad_min_meses}, ${overlapping.rango_edad_max_meses}])`
      );
    }
  }

  private validarDatos(data: UpdateTarifaEdadDTO, isCreate: boolean): void {
    if (
      isCreate &&
      (data.rango_edad_min_meses === undefined || data.rango_edad_min_meses === null)
    ) {
      throw new TarifaEdadValidationError('La edad mínima en meses es obligatoria');
    }
    if (
      isCreate &&
      (data.rango_edad_max_meses === undefined || data.rango_edad_max_meses === null)
    ) {
      throw new TarifaEdadValidationError('La edad máxima en meses es obligatoria');
    }

    if (data.rango_edad_min_meses !== undefined) {
      if (!Number.isInteger(data.rango_edad_min_meses) || data.rango_edad_min_meses < 0) {
        throw new TarifaEdadValidationError(
          `Edad mínima inválida (${data.rango_edad_min_meses}): debe ser un entero >= 0`
        );
      }
    }

    if (data.rango_edad_max_meses !== undefined) {
      if (!Number.isInteger(data.rango_edad_max_meses) || data.rango_edad_max_meses < 0) {
        throw new TarifaEdadValidationError(
          `Edad máxima inválida (${data.rango_edad_max_meses}): debe ser un entero >= 0`
        );
      }
    }

    if (
      data.rango_edad_min_meses !== undefined &&
      data.rango_edad_max_meses !== undefined &&
      data.rango_edad_max_meses < data.rango_edad_min_meses
    ) {
      throw new TarifaEdadValidationError(
        `El rango de edad [${data.rango_edad_min_meses}, ${data.rango_edad_max_meses}] es inválido: max debe ser >= min`
      );
    }

    if (
      isCreate &&
      (typeof data.etiqueta_rango !== 'string' || data.etiqueta_rango.trim().length === 0)
    ) {
      throw new TarifaEdadValidationError('La etiqueta descriptiva del rango es obligatoria');
    }
    if (
      data.etiqueta_rango !== undefined &&
      (typeof data.etiqueta_rango !== 'string' || data.etiqueta_rango.trim().length === 0)
    ) {
      throw new TarifaEdadValidationError('La etiqueta descriptiva del rango no puede estar vacía');
    }

    if (isCreate && (data.porcentaje_recargo === undefined || data.porcentaje_recargo === null)) {
      throw new TarifaEdadValidationError('El porcentaje de recargo es obligatorio');
    }
    if (data.porcentaje_recargo !== undefined) {
      if (
        !Number.isFinite(data.porcentaje_recargo) ||
        data.porcentaje_recargo < 0 ||
        data.porcentaje_recargo > 100
      ) {
        throw new TarifaEdadValidationError(
          `Porcentaje de recargo inválido (${data.porcentaje_recargo}): debe estar entre 0 y 100`
        );
      }
    }

    if (data.activo !== undefined && data.activo !== 0 && data.activo !== 1) {
      throw new TarifaEdadValidationError(`Estado activo inválido (${data.activo}): debe ser 0 o 1`);
    }
  }
}
