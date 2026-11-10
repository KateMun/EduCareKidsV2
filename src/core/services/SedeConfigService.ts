import type {
  CreateSedeConfigDTO,
  SedeConfig,
  UpdateSedeConfigDTO,
} from '../domain/entities/SedeConfig.ts';
import type { ISedeConfigRepository } from '../domain/repositories/ISedeConfigRepository.ts';

const MAX_RADIUS_KM = 25.0;

/**
 * Servicio de dominio para la gestión de configuración de sede central (M07 - CRUD 15).
 */
export class SedeConfigService {
  private readonly sedeRepo: ISedeConfigRepository;

  constructor(sedeRepo: ISedeConfigRepository) {
    this.sedeRepo = sedeRepo;
  }

  /**
   * CREATE: Registra una nueva configuración de sede validando radio (0..25 km) y margen (>= 0 min).
   * Si se crea como activa, da de baja lógica la configuración activa previa para evitar ambigüedades.
   */
  public crearSede(data: CreateSedeConfigDTO): SedeConfig {
    this.validarParametros(data, true);

    if (data.activo === undefined || data.activo === 1) {
      const activeCurrent = this.sedeRepo.findActive();
      if (activeCurrent?.id_sede) {
        this.sedeRepo.softDelete(activeCurrent.id_sede);
      }
    }

    return this.sedeRepo.create(data);
  }

  /**
   * READ: Retorna la configuración de sede activa en el centro.
   */
  public obtenerConfiguracionActiva(): SedeConfig {
    const active = this.sedeRepo.findActive();
    if (!active) {
      throw new Error('No se encontró ninguna configuración de sede activa en el sistema');
    }
    return active;
  }

  /**
   * READ: Busca una configuración por su identificador único.
   */
  public obtenerPorId(id: number): SedeConfig {
    const sede = this.sedeRepo.findById(id);
    if (!sede) {
      throw new Error(`No existe configuración de sede con ID ${id}`);
    }
    return sede;
  }

  /**
   * READ: Lista todas las configuraciones registradas (activas e históricas).
   */
  public listarTodas(): SedeConfig[] {
    return this.sedeRepo.findAll();
  }

  /**
   * UPDATE: Actualiza los parámetros de una sede existente validando reglas de negocio.
   */
  public actualizarConfiguracion(id: number, data: UpdateSedeConfigDTO): SedeConfig {
    this.validarParametros(data, false);
    return this.sedeRepo.update(id, data);
  }

  /**
   * DELETE: Baja lógica (activo = 0) preservando el histórico de configuraciones.
   */
  public darDeBaja(id: number): boolean {
    const success = this.sedeRepo.softDelete(id);
    if (!success) {
      throw new Error(`No se pudo dar de baja la sede con ID ${id} (no encontrada)`);
    }
    return true;
  }

  private validarParametros(data: UpdateSedeConfigDTO, isCreate: boolean): void {
    if (isCreate && (!data.nombre_sede || data.nombre_sede.trim().length === 0)) {
      throw new Error('El nombre de la sede es obligatorio');
    }
    if (isCreate && (!data.direccion || data.direccion.trim().length === 0)) {
      throw new Error('La dirección de la sede es obligatoria');
    }
    if (data.nombre_sede !== undefined && data.nombre_sede.trim().length === 0) {
      throw new Error('El nombre de la sede no puede estar vacío');
    }
    if (data.direccion !== undefined && data.direccion.trim().length === 0) {
      throw new Error('La dirección de la sede no puede estar vacía');
    }
    if (data.radio_max_km !== undefined) {
      if (!Number.isFinite(data.radio_max_km) || data.radio_max_km <= 0 || data.radio_max_km > MAX_RADIUS_KM) {
        throw new Error(
          `Radio de cobertura inválido (${data.radio_max_km} km): debe ser mayor a 0 km y <= ${MAX_RADIUS_KM} km`
        );
      }
    }
    if (data.margen_minutos !== undefined) {
      if (!Number.isFinite(data.margen_minutos) || data.margen_minutos < 0) {
        throw new Error(`Margen vial inválido (${data.margen_minutos} min): no puede ser negativo`);
      }
    }
    if (data.activo !== undefined && data.activo !== 0 && data.activo !== 1) {
      throw new Error(`Estado activo inválido (${data.activo}): debe ser 0 o 1`);
    }
  }
}
