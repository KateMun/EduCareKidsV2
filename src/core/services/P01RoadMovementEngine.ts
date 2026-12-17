import { DatabaseSync } from 'node:sqlite';
import type { BloqueoVial } from '../domain/entities/BloqueoVial.ts';
import type { Cita } from '../domain/entities/Cita.ts';
import { roundCurrency } from '../domain/entities/Servicio.ts';
import type { ZonaDesplazamiento } from '../domain/entities/ZonaDesplazamiento.ts';
import { DatabaseConnection } from '../../infrastructure/database/connection.ts';
import { BloqueoVialRepository } from '../../infrastructure/repositories/BloqueoVialRepository.ts';
import { CitaRepository } from '../../infrastructure/repositories/CitaRepository.ts';
import { FamiliaRepository } from '../../infrastructure/repositories/FamiliaRepository.ts';
import { FranjaHorariaRepository } from '../../infrastructure/repositories/FranjaHorariaRepository.ts';
import { MateriaRepository } from '../../infrastructure/repositories/MateriaRepository.ts';
import { MenorRepository } from '../../infrastructure/repositories/MenorRepository.ts';
import { SedeConfigRepository } from '../../infrastructure/repositories/SedeConfigRepository.ts';
import { ServicioRepository } from '../../infrastructure/repositories/ServicioRepository.ts';
import { TarifaEdadRepository } from '../../infrastructure/repositories/TarifaEdadRepository.ts';
import { ZonaDesplazamientoRepository } from '../../infrastructure/repositories/ZonaDesplazamientoRepository.ts';
import { shiftTimeMinutes, timeToMinutes } from './BloqueosVialesService.ts';
import { CitaConflictError, CitaValidationError } from './CitaService.ts';
import { FamiliaNotFoundError } from './FamiliaService.ts';
import { FranjaHorariaService } from './FranjaHorariaService.ts';
import { MenorNotFoundError } from './MenorService.ts';
import { PricingCalculationEngine } from './PricingEngine.ts';
import { ServicioMateriaEligibilityService } from './ServicioMateriaEligibilityService.ts';
import { ServicioNotFoundError } from './ServicioService.ts';
import {
  VirtualMeetingLinkService,
  type VirtualMeetingProvider,
} from './VirtualMeetingLinkService.ts';

export const OUT_OF_SERVICE_RADIUS_ERROR = 'OUT_OF_SERVICE_RADIUS_ERROR';

export class OutOfServiceRadiusError extends Error {
  public readonly code = OUT_OF_SERVICE_RADIUS_ERROR;
  public readonly distanciaKm: number;
  public readonly radioMaxKm: number;

  constructor(distanciaKm: number, radioMaxKm: number) {
    super(
      `${OUT_OF_SERVICE_RADIUS_ERROR}: El domicilio (${distanciaKm} km) supera el radio máximo de cobertura presencial de la sede (${radioMaxKm} km)`
    );
    this.name = 'OutOfServiceRadiusError';
    this.distanciaKm = distanciaKm;
    this.radioMaxKm = radioMaxKm;
  }
}

export interface P01BookingRequest {
  id_familia: number;
  id_menor: number;
  id_servicio: number;
  id_materia?: number | null;
  fecha_cita: string;
  hora_inicio: string;
  hora_fin: string;
  direccion_servicio?: string | null;
  observaciones?: string | null;
  proveedor_virtual?: VirtualMeetingProvider;
  referenceDate?: Date | string;
}

export interface P01BookingResult {
  cita: Cita;
  bloqueos: BloqueoVial[];
  zona: ZonaDesplazamiento | null;
  suplementoDesplazamiento: number;
  precioTotal: number;
  margenMinutosAplicado: number;
  enlaceReunion: string | null;
}

/**
 * Motor Autónomo P01: Valida radio presencial <= 25 km, franja operativa, compatibilidad
 * de materia, tarifa dinámica + suplemento de zona y ejecuta una transacción atómica ACID en SQLite
 * insertando la cita presencial junto a sus dos bloqueos viales de 20 minutos (`PREVIO_20MIN` y `POSTERIOR_20MIN`).
 */
export class P01RoadMovementEngine {
  private readonly db: DatabaseSync;
  private readonly sedeRepo: SedeConfigRepository;
  private readonly familiaRepo: FamiliaRepository;
  private readonly menorRepo: MenorRepository;
  private readonly servicioRepo: ServicioRepository;
  private readonly zonaRepo: ZonaDesplazamientoRepository;
  private readonly citaRepo: CitaRepository;
  private readonly bloqueoRepo: BloqueoVialRepository;
  private readonly franjaService: FranjaHorariaService;
  private readonly compatibilityService: ServicioMateriaEligibilityService;
  private readonly pricingEngine: PricingCalculationEngine;
  private readonly meetingService: VirtualMeetingLinkService;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
    this.sedeRepo = new SedeConfigRepository(this.db);
    this.familiaRepo = new FamiliaRepository(this.db);
    this.menorRepo = new MenorRepository(this.db);
    this.servicioRepo = new ServicioRepository(this.db);
    this.zonaRepo = new ZonaDesplazamientoRepository(this.db);
    this.citaRepo = new CitaRepository(this.db);
    this.bloqueoRepo = new BloqueoVialRepository(this.db);
    this.franjaService = new FranjaHorariaService(new FranjaHorariaRepository(this.db));
    const materiaRepo = new MateriaRepository(this.db);
    this.compatibilityService = new ServicioMateriaEligibilityService(this.servicioRepo, materiaRepo);
    this.pricingEngine = new PricingCalculationEngine(
      this.servicioRepo,
      new TarifaEdadRepository(this.db),
      this.menorRepo
    );
    this.meetingService = new VirtualMeetingLinkService(this.citaRepo, this.servicioRepo);
  }

  public programarReservaConP01(
    input: P01BookingRequest,
    afterInsertCitaHook?: (cita: Cita) => void
  ): P01BookingResult {
    const sede = this.sedeRepo.findActive();
    const radioMaxKm = sede?.radio_max_km ?? 25.0;
    const margenMinutos = sede?.margen_minutos ?? 20;

    const familia = this.familiaRepo.findById(input.id_familia);
    if (!familia) {
      throw new FamiliaNotFoundError(`No existe ninguna familia con ID ${input.id_familia}`);
    }
    if (familia.activo !== 1) {
      throw new CitaValidationError(`La familia ${input.id_familia} está dada de baja`);
    }

    const menor = this.menorRepo.findById(input.id_menor);
    if (!menor) {
      throw new MenorNotFoundError(`No existe ningún menor con ID ${input.id_menor}`);
    }
    if (menor.activo !== 1 || menor.id_familia !== input.id_familia) {
      throw new CitaValidationError(
        `El menor ${input.id_menor} no está activo o no pertenece a la familia ${input.id_familia}`
      );
    }

    const servicio = this.servicioRepo.findById(input.id_servicio);
    if (!servicio) {
      throw new ServicioNotFoundError(`No existe ningún servicio con ID ${input.id_servicio}`);
    }
    if (servicio.activo !== 1) {
      throw new CitaValidationError(`El servicio ${servicio.codigo_servicio} está inactivo`);
    }

    // 1. Validar que el horario solicitado entra dentro de un turno operativo laborable (CRUD 08)
    const franja = this.franjaService.validarHorarioOperativo(
      input.fecha_cita,
      input.hora_inicio,
      input.hora_fin
    );

    // 2. Validar compatibilidad entre modalidad y asignatura (CRUD 04 + 06)
    this.compatibilityService.validarCompatibilidad(input.id_servicio, input.id_materia);

    const duracionHoras = Math.max(
      0.5,
      (timeToMinutes(input.hora_fin) - timeToMinutes(input.hora_inicio)) / 60
    );
    const quote = this.pricingEngine.cotizarParaMenor({
      id_servicio: input.id_servicio,
      id_menor: input.id_menor,
      referenceDate: input.referenceDate,
      duracionHoras,
    });

    const esPresencial = servicio.requiere_desplazamiento === 1;
    let zona: ZonaDesplazamiento | null = null;
    let suplemento = 0;
    let windowStart = input.hora_inicio;
    let windowEnd = input.hora_fin;
    let prevStart = input.hora_inicio;
    let postEnd = input.hora_fin;

    // 3. Paso P01: Si es servicio presencial/domicilio, validar radio <= 25 km y márgenes de 20 min
    if (esPresencial) {
      if (familia.distancia_sede_km > radioMaxKm) {
        throw new OutOfServiceRadiusError(familia.distancia_sede_km, radioMaxKm);
      }

      zona = this.zonaRepo.findMatchingByDistanceKm(familia.distancia_sede_km);
      suplemento = zona?.suplemento_desplazamiento ?? 0;

      prevStart = shiftTimeMinutes(input.hora_inicio, -margenMinutos);
      postEnd = shiftTimeMinutes(input.hora_fin, margenMinutos);
      windowStart = prevStart;
      windowEnd = postEnd;
    }

    const precioTotal = roundCurrency(quote.importeTotal + suplemento);
    const meeting = this.meetingService.generarParaModalidad(
      servicio.codigo_servicio,
      input.proveedor_virtual ?? 'MEET',
      { fecha_cita: input.fecha_cita, hora_inicio: input.hora_inicio }
    );

    // 4. Transacción atómica ACID en SQLite: Cita + 2 Bloqueos Viales (o ROLLBACK completo)
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const colisionesCitas = this.citaRepo.countOverlappingSlots(
        input.fecha_cita,
        windowStart,
        windowEnd
      );
      if (colisionesCitas > 0) {
        throw new CitaConflictError(
          `El intervalo ${windowStart}-${windowEnd} del ${input.fecha_cita} colisiona con una cita existente`
        );
      }

      const colisionesViales = this.bloqueoRepo.countOverlappingBlocks(
        input.fecha_cita,
        windowStart,
        windowEnd
      );
      if (colisionesViales > 0) {
        throw new CitaConflictError(
          `El intervalo ${windowStart}-${windowEnd} del ${input.fecha_cita} colisiona con un bloqueo técnico vial existente`
        );
      }

      const cita = this.citaRepo.create({
        id_familia: input.id_familia,
        id_menor: input.id_menor,
        id_servicio: input.id_servicio,
        id_franja: franja.id_franja ?? null,
        id_materia: input.id_materia ?? null,
        id_zona: zona?.id_zona ?? null,
        fecha_cita: input.fecha_cita,
        hora_inicio: input.hora_inicio,
        hora_fin: input.hora_fin,
        estado_cita: 'CONFIRMADA',
        es_domicilio: esPresencial ? 1 : 0,
        direccion_servicio: esPresencial
          ? (input.direccion_servicio ?? familia.direccion_postal)
          : null,
        enlace_reunion: meeting.enlace_reunion,
        precio_calculado: precioTotal,
        observaciones: input.observaciones ?? null,
      });

      if (afterInsertCitaHook) {
        afterInsertCitaHook(cita);
      }

      const bloqueos: BloqueoVial[] = [];
      if (esPresencial && cita.id_cita) {
        const previo = this.bloqueoRepo.create({
          id_cita: cita.id_cita,
          tipo_bloqueo: 'PREVIO_20MIN',
          fecha_bloqueo: input.fecha_cita,
          hora_inicio: prevStart,
          hora_fin: input.hora_inicio,
          motivo: `Margen vial previo de ${margenMinutos} min (P01 · ${familia.distancia_sede_km} km)`,
        });
        const posterior = this.bloqueoRepo.create({
          id_cita: cita.id_cita,
          tipo_bloqueo: 'POSTERIOR_20MIN',
          fecha_bloqueo: input.fecha_cita,
          hora_inicio: input.hora_fin,
          hora_fin: postEnd,
          motivo: `Margen vial posterior de ${margenMinutos} min (P01 · ${familia.distancia_sede_km} km)`,
        });
        bloqueos.push(previo, posterior);
      }

      this.db.exec('COMMIT;');
      return {
        cita,
        bloqueos,
        zona,
        suplementoDesplazamiento: suplemento,
        precioTotal,
        margenMinutosAplicado: esPresencial ? margenMinutos : 0,
        enlaceReunion: meeting.enlace_reunion,
      };
    } catch (error) {
      try {
        this.db.exec('ROLLBACK;');
      } catch {
        // Ignorar si no hay transacción activa
      }
      throw error;
    }
  }
}
