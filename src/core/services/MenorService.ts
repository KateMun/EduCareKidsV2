import type {
  CreateMenorDTO,
  Menor,
  MenorConEdad,
  MenorFilterOptions,
  UpdateMenorDTO,
} from '../domain/entities/Menor.ts';
import type { IAlergenoRepository } from '../domain/repositories/IAlergenoRepository.ts';
import type { IFamiliaRepository } from '../domain/repositories/IFamiliaRepository.ts';
import type { IMenorRepository } from '../domain/repositories/IMenorRepository.ts';
import { FamiliaNotFoundError } from './FamiliaService.ts';
import { calculateChildAge } from './ageCalculator.ts';

export class MenorNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MenorNotFoundError';
  }
}

export class MenorValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MenorValidationError';
  }
}

/**
 * Servicio de dominio para el mantenimiento CRUD 02 de fichas de menores (M01).
 * Verifica la existencia de la familia titular (FK) y enriquece cada lectura con el cálculo dinámico de edad.
 */
export class MenorService {
  private readonly menorRepo: IMenorRepository;
  private readonly familiaRepo: IFamiliaRepository;
  private readonly alergenoRepo?: IAlergenoRepository;

  constructor(
    menorRepo: IMenorRepository,
    familiaRepo: IFamiliaRepository,
    alergenoRepo?: IAlergenoRepository
  ) {
    this.menorRepo = menorRepo;
    this.familiaRepo = familiaRepo;
    this.alergenoRepo = alergenoRepo;
  }

  /**
   * CREATE: Registra un menor vinculado a una familia titular activa.
   */
  public crearMenor(data: CreateMenorDTO, referenceDate: Date | string = new Date()): MenorConEdad {
    this.validarDatos(data, true, referenceDate);
    this.validarFamiliaActiva(data.id_familia);

    const created = this.menorRepo.create(data);
    return this.enrichWithAge(created, referenceDate);
  }

  /**
   * READ: Obtiene la ficha de un menor con su edad y franja etaria calculadas al vuelo.
   */
  public obtenerPorId(id: number, referenceDate: Date | string = new Date()): MenorConEdad {
    const menor = this.menorRepo.findById(id);
    if (!menor) {
      throw new MenorNotFoundError(`No existe ningún menor con ID ${id}`);
    }
    return this.enrichWithAge(menor, referenceDate);
  }

  /**
   * READ: Lista menores aplicando filtros y paginación, enriquecidos dinámicamente con la edad.
   */
  public listarMenores(
    options: MenorFilterOptions = {},
    referenceDate: Date | string = new Date()
  ): { items: MenorConEdad[]; total: number } {
    const items = this.menorRepo
      .findAll(options)
      .map((menor) => this.enrichWithAge(menor, referenceDate));
    const total = this.menorRepo.count({
      id_familia: options.id_familia,
      activo: options.activo,
      query: options.query,
    });
    return { items, total };
  }

  /**
   * READ: Lista los menores vinculados a una familia verificando primero que la familia exista.
   */
  public listarPorFamilia(
    idFamilia: number,
    activo: number | 'all' = 1,
    referenceDate: Date | string = new Date()
  ): MenorConEdad[] {
    const familia = this.familiaRepo.findById(idFamilia);
    if (!familia) {
      throw new FamiliaNotFoundError(`No existe ninguna familia con ID ${idFamilia}`);
    }

    return this.menorRepo
      .findByFamiliaId(idFamilia, activo)
      .map((menor) => this.enrichWithAge(menor, referenceDate));
  }

  /**
   * UPDATE: Actualiza datos filiatorios, fecha de nacimiento u observaciones de un menor.
   */
  public actualizarMenor(
    id: number,
    data: UpdateMenorDTO,
    referenceDate: Date | string = new Date()
  ): MenorConEdad {
    this.obtenerPorId(id, referenceDate);
    this.validarDatos(data, false, referenceDate);

    if (data.id_familia !== undefined) {
      this.validarFamiliaActiva(data.id_familia);
    }

    const updated = this.menorRepo.update(id, data);
    return this.enrichWithAge(updated, referenceDate);
  }

  /**
   * DELETE: Baja lógica (`activo = 0`) preservando el histórico de citas y facturación,
   * y archivando de forma coherente los alérgenos activos asociados al menor.
   */
  public darDeBaja(id: number): boolean {
    this.obtenerPorId(id);
    const deleted = this.menorRepo.softDelete(id);
    if (deleted && this.alergenoRepo) {
      this.alergenoRepo.softDeleteByMenorId(id);
    }
    return deleted;
  }

  private enrichWithAge(menor: Menor, referenceDate: Date | string): MenorConEdad {
    return {
      ...menor,
      edad: calculateChildAge(menor.fecha_nacimiento, referenceDate),
    };
  }

  private validarFamiliaActiva(idFamilia: number): void {
    if (!Number.isInteger(idFamilia) || idFamilia <= 0) {
      throw new MenorValidationError(`ID de familia inválido: ${idFamilia}`);
    }
    const familia = this.familiaRepo.findById(idFamilia);
    if (!familia) {
      throw new FamiliaNotFoundError(
        `No existe ninguna familia titular con ID ${idFamilia} para vincular al menor`
      );
    }
    if (familia.activo !== 1) {
      throw new MenorValidationError(
        `La familia titular ${idFamilia} está dada de baja; no se pueden asignar menores activos`
      );
    }
  }

  private validarDatos(
    data: UpdateMenorDTO,
    isCreate: boolean,
    referenceDate: Date | string
  ): void {
    if (isCreate && (data.id_familia === undefined || data.id_familia === null)) {
      throw new MenorValidationError('El identificador de familia titular (id_familia) es obligatorio');
    }

    const requiredTextFields: Array<[keyof Pick<CreateMenorDTO, 'nombre' | 'apellidos' | 'fecha_nacimiento'>, string]> = [
      ['nombre', 'El nombre del menor'],
      ['apellidos', 'Los apellidos del menor'],
      ['fecha_nacimiento', 'La fecha de nacimiento'],
    ];

    for (const [field, label] of requiredTextFields) {
      const val = data[field];
      if (isCreate && (typeof val !== 'string' || val.trim().length === 0)) {
        throw new MenorValidationError(`${label} es obligatorio`);
      }
      if (val !== undefined && (typeof val !== 'string' || val.trim().length === 0)) {
        throw new MenorValidationError(`${label} no puede estar vacío`);
      }
    }

    if (data.fecha_nacimiento !== undefined) {
      try {
        calculateChildAge(data.fecha_nacimiento.trim(), referenceDate);
      } catch (err) {
        throw new MenorValidationError(
          err instanceof Error ? err.message : 'Fecha de nacimiento inválida'
        );
      }
    }

    if (data.activo !== undefined && data.activo !== 0 && data.activo !== 1) {
      throw new MenorValidationError(`Estado activo inválido (${data.activo}): debe ser 0 o 1`);
    }
  }
}
