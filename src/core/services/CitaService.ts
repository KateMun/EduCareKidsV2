import {
  ESTADOS_CITA_OCUPANTES,
  ESTADOS_CITA_VALUES,
  type Cita,
  type CitaFilterOptions,
  type CreateCitaDTO,
  type EstadoCita,
  type UpdateCitaDTO,
} from '../domain/entities/Cita.ts';
import type { ICitaRepository } from '../domain/repositories/ICitaRepository.ts';
import type { IFamiliaRepository } from '../domain/repositories/IFamiliaRepository.ts';
import type { IMenorRepository } from '../domain/repositories/IMenorRepository.ts';
import type { IServicioRepository } from '../domain/repositories/IServicioRepository.ts';
import { FamiliaNotFoundError } from './FamiliaService.ts';
import { MenorNotFoundError } from './MenorService.ts';
import { ServicioNotFoundError } from './ServicioService.ts';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HH_MM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export class CitaNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CitaNotFoundError';
  }
}

export class CitaValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CitaValidationError';
  }
}

export class CitaConflictError extends Error {
  public readonly code = 'CONFLICT_SLOT_OCCUPIED';

  constructor(message: string) {
    super(`CONFLICT_SLOT_OCCUPIED: ${message}`);
    this.name = 'CitaConflictError';
  }
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Servicio de dominio para el mantenimiento CRUD 07 de citas con algoritmo anti-solapamiento (M03).
 */
export class CitaService {
  private readonly citaRepo: ICitaRepository;
  private readonly familiaRepo: IFamiliaRepository;
  private readonly menorRepo: IMenorRepository;
  private readonly servicioRepo: IServicioRepository;

  constructor(
    citaRepo: ICitaRepository,
    familiaRepo: IFamiliaRepository,
    menorRepo: IMenorRepository,
    servicioRepo: IServicioRepository
  ) {
    this.citaRepo = citaRepo;
    this.familiaRepo = familiaRepo;
    this.menorRepo = menorRepo;
    this.servicioRepo = servicioRepo;
  }

  /**
   * CREATE: Da de alta una reserva validando entidades vinculadas, horario y solapamientos en agenda.
   */
  public crearCita(data: CreateCitaDTO): Cita {
    this.validarDatos(data, true);
    const servicio = this.validarReferenciasActivas(data.id_familia, data.id_menor, data.id_servicio);

    const estadoObjetivo: EstadoCita = data.estado_cita ?? 'CONFIRMADA';
    if ((ESTADOS_CITA_OCUPANTES as ReadonlyArray<string>).includes(estadoObjetivo)) {
      const colisiones = this.citaRepo.countOverlappingSlots(
        data.fecha_cita,
        data.hora_inicio,
        data.hora_fin
      );
      if (colisiones > 0) {
        throw new CitaConflictError(
          `El casillero ${data.fecha_cita} de ${data.hora_inicio} a ${data.hora_fin} ya está ocupado por otra cita`
        );
      }
    }

    return this.citaRepo.create({
      ...data,
      estado_cita: estadoObjetivo,
      es_domicilio: data.es_domicilio ?? servicio.requiere_desplazamiento,
      precio_calculado: data.precio_calculado ?? servicio.precio_base_hora,
    });
  }

  /**
   * READ: Obtiene una cita por ID.
   */
  public obtenerPorId(id: number): Cita {
    const cita = this.citaRepo.findById(id);
    if (!cita) {
      throw new CitaNotFoundError(`No existe ninguna cita con ID ${id}`);
    }
    return cita;
  }

  /**
   * READ: Consulta la agenda filtrada por familia, menor, rango de fechas o estado.
   */
  public listarCitas(options: CitaFilterOptions = {}): { items: Cita[]; total: number } {
    const items = this.citaRepo.findAll(options);
    const total = this.citaRepo.count({
      id_familia: options.id_familia,
      id_menor: options.id_menor,
      id_servicio: options.id_servicio,
      fecha_cita: options.fecha_cita,
      fecha_desde: options.fecha_desde,
      fecha_hasta: options.fecha_hasta,
      estado_cita: options.estado_cita,
      incluir_canceladas: options.incluir_canceladas,
    });
    return { items, total };
  }

  /**
   * READ: Comprueba si un tramo horario está libre sin registrar la cita.
   */
  public verificarDisponibilidadHorario(
    fechaCita: string,
    horaInicio: string,
    horaFin: string,
    excludeIdCita?: number
  ): boolean {
    this.validarFechaYHoras(fechaCita, horaInicio, horaFin);
    return (
      this.citaRepo.countOverlappingSlots(fechaCita, horaInicio, horaFin, excludeIdCita) === 0
    );
  }

  /**
   * UPDATE: Reprograma fecha/horario o cambia el estado de la cita validando colisiones en agenda.
   */
  public actualizarCita(id: number, data: UpdateCitaDTO): Cita {
    const existing = this.obtenerPorId(id);

    const mergedFamilia = data.id_familia ?? existing.id_familia;
    const mergedMenor = data.id_menor ?? existing.id_menor;
    const mergedServicio = data.id_servicio ?? existing.id_servicio;
    const mergedFecha = data.fecha_cita ?? existing.fecha_cita;
    const mergedInicio = data.hora_inicio ?? existing.hora_inicio;
    const mergedFin = data.hora_fin ?? existing.hora_fin;
    const mergedEstado = data.estado_cita ?? existing.estado_cita;

    this.validarDatos(
      {
        ...data,
        fecha_cita: mergedFecha,
        hora_inicio: mergedInicio,
        hora_fin: mergedFin,
        estado_cita: mergedEstado,
      },
      false
    );

    if (
      data.id_familia !== undefined ||
      data.id_menor !== undefined ||
      data.id_servicio !== undefined
    ) {
      this.validarReferenciasActivas(mergedFamilia, mergedMenor, mergedServicio);
    }

    if ((ESTADOS_CITA_OCUPANTES as ReadonlyArray<string>).includes(mergedEstado)) {
      const colisiones = this.citaRepo.countOverlappingSlots(
        mergedFecha,
        mergedInicio,
        mergedFin,
        id
      );
      if (colisiones > 0) {
        throw new CitaConflictError(
          `El nuevo horario ${mergedFecha} de ${mergedInicio} a ${mergedFin} colisiona con otra cita`
        );
      }
    }

    return this.citaRepo.update(id, data);
  }

  /**
   * DELETE: Anulación lógica (`estado_cita = 'CANCELADA'`) que libera inmediatamente el casillero.
   */
  public cancelarCita(id: number): boolean {
    this.obtenerPorId(id);
    return this.citaRepo.softCancel(id);
  }

  private validarReferenciasActivas(idFamilia: number, idMenor: number, idServicio: number) {
    const familia = this.familiaRepo.findById(idFamilia);
    if (!familia) {
      throw new FamiliaNotFoundError(`No existe ninguna familia con ID ${idFamilia}`);
    }
    if (familia.activo !== 1) {
      throw new CitaValidationError(`La familia ${idFamilia} está dada de baja`);
    }

    const menor = this.menorRepo.findById(idMenor);
    if (!menor) {
      throw new MenorNotFoundError(`No existe ningún menor con ID ${idMenor}`);
    }
    if (menor.activo !== 1) {
      throw new CitaValidationError(`El menor ${idMenor} está dado de baja`);
    }
    if (menor.id_familia !== idFamilia) {
      throw new CitaValidationError(
        `El menor ${idMenor} no pertenece a la familia titular ${idFamilia}`
      );
    }

    const servicio = this.servicioRepo.findById(idServicio);
    if (!servicio) {
      throw new ServicioNotFoundError(`No existe ningún servicio con ID ${idServicio}`);
    }
    if (servicio.activo !== 1) {
      throw new CitaValidationError(`El servicio ${servicio.codigo_servicio} está inactivo`);
    }

    return servicio;
  }

  private validarFechaYHoras(fechaCita: string, horaInicio: string, horaFin: string): void {
    if (!ISO_DATE_REGEX.test(fechaCita.trim())) {
      throw new CitaValidationError(`Fecha de cita inválida (${fechaCita}): se esperaba YYYY-MM-DD`);
    }
    if (!HH_MM_REGEX.test(horaInicio.trim())) {
      throw new CitaValidationError(`Hora de inicio inválida (${horaInicio}): se esperaba HH:MM`);
    }
    if (!HH_MM_REGEX.test(horaFin.trim())) {
      throw new CitaValidationError(`Hora de fin inválida (${horaFin}): se esperaba HH:MM`);
    }
    if (parseMinutes(horaFin.trim()) <= parseMinutes(horaInicio.trim())) {
      throw new CitaValidationError(
        `La hora de fin (${horaFin}) debe ser posterior a la hora de inicio (${horaInicio})`
      );
    }
  }

  private validarDatos(data: UpdateCitaDTO, isCreate: boolean): void {
    if (isCreate) {
      if (!data.id_familia || !Number.isInteger(data.id_familia)) {
        throw new CitaValidationError('El identificador de familia (id_familia) es obligatorio');
      }
      if (!data.id_menor || !Number.isInteger(data.id_menor)) {
        throw new CitaValidationError('El identificador del menor (id_menor) es obligatorio');
      }
      if (!data.id_servicio || !Number.isInteger(data.id_servicio)) {
        throw new CitaValidationError('El identificador del servicio (id_servicio) es obligatorio');
      }
      if (!data.fecha_cita || !data.hora_inicio || !data.hora_fin) {
        throw new CitaValidationError('La fecha, hora_inicio y hora_fin de la cita son obligatorias');
      }
    }

    if (data.fecha_cita !== undefined && data.hora_inicio !== undefined && data.hora_fin !== undefined) {
      this.validarFechaYHoras(data.fecha_cita, data.hora_inicio, data.hora_fin);
    } else if (data.fecha_cita !== undefined && !ISO_DATE_REGEX.test(data.fecha_cita.trim())) {
      throw new CitaValidationError(`Fecha de cita inválida: ${data.fecha_cita}`);
    }

    if (data.estado_cita !== undefined && !ESTADOS_CITA_VALUES.includes(data.estado_cita)) {
      throw new CitaValidationError(`Estado de cita inválido: ${data.estado_cita}`);
    }

    if (
      data.precio_calculado !== undefined &&
      (!Number.isFinite(data.precio_calculado) || data.precio_calculado < 0)
    ) {
      throw new CitaValidationError(
        `Precio calculado inválido (${data.precio_calculado}): debe ser >= 0`
      );
    }
  }
}
