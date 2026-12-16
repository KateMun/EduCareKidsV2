import {
  TIPOS_BLOQUEO_VIAL_VALUES,
  type BloqueoVial,
  type BloqueoVialFilterOptions,
  type CreateBloqueoVialDTO,
  type TipoBloqueoVial,
  type UpdateBloqueoVialDTO,
} from '../domain/entities/BloqueoVial.ts';
import type { IBloqueoVialRepository } from '../domain/repositories/IBloqueoVialRepository.ts';
import type { ICitaRepository } from '../domain/repositories/ICitaRepository.ts';
import { CitaNotFoundError } from './CitaService.ts';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HH_MM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export class BloqueoVialNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BloqueoVialNotFoundError';
  }
}

export class BloqueoVialValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BloqueoVialValidationError';
  }
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function shiftTimeMinutes(hhmm: string, deltaMinutes: number): string {
  if (!HH_MM_REGEX.test(hhmm.trim())) {
    throw new BloqueoVialValidationError(`Hora inválida (${hhmm}): se esperaba HH:MM`);
  }
  const total = timeToMinutes(hhmm.trim()) + deltaMinutes;
  if (total < 0 || total > 23 * 60 + 59) {
    throw new BloqueoVialValidationError(
      `El margen vial de ${deltaMinutes} min desde ${hhmm} desborda el mismo día calendario`
    );
  }
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/**
 * Servicio de dominio para el mantenimiento CRUD 10 de franjas técnicas de desplazamiento vial (M04).
 */
export class BloqueosVialesService {
  private readonly bloqueoRepo: IBloqueoVialRepository;
  private readonly citaRepo: ICitaRepository;

  constructor(bloqueoRepo: IBloqueoVialRepository, citaRepo: ICitaRepository) {
    this.bloqueoRepo = bloqueoRepo;
    this.citaRepo = citaRepo;
  }

  /**
   * CREATE: Inserta un bloqueo técnico asociado obligatoriamente a una cita existente (sin huérfanos).
   */
  public crearBloqueo(data: CreateBloqueoVialDTO): BloqueoVial {
    const cita = this.citaRepo.findById(data.id_cita);
    if (!cita) {
      throw new CitaNotFoundError(
        `No existe ninguna cita con ID ${data.id_cita} para asociar el bloqueo vial`
      );
    }

    const tipo = this.validarDatos(data, true);
    return this.bloqueoRepo.create({
      ...data,
      tipo_bloqueo: tipo ?? data.tipo_bloqueo,
    });
  }

  /**
   * READ: Consulta un bloqueo por ID.
   */
  public obtenerPorId(id: number): BloqueoVial {
    const bloqueo = this.bloqueoRepo.findById(id);
    if (!bloqueo) {
      throw new BloqueoVialNotFoundError(`No existe ningún bloqueo vial con ID ${id}`);
    }
    return bloqueo;
  }

  /**
   * READ: Lista bloqueos asociados a una cita concreta.
   */
  public listarPorCita(idCita: number): BloqueoVial[] {
    return this.bloqueoRepo.findByCitaId(idCita);
  }

  /**
   * READ: Lista bloqueos para renderizado en calendario por fecha o rango.
   */
  public listarBloqueos(options: BloqueoVialFilterOptions = {}): BloqueoVial[] {
    return this.bloqueoRepo.findAll(options);
  }

  /**
   * UPDATE: Actualiza fecha, rango horario o motivo del bloqueo vial.
   */
  public actualizarBloqueo(id: number, data: UpdateBloqueoVialDTO): BloqueoVial {
    const existing = this.obtenerPorId(id);
    const mergedStart = data.hora_inicio ?? existing.hora_inicio;
    const mergedEnd = data.hora_fin ?? existing.hora_fin;

    const tipo = this.validarDatos(
      {
        ...data,
        hora_inicio: mergedStart,
        hora_fin: mergedEnd,
      },
      false
    );

    return this.bloqueoRepo.update(id, {
      ...data,
      ...(tipo ? { tipo_bloqueo: tipo } : {}),
    });
  }

  /**
   * DELETE: Elimina todos los bloqueos asociados a una cita cancelada liberando el cuadrante.
   */
  public liberarPorCita(idCita: number): number {
    return this.bloqueoRepo.deleteByCitaId(idCita);
  }

  private validarDatos(
    data: UpdateBloqueoVialDTO & { id_cita?: number },
    isCreate: boolean
  ): TipoBloqueoVial | undefined {
    if (isCreate && (!data.id_cita || !Number.isInteger(data.id_cita))) {
      throw new BloqueoVialValidationError('El identificador de cita (id_cita) es obligatorio');
    }

    let normalizedTipo: TipoBloqueoVial | undefined;
    if (isCreate && !data.tipo_bloqueo) {
      throw new BloqueoVialValidationError('El tipo_bloqueo es obligatorio');
    }
    if (data.tipo_bloqueo !== undefined) {
      const upper = String(data.tipo_bloqueo).trim().toUpperCase() as TipoBloqueoVial;
      if (!TIPOS_BLOQUEO_VIAL_VALUES.includes(upper)) {
        throw new BloqueoVialValidationError(
          `tipo_bloqueo inválido "${data.tipo_bloqueo}". Valores permitidos: ${TIPOS_BLOQUEO_VIAL_VALUES.join(', ')}`
        );
      }
      normalizedTipo = upper;
    }

    if (isCreate && (!data.fecha_bloqueo || !data.hora_inicio || !data.hora_fin)) {
      throw new BloqueoVialValidationError(
        'fecha_bloqueo, hora_inicio y hora_fin son obligatorios'
      );
    }

    if (data.fecha_bloqueo !== undefined && !ISO_DATE_REGEX.test(data.fecha_bloqueo.trim())) {
      throw new BloqueoVialValidationError(`fecha_bloqueo inválida: ${data.fecha_bloqueo}`);
    }
    if (data.hora_inicio !== undefined && !HH_MM_REGEX.test(data.hora_inicio.trim())) {
      throw new BloqueoVialValidationError(`hora_inicio inválida: ${data.hora_inicio}`);
    }
    if (data.hora_fin !== undefined && !HH_MM_REGEX.test(data.hora_fin.trim())) {
      throw new BloqueoVialValidationError(`hora_fin inválida: ${data.hora_fin}`);
    }
    if (data.hora_inicio !== undefined && data.hora_fin !== undefined) {
      if (timeToMinutes(data.hora_fin.trim()) <= timeToMinutes(data.hora_inicio.trim())) {
        throw new BloqueoVialValidationError(
          `hora_fin (${data.hora_fin}) debe ser posterior a hora_inicio (${data.hora_inicio})`
        );
      }
    }

    return normalizedTipo;
  }
}
