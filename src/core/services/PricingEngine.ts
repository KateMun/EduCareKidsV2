import type { Servicio } from '../domain/entities/Servicio.ts';
import type { TarifaEdad } from '../domain/entities/TarifaEdad.ts';
import type { IMenorRepository } from '../domain/repositories/IMenorRepository.ts';
import type { IServicioRepository } from '../domain/repositories/IServicioRepository.ts';
import type { ITarifaEdadRepository } from '../domain/repositories/ITarifaEdadRepository.ts';
import { MenorNotFoundError } from './MenorService.ts';
import { ServicioNotFoundError } from './ServicioService.ts';
import { calculateChildAge, type FranjaEtaria } from './ageCalculator.ts';

export class PricingValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PricingValidationError';
  }
}

export interface HourlyRateBreakdown {
  precioBaseHora: number;
  porcentajeRecargo: number;
  importeRecargoHora: number;
  precioFinalHora: number;
  duracionHoras: number;
  importeTotal: number;
}

export interface PricingQuoteResult extends HourlyRateBreakdown {
  servicio: Servicio;
  edadMeses: number;
  etiquetaEdad: string;
  franja: FranjaEtaria;
  etiquetaTarifa: string;
  tarifaAplicada: TarifaEdad | null;
  origenTarifa: 'REGLA_BD' | 'DEFECTO_EDAD';
}

/**
 * Calcula tarifas dinámicas operando en céntimos enteros para eliminar imprecisiones IEEE 754.
 * Fórmula oficial: T_final = T_base * (1 + R_% / 100)
 */
export function computeDynamicHourlyRate(
  precioBaseHora: number,
  porcentajeRecargo: number,
  duracionHoras = 1
): HourlyRateBreakdown {
  if (!Number.isFinite(precioBaseHora) || precioBaseHora < 0) {
    throw new PricingValidationError(`Precio base por hora inválido: ${precioBaseHora}`);
  }
  if (!Number.isFinite(porcentajeRecargo) || porcentajeRecargo < 0 || porcentajeRecargo > 100) {
    throw new PricingValidationError(`Porcentaje de recargo inválido: ${porcentajeRecargo}`);
  }
  if (!Number.isFinite(duracionHoras) || duracionHoras <= 0) {
    throw new PricingValidationError(`Duración en horas inválida: ${duracionHoras}`);
  }

  const baseCents = Math.round(precioBaseHora * 100);
  const finalHourlyCents = Math.round(baseCents * (100 + porcentajeRecargo) / 100);
  const recargoHourlyCents = finalHourlyCents - baseCents;
  const totalCents = Math.round(finalHourlyCents * duracionHoras);

  return {
    precioBaseHora: baseCents / 100,
    porcentajeRecargo,
    importeRecargoHora: recargoHourlyCents / 100,
    precioFinalHora: finalHourlyCents / 100,
    duracionHoras,
    importeTotal: totalCents / 100,
  };
}

function defaultFranjaForMonths(edadMeses: number): {
  franja: FranjaEtaria;
  recargoPorcentaje: 30 | 15 | 0;
  etiquetaTarifa: string;
} {
  if (edadMeses <= 24) {
    return {
      franja: 'LACTANTE_0_2',
      recargoPorcentaje: 30,
      etiquetaTarifa: 'Lactante (0-2 años) · Por defecto +30%',
    };
  }
  if (edadMeses <= 60) {
    return {
      franja: 'INFANTIL_3_5',
      recargoPorcentaje: 15,
      etiquetaTarifa: 'Infantil (3-5 años) · Por defecto +15%',
    };
  }
  return {
    franja: 'ESCOLAR_MAYOR_5',
    recargoPorcentaje: 0,
    etiquetaTarifa: 'Escolar (>5 años) · Tarifa estándar 0%',
  };
}

/**
 * Motor de cálculo tarifario en capa de dominio que combina CRUD 04 (`servicios`),
 * CRUD 05 (`tarifas_edad`) y cálculo dinámico de edad de M01 (`calculateChildAge`).
 */
export class PricingCalculationEngine {
  private readonly servicioRepo: IServicioRepository;
  private readonly tarifaRepo: ITarifaEdadRepository;
  private readonly menorRepo?: IMenorRepository;

  constructor(
    servicioRepo: IServicioRepository,
    tarifaRepo: ITarifaEdadRepository,
    menorRepo?: IMenorRepository
  ) {
    this.servicioRepo = servicioRepo;
    this.tarifaRepo = tarifaRepo;
    this.menorRepo = menorRepo;
  }

  /**
   * Cotiza un servicio a partir del identificador del menor en BD (`menores`).
   */
  public cotizarParaMenor(params: {
    id_servicio: number;
    id_menor: number;
    referenceDate?: Date | string;
    duracionHoras?: number;
  }): PricingQuoteResult {
    if (!this.menorRepo) {
      throw new PricingValidationError('El motor no dispone de repositorio de menores configurado');
    }

    const menor = this.menorRepo.findById(params.id_menor);
    if (!menor) {
      throw new MenorNotFoundError(`No existe ningún menor con ID ${params.id_menor}`);
    }
    if (menor.activo !== 1) {
      throw new PricingValidationError(
        `El menor ${params.id_menor} está dado de baja; no es posible cotizar servicios activos`
      );
    }

    return this.cotizarPorFechaNacimiento({
      id_servicio: params.id_servicio,
      fecha_nacimiento: menor.fecha_nacimiento,
      referenceDate: params.referenceDate,
      duracionHoras: params.duracionHoras,
    });
  }

  /**
   * Cotiza un servicio calculando dinámicamente la edad exacta a partir de la fecha de nacimiento.
   */
  public cotizarPorFechaNacimiento(params: {
    id_servicio: number;
    fecha_nacimiento: string;
    referenceDate?: Date | string;
    duracionHoras?: number;
  }): PricingQuoteResult {
    const edad = calculateChildAge(params.fecha_nacimiento, params.referenceDate);
    return this.cotizarInterno({
      id_servicio: params.id_servicio,
      edadMeses: edad.totalMonths,
      etiquetaEdad: edad.etiquetaEdad,
      franja: edad.franja,
      duracionHoras: params.duracionHoras,
    });
  }

  /**
   * Cotiza un servicio directamente desde una edad en meses (útil para simuladores interactivos).
   */
  public cotizarPorEdadMeses(params: {
    id_servicio: number;
    edadMeses: number;
    duracionHoras?: number;
  }): PricingQuoteResult {
    if (!Number.isInteger(params.edadMeses) || params.edadMeses < 0) {
      throw new PricingValidationError(`Edad en meses inválida: ${params.edadMeses}`);
    }

    const years = Math.floor(params.edadMeses / 12);
    const months = params.edadMeses % 12;
    const etiquetaEdad =
      years === 0
        ? `${months} ${months === 1 ? 'mes' : 'meses'}`
        : months === 0
          ? `${years} ${years === 1 ? 'año' : 'años'}`
          : `${years} ${years === 1 ? 'año' : 'años'} y ${months} ${months === 1 ? 'mes' : 'meses'}`;

    const fallback = defaultFranjaForMonths(params.edadMeses);

    return this.cotizarInterno({
      id_servicio: params.id_servicio,
      edadMeses: params.edadMeses,
      etiquetaEdad,
      franja: fallback.franja,
      duracionHoras: params.duracionHoras,
    });
  }

  private cotizarInterno(params: {
    id_servicio: number;
    edadMeses: number;
    etiquetaEdad: string;
    franja: FranjaEtaria;
    duracionHoras?: number;
  }): PricingQuoteResult {
    const servicio = this.servicioRepo.findById(params.id_servicio);
    if (!servicio) {
      throw new ServicioNotFoundError(`No existe ningún servicio con ID ${params.id_servicio}`);
    }
    if (servicio.activo !== 1) {
      throw new PricingValidationError(
        `El servicio ${servicio.codigo_servicio} está inactivo y no admite nuevas cotizaciones`
      );
    }

    const tarifaBd = this.tarifaRepo.findMatchingTariff(params.id_servicio, params.edadMeses);
    const fallback = defaultFranjaForMonths(params.edadMeses);

    const porcentajeRecargo = tarifaBd ? tarifaBd.porcentaje_recargo : fallback.recargoPorcentaje;
    const etiquetaTarifa = tarifaBd ? tarifaBd.etiqueta_rango : fallback.etiquetaTarifa;
    const breakdown = computeDynamicHourlyRate(
      servicio.precio_base_hora,
      porcentajeRecargo,
      params.duracionHoras ?? 1
    );

    return {
      ...breakdown,
      servicio,
      edadMeses: params.edadMeses,
      etiquetaEdad: params.etiquetaEdad,
      franja: params.franja,
      etiquetaTarifa,
      tarifaAplicada: tarifaBd,
      origenTarifa: tarifaBd ? 'REGLA_BD' : 'DEFECTO_EDAD',
    };
  }
}
