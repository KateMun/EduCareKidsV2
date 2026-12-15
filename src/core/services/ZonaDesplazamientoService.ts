import {
  DEFAULT_ZONAS_DESPLAZAMIENTO,
  MAX_ZONA_DESPLAZAMIENTO_KM,
  type CreateZonaDesplazamientoDTO,
  type UpdateZonaDesplazamientoDTO,
  type ZonaDesplazamiento,
  type ZonaDesplazamientoFilterOptions,
} from '../domain/entities/ZonaDesplazamiento.ts';
import type { IZonaDesplazamientoRepository } from '../domain/repositories/IZonaDesplazamientoRepository.ts';

export class ZonaDesplazamientoNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ZonaDesplazamientoNotFoundError';
  }
}

export class ZonaDesplazamientoValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ZonaDesplazamientoValidationError';
  }
}

export class ZonaDesplazamientoConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ZonaDesplazamientoConflictError';
  }
}

/**
 * Servicio de dominio para el mantenimiento CRUD 09 de tramos kilométricos hasta 25 km (M04).
 */
export class ZonaDesplazamientoService {
  private readonly zonaRepo: IZonaDesplazamientoRepository;

  constructor(zonaRepo: IZonaDesplazamientoRepository) {
    this.zonaRepo = zonaRepo;
  }

  /**
   * Inicializa de forma idempotente los 3 tramos concéntricos estándar (0-5, 5.01-15, 15.01-25 km).
   */
  public inicializarZonasPorDefecto(): ZonaDesplazamiento[] {
    const existentes = this.zonaRepo.findAll({ activo: 1 });
    if (existentes.length > 0) {
      return existentes;
    }
    return DEFAULT_ZONAS_DESPLAZAMIENTO.map((zona) => this.crearZona(zona));
  }

  /**
   * CREATE: Crea un tramo vial validando `0 <= km_min <= km_max <= 25.0` y sin solapamientos activos.
   */
  public crearZona(data: CreateZonaDesplazamientoDTO): ZonaDesplazamiento {
    this.validarDatos(data, true);
    if ((data.activo ?? 1) === 1) {
      this.validarSinSolapamiento(data.distancia_min_km, data.distancia_max_km);
    }
    return this.zonaRepo.create(data);
  }

  /**
   * READ: Obtiene una zona por ID.
   */
  public obtenerPorId(id: number): ZonaDesplazamiento {
    const zona = this.zonaRepo.findById(id);
    if (!zona) {
      throw new ZonaDesplazamientoNotFoundError(
        `No existe ninguna zona de desplazamiento con ID ${id}`
      );
    }
    return zona;
  }

  /**
   * READ: Lista las zonas configuradas.
   */
  public listarZonas(options: ZonaDesplazamientoFilterOptions = {}): ZonaDesplazamiento[] {
    return this.zonaRepo.findAll(options);
  }

  /**
   * READ: Consulta el tramo de desplazamiento y suplemento aplicable a una distancia en km.
   */
  public consultarPorDistanciaKm(distanciaKm: number): ZonaDesplazamiento | null {
    if (!Number.isFinite(distanciaKm) || distanciaKm < 0) {
      throw new ZonaDesplazamientoValidationError(`Distancia en km inválida: ${distanciaKm}`);
    }
    if (distanciaKm > MAX_ZONA_DESPLAZAMIENTO_KM) {
      throw new ZonaDesplazamientoValidationError(
        `La distancia (${distanciaKm} km) supera el límite máximo permitido de ${MAX_ZONA_DESPLAZAMIENTO_KM} km`
      );
    }
    return this.zonaRepo.findMatchingByDistanceKm(distanciaKm);
  }

  /**
   * UPDATE: Actualiza suplemento, tiempo vial o nombre del tramo.
   */
  public actualizarZona(id: number, data: UpdateZonaDesplazamientoDTO): ZonaDesplazamiento {
    const existing = this.obtenerPorId(id);
    const mergedMin = data.distancia_min_km ?? existing.distancia_min_km;
    const mergedMax = data.distancia_max_km ?? existing.distancia_max_km;
    const mergedActivo = data.activo ?? existing.activo;

    this.validarDatos(
      {
        ...data,
        distancia_min_km: mergedMin,
        distancia_max_km: mergedMax,
      },
      false
    );

    if (mergedActivo === 1) {
      this.validarSinSolapamiento(mergedMin, mergedMax, id);
    }

    return this.zonaRepo.update(id, data);
  }

  /**
   * DELETE: Baja lógica (`activo = 0`) del tramo vial.
   */
  public darDeBaja(id: number): boolean {
    this.obtenerPorId(id);
    return this.zonaRepo.softDelete(id);
  }

  private validarSinSolapamiento(minKm: number, maxKm: number, excludeIdZona?: number): void {
    const activas = this.zonaRepo.findAll({ activo: 1 });
    const overlap = activas.find(
      (z) =>
        z.id_zona !== excludeIdZona &&
        z.distancia_min_km <= maxKm &&
        minKm <= z.distancia_max_km
    );
    if (overlap) {
      throw new ZonaDesplazamientoConflictError(
        `El intervalo [${minKm}, ${maxKm}] km se solapa con la zona activa "${overlap.nombre_zona}" ([${overlap.distancia_min_km}, ${overlap.distancia_max_km}] km)`
      );
    }
  }

  private validarDatos(data: UpdateZonaDesplazamientoDTO, isCreate: boolean): void {
    if (isCreate && (typeof data.nombre_zona !== 'string' || data.nombre_zona.trim().length === 0)) {
      throw new ZonaDesplazamientoValidationError('El nombre de la zona es obligatorio');
    }
    if (
      data.nombre_zona !== undefined &&
      (typeof data.nombre_zona !== 'string' || data.nombre_zona.trim().length === 0)
    ) {
      throw new ZonaDesplazamientoValidationError('El nombre de la zona no puede estar vacío');
    }

    if (isCreate && (data.distancia_min_km === undefined || data.distancia_max_km === undefined)) {
      throw new ZonaDesplazamientoValidationError(
        'Los límites distancia_min_km y distancia_max_km son obligatorios'
      );
    }

    if (data.distancia_min_km !== undefined) {
      if (!Number.isFinite(data.distancia_min_km) || data.distancia_min_km < 0) {
        throw new ZonaDesplazamientoValidationError(
          `distancia_min_km inválida (${data.distancia_min_km}): debe ser >= 0`
        );
      }
    }
    if (data.distancia_max_km !== undefined) {
      if (
        !Number.isFinite(data.distancia_max_km) ||
        data.distancia_max_km > MAX_ZONA_DESPLAZAMIENTO_KM
      ) {
        throw new ZonaDesplazamientoValidationError(
          `distancia_max_km inválida (${data.distancia_max_km}): debe ser <= ${MAX_ZONA_DESPLAZAMIENTO_KM} km`
        );
      }
    }
    if (
      data.distancia_min_km !== undefined &&
      data.distancia_max_km !== undefined &&
      data.distancia_max_km < data.distancia_min_km
    ) {
      throw new ZonaDesplazamientoValidationError(
        `distancia_max_km (${data.distancia_max_km}) debe ser >= distancia_min_km (${data.distancia_min_km})`
      );
    }

    if (
      data.suplemento_desplazamiento !== undefined &&
      (!Number.isFinite(data.suplemento_desplazamiento) || data.suplemento_desplazamiento < 0)
    ) {
      throw new ZonaDesplazamientoValidationError('El suplemento de desplazamiento debe ser >= 0');
    }
    if (
      data.tiempo_estimado_minutos !== undefined &&
      (!Number.isInteger(data.tiempo_estimado_minutos) || data.tiempo_estimado_minutos < 0)
    ) {
      throw new ZonaDesplazamientoValidationError('El tiempo estimado debe ser entero >= 0');
    }
  }
}
