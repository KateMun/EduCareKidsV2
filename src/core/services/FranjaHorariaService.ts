import {
  DEFAULT_FRANJAS_SEMANA,
  TURNOS_FRANJA_VALUES,
  type CreateFranjaHorariaDTO,
  type FranjaHoraria,
  type FranjaHorariaFilterOptions,
  type TurnoFranja,
  type UpdateFranjaHorariaDTO,
} from '../domain/entities/FranjaHoraria.ts';
import type { IFranjaHorariaRepository } from '../domain/repositories/IFranjaHorariaRepository.ts';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HH_MM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export class FranjaHorariaNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FranjaHorariaNotFoundError';
  }
}

export class FranjaHorariaValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FranjaHorariaValidationError';
  }
}

export class FranjaHorariaClosedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FranjaHorariaClosedError';
  }
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Calcula día de la semana ISO (1 = Lunes .. 7 = Domingo) a partir de YYYY-MM-DD en UTC.
 */
export function getIsoWeekdayFromDate(fechaIso: string): number {
  if (!ISO_DATE_REGEX.test(fechaIso.trim())) {
    throw new FranjaHorariaValidationError(`Formato de fecha inválido (${fechaIso})`);
  }
  const [y, m, d] = fechaIso.trim().split('-').map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Domingo
  return utcDay === 0 ? 7 : utcDay;
}

/**
 * Servicio de dominio para el mantenimiento CRUD 08 de turnos operativos y días laborables (M03).
 */
export class FranjaHorariaService {
  private readonly franjaRepo: IFranjaHorariaRepository;

  constructor(franjaRepo: IFranjaHorariaRepository) {
    this.franjaRepo = franjaRepo;
  }

  /**
   * Inicializa de forma idempotente el cuadrante semanal base (L-V 08:00-20:00, S 09:00-14:00, D no laborable).
   */
  public inicializarTurnosPorDefecto(): FranjaHoraria[] {
    const existentes = this.franjaRepo.findAll({ activo: 1 });
    if (existentes.length > 0) {
      return existentes;
    }

    return DEFAULT_FRANJAS_SEMANA.map((franja) => this.crearFranja(franja));
  }

  /**
   * CREATE: Crea una franja operativa semanal o bloque no laborable.
   */
  public crearFranja(data: CreateFranjaHorariaDTO): FranjaHoraria {
    const turno = this.validarDatos(data, true);
    return this.franjaRepo.create({
      ...data,
      turno: turno ?? data.turno,
    });
  }

  /**
   * READ: Obtiene una franja por ID.
   */
  public obtenerPorId(id: number): FranjaHoraria {
    const franja = this.franjaRepo.findById(id);
    if (!franja) {
      throw new FranjaHorariaNotFoundError(`No existe ninguna franja horaria con ID ${id}`);
    }
    return franja;
  }

  /**
   * READ: Lista turnos aplicando filtros.
   */
  public listarFranjas(options: FranjaHorariaFilterOptions = {}): FranjaHoraria[] {
    return this.franjaRepo.findAll(options);
  }

  /**
   * READ / VALIDACIÓN: Comprueba si una fecha y tramo horario están cubiertos por un turno laborable activo.
   */
  public validarHorarioOperativo(
    fechaCita: string,
    horaInicio: string,
    horaFin: string
  ): FranjaHoraria {
    if (!HH_MM_REGEX.test(horaInicio.trim()) || !HH_MM_REGEX.test(horaFin.trim())) {
      throw new FranjaHorariaValidationError(
        `Formato horario inválido (${horaInicio} - ${horaFin}): se esperaba HH:MM`
      );
    }

    const reqStart = toMinutes(horaInicio.trim());
    const reqEnd = toMinutes(horaFin.trim());
    if (reqEnd <= reqStart) {
      throw new FranjaHorariaValidationError(
        `La hora de fin (${horaFin}) debe ser posterior a la hora de inicio (${horaInicio})`
      );
    }

    const diaSemana = getIsoWeekdayFromDate(fechaCita);
    const franjasDelDia = this.franjaRepo.findByDiaSemana(diaSemana, 1);
    const laborables = franjasDelDia.filter((f) => f.es_laborable === 1);

    if (laborables.length === 0) {
      throw new FranjaHorariaClosedError(
        `El día seleccionado (${fechaCita}, día ISO ${diaSemana}) está marcado como no laborable o cerrado`
      );
    }

    const covering = laborables.find(
      (f) => reqStart >= toMinutes(f.hora_inicio) && reqEnd <= toMinutes(f.hora_fin)
    );

    if (!covering) {
      throw new FranjaHorariaClosedError(
        `El horario solicitado (${horaInicio}-${horaFin}) queda fuera de las franjas operativas del centro para ${fechaCita}`
      );
    }

    return covering;
  }

  /**
   * UPDATE: Modifica horarios, marca un día como festivo (`es_laborable = 0`) o bloquea turnos.
   */
  public actualizarFranja(id: number, data: UpdateFranjaHorariaDTO): FranjaHoraria {
    const existing = this.obtenerPorId(id);
    const mergedStart = data.hora_inicio ?? existing.hora_inicio;
    const mergedEnd = data.hora_fin ?? existing.hora_fin;

    const turno = this.validarDatos(
      {
        ...data,
        hora_inicio: mergedStart,
        hora_fin: mergedEnd,
      },
      false
    );

    return this.franjaRepo.update(id, {
      ...data,
      ...(turno ? { turno } : {}),
    });
  }

  /**
   * DELETE: Desactivación lógica (`activo = 0`) de franjas obsoletas.
   */
  public darDeBaja(id: number): boolean {
    this.obtenerPorId(id);
    return this.franjaRepo.softDelete(id);
  }

  private validarDatos(data: UpdateFranjaHorariaDTO, isCreate: boolean): TurnoFranja | undefined {
    if (isCreate && (data.dia_semana === undefined || data.dia_semana === null)) {
      throw new FranjaHorariaValidationError('El día de la semana (1-7) es obligatorio');
    }
    if (data.dia_semana !== undefined) {
      if (!Number.isInteger(data.dia_semana) || data.dia_semana < 1 || data.dia_semana > 7) {
        throw new FranjaHorariaValidationError(
          `Día de la semana inválido (${data.dia_semana}): debe estar entre 1 (Lunes) y 7 (Domingo)`
        );
      }
    }

    if (isCreate && (!data.hora_inicio || !data.hora_fin)) {
      throw new FranjaHorariaValidationError('Las horas hora_inicio y hora_fin son obligatorias');
    }

    if (data.hora_inicio !== undefined && !HH_MM_REGEX.test(data.hora_inicio.trim())) {
      throw new FranjaHorariaValidationError(`hora_inicio inválida (${data.hora_inicio})`);
    }
    if (data.hora_fin !== undefined && !HH_MM_REGEX.test(data.hora_fin.trim())) {
      throw new FranjaHorariaValidationError(`hora_fin inválida (${data.hora_fin})`);
    }
    if (data.hora_inicio !== undefined && data.hora_fin !== undefined) {
      if (toMinutes(data.hora_fin.trim()) <= toMinutes(data.hora_inicio.trim())) {
        throw new FranjaHorariaValidationError(
          `hora_fin (${data.hora_fin}) debe ser posterior a hora_inicio (${data.hora_inicio})`
        );
      }
    }

    let normalizedTurno: TurnoFranja | undefined;
    if (isCreate && (!data.turno || String(data.turno).trim().length === 0)) {
      throw new FranjaHorariaValidationError('El turno operativo es obligatorio');
    }
    if (data.turno !== undefined) {
      const upper = String(data.turno).trim().toUpperCase() as TurnoFranja;
      if (!TURNOS_FRANJA_VALUES.includes(upper)) {
        throw new FranjaHorariaValidationError(
          `Turno inválido "${data.turno}". Valores permitidos: ${TURNOS_FRANJA_VALUES.join(', ')}`
        );
      }
      normalizedTurno = upper;
    }

    if (data.es_laborable !== undefined && data.es_laborable !== 0 && data.es_laborable !== 1) {
      throw new FranjaHorariaValidationError('es_laborable debe ser 0 o 1');
    }
    if (data.activo !== undefined && data.activo !== 0 && data.activo !== 1) {
      throw new FranjaHorariaValidationError('activo debe ser 0 o 1');
    }

    return normalizedTurno;
  }
}
