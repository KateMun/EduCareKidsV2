import {
  GRAVEDAD_ALERGENO_VALUES,
  type AlergenoFilterOptions,
  type AlergenoMenor,
  type CreateAlergenoDTO,
  type GravedadAlergeno,
  type UpdateAlergenoDTO,
} from '../domain/entities/Alergeno.ts';
import type { IAlergenoRepository } from '../domain/repositories/IAlergenoRepository.ts';
import type { IMenorRepository } from '../domain/repositories/IMenorRepository.ts';
import { MenorNotFoundError, MenorValidationError } from './MenorService.ts';

export class AlergenoNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AlergenoNotFoundError';
  }
}

export class AlergenoValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AlergenoValidationError';
  }
}

export class AlergenoConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AlergenoConflictError';
  }
}

/**
 * Servicio de dominio para el mantenimiento CRUD 03 de alérgenos y pautas médicas (M01).
 */
export class AlergenoService {
  private readonly alergenoRepo: IAlergenoRepository;
  private readonly menorRepo: IMenorRepository;

  constructor(alergenoRepo: IAlergenoRepository, menorRepo: IMenorRepository) {
    this.alergenoRepo = alergenoRepo;
    this.menorRepo = menorRepo;
  }

  /**
   * CREATE: Registra un alérgeno o intolerancia vinculado a un menor activo.
   */
  public crearAlergeno(data: CreateAlergenoDTO): AlergenoMenor {
    this.validarMenorActivo(data.id_menor);
    const normalized = this.validarDatos(data, true);

    const existingActivos = this.alergenoRepo.findByMenorId(data.id_menor, 1);
    const duplicate = existingActivos.find(
      (item) => item.tipo_alergeno.toLowerCase() === data.tipo_alergeno.trim().toLowerCase()
    );
    if (duplicate) {
      throw new AlergenoConflictError(
        `El menor ya tiene un registro activo para el alérgeno "${data.tipo_alergeno.trim()}"`
      );
    }

    return this.alergenoRepo.create({
      ...data,
      gravedad: normalized.gravedad ?? data.gravedad,
    });
  }

  /**
   * READ: Obtiene un alérgeno por ID.
   */
  public obtenerPorId(id: number): AlergenoMenor {
    const alergeno = this.alergenoRepo.findById(id);
    if (!alergeno) {
      throw new AlergenoNotFoundError(`No existe ningún alérgeno con ID ${id}`);
    }
    return alergeno;
  }

  /**
   * READ: Lista todos los alérgenos de un menor verificando que el menor exista.
   */
  public listarPorMenor(idMenor: number, activo: number | 'all' = 1): AlergenoMenor[] {
    const menor = this.menorRepo.findById(idMenor);
    if (!menor) {
      throw new MenorNotFoundError(`No existe ningún menor con ID ${idMenor}`);
    }
    return this.alergenoRepo.findByMenorId(idMenor, activo);
  }

  /**
   * READ: Lista alérgenos filtrados por menor, gravedad o estado.
   */
  public listarAlergenos(options: AlergenoFilterOptions = {}): AlergenoMenor[] {
    return this.alergenoRepo.findAll(options);
  }

  /**
   * UPDATE: Actualiza tipo, gravedad, pauta médica o medicación de urgencia.
   */
  public actualizarAlergeno(id: number, data: UpdateAlergenoDTO): AlergenoMenor {
    const existing = this.obtenerPorId(id);
    const effectiveData: UpdateAlergenoDTO = {
      ...data,
      gravedad: data.gravedad ?? existing.gravedad,
      pauta_medica:
        data.pauta_medica !== undefined ? data.pauta_medica : existing.pauta_medica,
      medicacion_urgencia:
        data.medicacion_urgencia !== undefined
          ? data.medicacion_urgencia
          : existing.medicacion_urgencia,
    };

    const normalized = this.validarDatos(effectiveData, false);

    if (data.tipo_alergeno !== undefined) {
      const activos = this.alergenoRepo.findByMenorId(existing.id_menor, 1);
      const duplicate = activos.find(
        (item) =>
          item.id_alergeno !== id &&
          item.tipo_alergeno.toLowerCase() === data.tipo_alergeno!.trim().toLowerCase()
      );
      if (duplicate) {
        throw new AlergenoConflictError(
          `El menor ya tiene otro registro activo para el alérgeno "${data.tipo_alergeno.trim()}"`
        );
      }
    }

    return this.alergenoRepo.update(id, {
      ...data,
      ...(normalized.gravedad ? { gravedad: normalized.gravedad } : {}),
    });
  }

  /**
   * DELETE: Baja lógica de un registro clínico (`activo = 0`).
   */
  public darDeBaja(id: number): boolean {
    this.obtenerPorId(id);
    return this.alergenoRepo.softDelete(id);
  }

  /**
   * Archiva todos los alérgenos activos de un menor cuando éste causa baja lógica.
   */
  public archivarPorMenor(idMenor: number): number {
    return this.alergenoRepo.softDeleteByMenorId(idMenor);
  }

  private validarMenorActivo(idMenor: number): void {
    if (!Number.isInteger(idMenor) || idMenor <= 0) {
      throw new MenorValidationError(`ID de menor inválido: ${idMenor}`);
    }
    const menor = this.menorRepo.findById(idMenor);
    if (!menor) {
      throw new MenorNotFoundError(
        `No existe ningún menor con ID ${idMenor} para asociar el alérgeno`
      );
    }
    if (menor.activo !== 1) {
      throw new AlergenoValidationError(
        `El menor ${idMenor} está dado de baja; no se pueden añadir alérgenos activos`
      );
    }
  }

  private validarDatos(
    data: UpdateAlergenoDTO & { id_menor?: number },
    isCreate: boolean
  ): { gravedad?: GravedadAlergeno } {
    if (isCreate && (data.id_menor === undefined || data.id_menor === null)) {
      throw new AlergenoValidationError('El identificador del menor (id_menor) es obligatorio');
    }

    if (isCreate && (typeof data.tipo_alergeno !== 'string' || data.tipo_alergeno.trim().length === 0)) {
      throw new AlergenoValidationError('El tipo de alérgeno es obligatorio');
    }
    if (
      data.tipo_alergeno !== undefined &&
      (typeof data.tipo_alergeno !== 'string' || data.tipo_alergeno.trim().length === 0)
    ) {
      throw new AlergenoValidationError('El tipo de alérgeno no puede estar vacío');
    }

    let normalizedGravedad: GravedadAlergeno | undefined;
    if (isCreate && (typeof data.gravedad !== 'string' || data.gravedad.trim().length === 0)) {
      throw new AlergenoValidationError('La gravedad del alérgeno es obligatoria');
    }
    if (data.gravedad !== undefined) {
      const upper = String(data.gravedad).trim().toUpperCase() as GravedadAlergeno;
      if (!GRAVEDAD_ALERGENO_VALUES.includes(upper)) {
        throw new AlergenoValidationError(
          `Gravedad inválida "${data.gravedad}". Valores permitidos: ${GRAVEDAD_ALERGENO_VALUES.join(', ')}`
        );
      }
      normalizedGravedad = upper;
    }

    if (isCreate && (typeof data.pauta_medica !== 'string' || data.pauta_medica.trim().length === 0)) {
      throw new AlergenoValidationError('La pauta médica es obligatoria');
    }
    if (
      data.pauta_medica !== undefined &&
      (typeof data.pauta_medica !== 'string' || data.pauta_medica.trim().length === 0)
    ) {
      throw new AlergenoValidationError('La pauta médica no puede estar vacía');
    }

    if (normalizedGravedad === 'ANAFILACTICA') {
      const hasMedicacion =
        typeof data.medicacion_urgencia === 'string' && data.medicacion_urgencia.trim().length > 0;
      if (!hasMedicacion) {
        throw new AlergenoValidationError(
          'La medicación de urgencia es obligatoria para alergias de gravedad ANAFILACTICA'
        );
      }
    }

    if (data.activo !== undefined && data.activo !== 0 && data.activo !== 1) {
      throw new AlergenoValidationError(`Estado activo inválido (${data.activo}): debe ser 0 o 1`);
    }

    return { gravedad: normalizedGravedad };
  }
}
