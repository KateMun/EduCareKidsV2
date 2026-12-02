import {
  DEFAULT_MATERIAS_CATALOGO,
  ETAPAS_EDUCATIVAS_PERMITIDAS,
  type CreateMateriaDTO,
  type EtapaEducativa,
  type Materia,
  type MateriaFilterOptions,
  type UpdateMateriaDTO,
} from '../domain/entities/Materia.ts';
import type { IMateriaRepository } from '../domain/repositories/IMateriaRepository.ts';

export class MateriaNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MateriaNotFoundError';
  }
}

export class MateriaConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MateriaConflictError';
  }
}

export class MateriaValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MateriaValidationError';
  }
}

/**
 * Servicio de dominio para el mantenimiento CRUD 06 de materias escolares (M02).
 */
export class MateriaService {
  private readonly materiaRepo: IMateriaRepository;

  constructor(materiaRepo: IMateriaRepository) {
    this.materiaRepo = materiaRepo;
  }

  /**
   * Inicializa de forma idempotente las materias escolares base (Infantil, Primaria y ESO).
   */
  public inicializarCatalogoBase(): Materia[] {
    const result: Materia[] = [];
    for (const item of DEFAULT_MATERIAS_CATALOGO) {
      const existing = this.materiaRepo.findByCodigo(item.codigo_materia);
      if (existing) {
        result.push(existing);
      } else {
        result.push(this.crearMateria(item));
      }
    }
    return result;
  }

  /**
   * CREATE: Da de alta una asignatura validando código único y etapa escolar permitida.
   */
  public crearMateria(data: CreateMateriaDTO): Materia {
    const normalizedEtapa = this.validarDatos(data, true);

    const existing = this.materiaRepo.findByCodigo(data.codigo_materia);
    if (existing) {
      throw new MateriaConflictError(
        `Ya existe una materia con el código "${data.codigo_materia.trim().toUpperCase()}"`
      );
    }

    return this.materiaRepo.create({
      ...data,
      etapa_educativa: normalizedEtapa ?? data.etapa_educativa,
    });
  }

  /**
   * READ: Obtiene una materia por ID.
   */
  public obtenerPorId(id: number): Materia {
    const materia = this.materiaRepo.findById(id);
    if (!materia) {
      throw new MateriaNotFoundError(`No existe ninguna materia con ID ${id}`);
    }
    return materia;
  }

  /**
   * READ: Obtiene una materia por código único.
   */
  public obtenerPorCodigo(codigoMateria: string): Materia {
    const materia = this.materiaRepo.findByCodigo(codigoMateria);
    if (!materia) {
      throw new MateriaNotFoundError(`No existe ninguna materia con código "${codigoMateria}"`);
    }
    return materia;
  }

  /**
   * READ: Lista asignaturas filtrando por etapa educativa, búsqueda o estado activo.
   */
  public listarMaterias(options: MateriaFilterOptions = {}): {
    items: Materia[];
    total: number;
  } {
    const items = this.materiaRepo.findAll(options);
    const total = this.materiaRepo.count({
      etapa_educativa: options.etapa_educativa,
      activo: options.activo,
      query: options.query,
    });
    return { items, total };
  }

  /**
   * UPDATE: Actualiza temario, nombre o etapa educativa de la materia.
   */
  public actualizarMateria(id: number, data: UpdateMateriaDTO): Materia {
    this.obtenerPorId(id);
    const normalizedEtapa = this.validarDatos(data, false);

    if (data.codigo_materia !== undefined) {
      const existing = this.materiaRepo.findByCodigo(data.codigo_materia);
      if (existing && existing.id_materia !== id) {
        throw new MateriaConflictError(
          `El código "${data.codigo_materia.trim().toUpperCase()}" pertenece a otra materia`
        );
      }
    }

    return this.materiaRepo.update(id, {
      ...data,
      ...(normalizedEtapa ? { etapa_educativa: normalizedEtapa } : {}),
    });
  }

  /**
   * DELETE: Baja lógica (`activo = 0`) preservando integridad histórica en citas y entregas.
   */
  public darDeBaja(id: number): boolean {
    this.obtenerPorId(id);
    return this.materiaRepo.softDelete(id);
  }

  private validarDatos(data: UpdateMateriaDTO, isCreate: boolean): EtapaEducativa | undefined {
    const requiredText: Array<[keyof Pick<CreateMateriaDTO, 'codigo_materia' | 'nombre_materia'>, string]> = [
      ['codigo_materia', 'El código de materia'],
      ['nombre_materia', 'El nombre de la materia'],
    ];

    for (const [field, label] of requiredText) {
      const val = data[field];
      if (isCreate && (typeof val !== 'string' || val.trim().length === 0)) {
        throw new MateriaValidationError(`${label} es obligatorio`);
      }
      if (val !== undefined && (typeof val !== 'string' || val.trim().length === 0)) {
        throw new MateriaValidationError(`${label} no puede estar vacío`);
      }
    }

    if (
      data.codigo_materia !== undefined &&
      !/^[A-Za-z0-9_-]{3,40}$/.test(data.codigo_materia.trim())
    ) {
      throw new MateriaValidationError(
        `Formato de código de materia inválido: ${data.codigo_materia}`
      );
    }

    let normalizedEtapa: EtapaEducativa | undefined;
    if (
      isCreate &&
      (typeof data.etapa_educativa !== 'string' || data.etapa_educativa.trim().length === 0)
    ) {
      throw new MateriaValidationError('La etapa educativa es obligatoria');
    }

    if (data.etapa_educativa !== undefined) {
      const upper = String(data.etapa_educativa).trim().toUpperCase() as EtapaEducativa;
      if (!ETAPAS_EDUCATIVAS_PERMITIDAS.includes(upper)) {
        throw new MateriaValidationError(
          `Etapa educativa inválida "${data.etapa_educativa}". Permitidas: ${ETAPAS_EDUCATIVAS_PERMITIDAS.join(', ')}`
        );
      }
      normalizedEtapa = upper;
    }

    if (data.activo !== undefined && data.activo !== 0 && data.activo !== 1) {
      throw new MateriaValidationError(`Estado activo inválido (${data.activo}): debe ser 0 o 1`);
    }

    return normalizedEtapa;
  }
}
