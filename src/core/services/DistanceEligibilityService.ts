import type { Familia } from '../domain/entities/Familia.ts';
import type { ISedeConfigRepository } from '../domain/repositories/ISedeConfigRepository.ts';

const DEFAULT_MAX_RADIUS_KM = 25.0;

export const MODALIDADES_PRESENCIALES = ['CUIDADO_CENTRO', 'NINERA_DOMICILIO', 'CLASES_PRESENCIALES'] as const;
export const MODALIDADES_REMOTAS = ['CLASES_ONLINE', 'TUTORIA_ASINCRONA'] as const;

export interface DistanceEligibilityResult {
  apto_presencial: boolean;
  distancia_km: number;
  radio_max_km: number;
  modalidades_permitidas: string[];
  modalidades_bloqueadas: string[];
  mensaje: string;
}

export interface FamiliaConElegibilidad extends Familia {
  elegibilidad: DistanceEligibilityResult;
}

/**
 * Servicio de dominio desacoplado que evalúa la elegibilidad territorial de una familia
 * contrastando su distancia_sede_km contra el radio activo de configuracion_sede (CRUD 15).
 */
export class DistanceEligibilityService {
  private readonly sedeRepo: ISedeConfigRepository;

  constructor(sedeRepo: ISedeConfigRepository) {
    this.sedeRepo = sedeRepo;
  }

  /**
   * Obtiene el radio máximo autorizado desde la configuración de sede activa (25 km por defecto).
   */
  public obtenerRadioMaximoKm(): number {
    const sedeActiva = this.sedeRepo.findActive();
    return sedeActiva ? sedeActiva.radio_max_km : DEFAULT_MAX_RADIUS_KM;
  }

  /**
   * Evalúa si una distancia kilométrica dada permite contratar servicios presenciales.
   */
  public evaluarDistancia(distanciaKm: number): DistanceEligibilityResult {
    if (!Number.isFinite(distanciaKm) || distanciaKm < 0) {
      throw new Error(`Distancia inválida (${distanciaKm} km): debe ser un número mayor o igual a 0`);
    }

    const radioMaxKm = this.obtenerRadioMaximoKm();
    const aptoPresencial = distanciaKm <= radioMaxKm;

    if (aptoPresencial) {
      return {
        apto_presencial: true,
        distancia_km: distanciaKm,
        radio_max_km: radioMaxKm,
        modalidades_permitidas: [...MODALIDADES_PRESENCIALES, ...MODALIDADES_REMOTAS],
        modalidades_bloqueadas: [],
        mensaje: `Domicilio a ${distanciaKm} km (<= ${radioMaxKm} km): habilitado para todas las modalidades presenciales, online y asíncronas.`,
      };
    }

    return {
      apto_presencial: false,
      distancia_km: distanciaKm,
      radio_max_km: radioMaxKm,
      modalidades_permitidas: [...MODALIDADES_REMOTAS],
      modalidades_bloqueadas: [...MODALIDADES_PRESENCIALES],
      mensaje: `Domicilio a ${distanciaKm} km supera el radio máximo presencial de ${radioMaxKm} km: cuenta restringida exclusivamente a servicios online y tutoría asíncrona.`,
    };
  }

  /**
   * Evalúa la elegibilidad territorial de una ficha familiar y la adjunta como campo enriquecido.
   */
  public enriquecerFamilia(familia: Familia): FamiliaConElegibilidad {
    return {
      ...familia,
      elegibilidad: this.evaluarDistancia(familia.distancia_sede_km),
    };
  }
}
