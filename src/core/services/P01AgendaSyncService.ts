import { DatabaseSync } from 'node:sqlite';
import type { BloqueoVial } from '../domain/entities/BloqueoVial.ts';
import type { Cita } from '../domain/entities/Cita.ts';
import { DatabaseConnection } from '../../infrastructure/database/connection.ts';
import { BloqueoVialRepository } from '../../infrastructure/repositories/BloqueoVialRepository.ts';
import { CitaRepository } from '../../infrastructure/repositories/CitaRepository.ts';
import { FranjaHorariaRepository } from '../../infrastructure/repositories/FranjaHorariaRepository.ts';
import { SedeConfigRepository } from '../../infrastructure/repositories/SedeConfigRepository.ts';
import { shiftTimeMinutes, timeToMinutes } from './BloqueosVialesService.ts';
import { CitaConflictError, CitaNotFoundError, CitaValidationError } from './CitaService.ts';
import { FranjaHorariaService } from './FranjaHorariaService.ts';

export interface ReprogramacionResult {
  cita: Cita;
  bloqueos: BloqueoVial[];
  franjaTotalLiberadaAnterior: string | null;
}

export interface CancelacionP01Result {
  cancelledId: number;
  bloqueosEliminados: number;
  minutosTotalesLiberados: number;
}

/**
 * Servicio de sincronización en cascada para eventos de reprogramación y anulación del motor P01 (SUB-402-04).
 */
export class P01AgendaSyncService {
  private readonly db: DatabaseSync;
  private readonly sedeRepo: SedeConfigRepository;
  private readonly citaRepo: CitaRepository;
  private readonly bloqueoRepo: BloqueoVialRepository;
  private readonly franjaService: FranjaHorariaService;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
    this.sedeRepo = new SedeConfigRepository(this.db);
    this.citaRepo = new CitaRepository(this.db);
    this.bloqueoRepo = new BloqueoVialRepository(this.db);
    this.franjaService = new FranjaHorariaService(new FranjaHorariaRepository(this.db));
  }

  /**
   * Evento Reprogramación: valida turno operativo y disponibilidad completa (incluyendo ±20 min en domicilio),
   * actualiza la cita y recalcula sus dos bloqueos viales dentro de una transacción ACID sin dejar residuales.
   */
  public reprogramarCitaConSincronizacion(
    idCita: number,
    nuevaFecha: string,
    nuevaHoraInicio: string,
    nuevaHoraFin: string
  ): ReprogramacionResult {
    const existing = this.citaRepo.findById(idCita);
    if (!existing) {
      throw new CitaNotFoundError(`No existe ninguna cita con ID ${idCita}`);
    }
    if (existing.estado_cita === 'CANCELADA') {
      throw new CitaValidationError(
        `La cita ${idCita} está cancelada y no puede reprogramarse`
      );
    }

    const franja = this.franjaService.validarHorarioOperativo(
      nuevaFecha,
      nuevaHoraInicio,
      nuevaHoraFin
    );

    const sede = this.sedeRepo.findActive();
    const margenMinutos = sede?.margen_minutos ?? 20;
    const esDomicilio = existing.es_domicilio === 1;

    const prevStart = esDomicilio
      ? shiftTimeMinutes(nuevaHoraInicio, -margenMinutos)
      : nuevaHoraInicio;
    const postEnd = esDomicilio ? shiftTimeMinutes(nuevaHoraFin, margenMinutos) : nuevaHoraFin;

    const franjaAnterior = `${existing.fecha_cita} ${existing.hora_inicio}-${existing.hora_fin}`;

    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const colisionesCitas = this.citaRepo.countOverlappingSlots(
        nuevaFecha,
        prevStart,
        postEnd,
        idCita
      );
      if (colisionesCitas > 0) {
        throw new CitaConflictError(
          `El nuevo intervalo ${prevStart}-${postEnd} del ${nuevaFecha} colisiona con otra cita`
        );
      }

      const colisionesBloqueos = this.bloqueoRepo.countOverlappingBlocks(
        nuevaFecha,
        prevStart,
        postEnd,
        idCita
      );
      if (colisionesBloqueos > 0) {
        throw new CitaConflictError(
          `El nuevo intervalo ${prevStart}-${postEnd} del ${nuevaFecha} colisiona con otro bloqueo vial`
        );
      }

      const updatedCita = this.citaRepo.update(idCita, {
        id_franja: franja.id_franja ?? null,
        fecha_cita: nuevaFecha,
        hora_inicio: nuevaHoraInicio,
        hora_fin: nuevaHoraFin,
      });

      this.bloqueoRepo.deleteByCitaId(idCita);

      const bloqueos: BloqueoVial[] = [];
      if (esDomicilio) {
        const previo = this.bloqueoRepo.create({
          id_cita: idCita,
          tipo_bloqueo: 'PREVIO_20MIN',
          fecha_bloqueo: nuevaFecha,
          hora_inicio: prevStart,
          hora_fin: nuevaHoraInicio,
          motivo: `Margen vial previo reprogramado (${margenMinutos} min · P01)`,
        });
        const posterior = this.bloqueoRepo.create({
          id_cita: idCita,
          tipo_bloqueo: 'POSTERIOR_20MIN',
          fecha_bloqueo: nuevaFecha,
          hora_inicio: nuevaHoraFin,
          hora_fin: postEnd,
          motivo: `Margen vial posterior reprogramado (${margenMinutos} min · P01)`,
        });
        bloqueos.push(previo, posterior);
      }

      this.db.exec('COMMIT;');
      return {
        cita: updatedCita,
        bloqueos,
        franjaTotalLiberadaAnterior: franjaAnterior,
      };
    } catch (error) {
      try {
        this.db.exec('ROLLBACK;');
      } catch {
        // Ignorar si no hay transacción abierta
      }
      throw error;
    }
  }

  /**
   * Evento Cancelación: marca la cita como CANCELADA y elimina los bloqueos viales asociados,
   * liberando de inmediato tanto la duración de la cita como los 40 minutos viales (ej. 2h 40m).
   */
  public cancelarCitaConLiberacion(idCita: number): CancelacionP01Result {
    const existing = this.citaRepo.findById(idCita);
    if (!existing) {
      throw new CitaNotFoundError(`No existe ninguna cita con ID ${idCita}`);
    }

    const citaMinutos = timeToMinutes(existing.hora_fin) - timeToMinutes(existing.hora_inicio);

    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const bloqueosPrevios = this.bloqueoRepo.findByCitaId(idCita);
      const bloqueosMinutos = bloqueosPrevios.reduce(
        (acc, b) => acc + (timeToMinutes(b.hora_fin) - timeToMinutes(b.hora_inicio)),
        0
      );

      this.citaRepo.softCancel(idCita);
      const bloqueosEliminados = this.bloqueoRepo.deleteByCitaId(idCita);

      this.db.exec('COMMIT;');
      return {
        cancelledId: idCita,
        bloqueosEliminados,
        minutosTotalesLiberados: citaMinutos + bloqueosMinutos,
      };
    } catch (error) {
      try {
        this.db.exec('ROLLBACK;');
      } catch {
        // Ignorar si no hay transacción abierta
      }
      throw error;
    }
  }
}
