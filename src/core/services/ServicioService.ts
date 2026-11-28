import {
  DEFAULT_SERVICIOS_CATALOGO,
  type CreateServicioDTO,
  type Servicio,
  type ServicioFilterOptions,
  type UpdateServicioDTO,
} from '../domain/entities/Servicio.ts';
import type { IServicioRepository } from '../domain/repositories/IServicioRepository.ts';

export class ServicioNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ServicioNotFoundError';
  }
}

export class ServicioConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ServicioConflictError';
  }
}

export class ServicioValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ServicioValidationError';
  }
}

/**
 * Servicio de dominio para el mantenimiento CRUD 04 del catálogo comercial de servicios (M02).
 */
export class ServicioService {
  private readonly servicioRepo: IServicioRepository;

  constructor(servicioRepo: IServicioRepository) {
    this.servicioRepo = servicioRepo;
  }

  /**
   * Inicializa de forma idempotente las 4 modalidades base de EduCare Kids si aún no existen.
   */
  public inicializarCatalogoBase(): Servicio[] {
    const result: Servicio[] = [];
    for (const item of DEFAULT_SERVICIOS_CATALOGO) {
      const existing = this.servicioRepo.findByCodigo(item.codigo_servicio);
      if (existing) {
        result.push(existing);
      } else {
        result.push(this.crearServicio(item));
      }
    }
    return result;
  }

  /**
   * CREATE: Registra una modalidad comercial validando código único y precio base >= 0.
   */
  public crearServicio(data: CreateServicioDTO): Servicio {
    this.validarDatos(data, true);

    const existing = this.servicioRepo.findByCodigo(data.codigo_servicio);
    if (existing) {
      throw new ServicioConflictError(
        `Ya existe un servicio con el código "${data.codigo_servicio.trim().toUpperCase()}"`
      );
    }

    return this.servicioRepo.create(data);
  }

  /**
   * READ: Obtiene un servicio por ID.
   */
  public obtenerPorId(id: number): Servicio {
    const servicio = this.servicioRepo.findById(id);
    if (!servicio) {
      throw new ServicioNotFoundError(`No existe ningún servicio con ID ${id}`);
    }
    return servicio;
  }

  /**
   * READ: Obtiene un servicio por su código único (ej. `SRV_NINERA`).
   */
  public obtenerPorCodigo(codigoServicio: string): Servicio {
    const servicio = this.servicioRepo.findByCodigo(codigoServicio);
    if (!servicio) {
      throw new ServicioNotFoundError(`No existe ningún servicio con código "${codigoServicio}"`);
    }
    return servicio;
  }

  /**
   * READ: Lista el catálogo de servicios filtrando por presencial/remoto y estado activo.
   */
  public listarServicios(options: ServicioFilterOptions = {}): {
    items: Servicio[];
    total: number;
  } {
    const items = this.servicioRepo.findAll(options);
    const total = this.servicioRepo.count({
      requiere_desplazamiento: options.requiere_desplazamiento,
      activo: options.activo,
      query: options.query,
    });
    return { items, total };
  }

  /**
   * UPDATE: Actualiza tarifas base, nombres o descripciones del servicio.
   */
  public actualizarServicio(id: number, data: UpdateServicioDTO): Servicio {
    this.obtenerPorId(id);
    this.validarDatos(data, false);

    if (data.codigo_servicio !== undefined) {
      const existing = this.servicioRepo.findByCodigo(data.codigo_servicio);
      if (existing && existing.id_servicio !== id) {
        throw new ServicioConflictError(
          `El código "${data.codigo_servicio.trim().toUpperCase()}" pertenece a otro servicio`
        );
      }
    }

    return this.servicioRepo.update(id, data);
  }

  /**
   * DELETE: Baja lógica (`activo = 0`) preservando el histórico de presupuestos y facturas.
   */
  public darDeBaja(id: number): boolean {
    this.obtenerPorId(id);
    return this.servicioRepo.softDelete(id);
  }

  private validarDatos(data: UpdateServicioDTO, isCreate: boolean): void {
    const textFields: Array<[keyof Pick<CreateServicioDTO, 'codigo_servicio' | 'nombre_servicio'>, string]> = [
      ['codigo_servicio', 'El código de servicio'],
      ['nombre_servicio', 'El nombre del servicio'],
    ];

    for (const [field, label] of textFields) {
      const val = data[field];
      if (isCreate && (typeof val !== 'string' || val.trim().length === 0)) {
        throw new ServicioValidationError(`${label} es obligatorio`);
      }
      if (val !== undefined && (typeof val !== 'string' || val.trim().length === 0)) {
        throw new ServicioValidationError(`${label} no puede estar vacío`);
      }
    }

    if (
      data.codigo_servicio !== undefined &&
      !/^[A-Za-z0-9_-]{3,40}$/.test(data.codigo_servicio.trim())
    ) {
      throw new ServicioValidationError(
        `Formato de código de servicio inválido: ${data.codigo_servicio}`
      );
    }

    if (isCreate && (data.precio_base_hora === undefined || data.precio_base_hora === null)) {
      throw new ServicioValidationError('El precio base por hora es obligatorio');
    }

    if (data.precio_base_hora !== undefined) {
      if (!Number.isFinite(data.precio_base_hora) || data.precio_base_hora < 0) {
        throw new ServicioValidationError(
          `Precio base por hora inválido (${data.precio_base_hora}): debe ser >= 0`
        );
      }
    }

    if (
      data.requiere_desplazamiento !== undefined &&
      data.requiere_desplazamiento !== 0 &&
      data.requiere_desplazamiento !== 1
    ) {
      throw new ServicioValidationError(
        `El flag requiere_desplazamiento (${data.requiere_desplazamiento}) debe ser 0 o 1`
      );
    }

    if (data.activo !== undefined && data.activo !== 0 && data.activo !== 1) {
      throw new ServicioValidationError(`Estado activo inválido (${data.activo}): debe ser 0 o 1`);
    }
  }
}
