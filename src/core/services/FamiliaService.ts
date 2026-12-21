import type {
  CreateFamiliaDTO,
  Familia,
  FamiliaFilterOptions,
  MenorResumen,
  UpdateFamiliaDTO,
} from '../domain/entities/Familia.ts';
import type { IFamiliaRepository } from '../domain/repositories/IFamiliaRepository.ts';
import {
  validarDocumentoIdentidad,
  validarEmailFormato,
} from './identityValidators.ts';

const PHONE_REGEX = /^[+]?[0-9\s-]{9,15}$/;
const POSTAL_CODE_REGEX = /^[0-9]{5}$/;

export interface FamiliaDetalle extends Familia {
  menores: MenorResumen[];
}

export class FamiliaConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FamiliaConflictError';
  }
}

export class FamiliaNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FamiliaNotFoundError';
  }
}

/**
 * Servicio de dominio para el mantenimiento CRUD 01 de titulares familiares (M01).
 */
export class FamiliaService {
  private readonly familiaRepo: IFamiliaRepository;

  constructor(familiaRepo: IFamiliaRepository) {
    this.familiaRepo = familiaRepo;
  }

  /**
   * CREATE: Da de alta una nueva familia validando DNI/NIE, email, teléfono, CP y distancia >= 0.
   */
  public crearFamilia(data: CreateFamiliaDTO): Familia {
    this.validarDatos(data, true);

    if (this.familiaRepo.findByDni(data.dni_nie)) {
      throw new FamiliaConflictError(`Ya existe una familia registrada con el DNI/NIE ${data.dni_nie.toUpperCase()}`);
    }
    if (this.familiaRepo.findByEmail(data.email)) {
      throw new FamiliaConflictError(`Ya existe una familia registrada con el email ${data.email.toLowerCase()}`);
    }

    return this.familiaRepo.create(data);
  }

  /**
   * READ: Obtiene una familia por ID.
   */
  public obtenerPorId(id: number): Familia {
    const familia = this.familiaRepo.findById(id);
    if (!familia) {
      throw new FamiliaNotFoundError(`No existe ninguna familia con ID ${id}`);
    }
    return familia;
  }

  /**
   * READ: Verifica que el email tenga formato válido (@ y extensión correcta) y esté registrado y activo.
   */
  public obtenerPorEmailRegistrado(email: string): Familia {
    const normalizedEmail = validarEmailFormato(email);
    const familia = this.familiaRepo.findByEmail(normalizedEmail);
    if (!familia || familia.activo !== 1) {
      throw new FamiliaNotFoundError(`El email ${normalizedEmail} no está registrado en EduCare Kids`);
    }
    return familia;
  }

  /**
   * READ: Obtiene el detalle de una familia junto a sus menores activos vinculados.
   */
  public obtenerDetalleConMenores(id: number): FamiliaDetalle {
    const familia = this.obtenerPorId(id);
    const menores = this.familiaRepo.findMenoresByFamiliaId(id);
    return { ...familia, menores };
  }

  /**
   * READ: Lista y busca familias aplicando filtros y paginación.
   */
  public listarFamilias(options: FamiliaFilterOptions = {}): { items: Familia[]; total: number } {
    const items = this.familiaRepo.findAll(options);
    const total = this.familiaRepo.count({
      activo: options.activo,
      query: options.query,
    });
    return { items, total };
  }

  /**
   * UPDATE: Actualiza datos de contacto, dirección o distancia de la familia.
   */
  public actualizarFamilia(id: number, data: UpdateFamiliaDTO): Familia {
    this.obtenerPorId(id);
    this.validarDatos(data, false);

    if (data.dni_nie !== undefined) {
      const existingDni = this.familiaRepo.findByDni(data.dni_nie);
      if (existingDni && existingDni.id_familia !== id) {
        throw new FamiliaConflictError(`El DNI/NIE ${data.dni_nie.toUpperCase()} pertenece a otra familia`);
      }
    }

    if (data.email !== undefined) {
      const existingEmail = this.familiaRepo.findByEmail(data.email);
      if (existingEmail && existingEmail.id_familia !== id) {
        throw new FamiliaConflictError(`El email ${data.email.toLowerCase()} pertenece a otra familia`);
      }
    }

    return this.familiaRepo.update(id, data);
  }

  /**
   * DELETE: Baja lógica (activo = 0) preservando histórico de citas y facturación.
   */
  public darDeBaja(id: number): boolean {
    this.obtenerPorId(id);
    return this.familiaRepo.softDelete(id);
  }

  private validarDatos(data: UpdateFamiliaDTO, isCreate: boolean): void {
    const requiredTextFields: Array<[keyof CreateFamiliaDTO, string]> = [
      ['nombre_titular', 'El nombre del titular'],
      ['apellidos_titular', 'Los apellidos del titular'],
      ['dni_nie', 'El DNI/NIE'],
      ['email', 'El email'],
      ['telefono', 'El teléfono'],
      ['direccion_postal', 'La dirección postal'],
      ['codigo_postal', 'El código postal'],
    ];

    for (const [field, label] of requiredTextFields) {
      const val = data[field];
      if (isCreate && (typeof val !== 'string' || val.trim().length === 0)) {
        throw new Error(`${label} es obligatorio`);
      }
      if (val !== undefined && (typeof val !== 'string' || val.trim().length === 0)) {
        throw new Error(`${label} no puede estar vacío`);
      }
    }

    if (isCreate && (data.distancia_sede_km === undefined || data.distancia_sede_km === null)) {
      throw new Error('La distancia en km respecto a la sede es obligatoria');
    }

    if (data.dni_nie !== undefined) {
      validarDocumentoIdentidad(data.dni_nie);
    }
    if (data.email !== undefined) {
      validarEmailFormato(data.email);
    }
    if (data.telefono !== undefined && !PHONE_REGEX.test(data.telefono.trim())) {
      throw new Error(`Formato de teléfono inválido: ${data.telefono}`);
    }
    if (data.codigo_postal !== undefined && !POSTAL_CODE_REGEX.test(data.codigo_postal.trim())) {
      throw new Error(`Código postal inválido (debe tener 5 dígitos): ${data.codigo_postal}`);
    }
    if (data.distancia_sede_km !== undefined) {
      if (!Number.isFinite(data.distancia_sede_km) || data.distancia_sede_km < 0) {
        throw new Error(`Distancia a sede inválida (${data.distancia_sede_km} km): debe ser >= 0`);
      }
    }
    if (data.activo !== undefined && data.activo !== 0 && data.activo !== 1) {
      throw new Error(`Estado activo inválido (${data.activo}): debe ser 0 o 1`);
    }
  }
}
