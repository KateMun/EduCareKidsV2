import type { Materia } from '../domain/entities/Materia.ts';
import type { Servicio } from '../domain/entities/Servicio.ts';
import type { IMateriaRepository } from '../domain/repositories/IMateriaRepository.ts';
import type { IServicioRepository } from '../domain/repositories/IServicioRepository.ts';
import { MateriaNotFoundError, MateriaValidationError } from './MateriaService.ts';
import { ServicioNotFoundError, ServicioValidationError } from './ServicioService.ts';

export const CODIGOS_SERVICIOS_PEDAGOGICOS = [
  'SRV_CLASE_PRES',
  'SRV_CLASE_ONLINE',
  'SRV_TUTORIA_ASINC',
] as const;

export const CODIGO_SERVICIO_ASISTENCIAL = 'SRV_NINERA';

export class ServicioMateriaIncompatibleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ServicioMateriaIncompatibleError';
  }
}

export interface CompatibilidadServicioMateriaResult {
  servicio: Servicio;
  materia: Materia | null;
  admiteMaterias: boolean;
}

export interface MateriasPorServicioResult {
  servicio: Servicio;
  admiteMaterias: boolean;
  materias: Materia[];
}

/**
 * Servicio de dominio para validar compatibilidad referencial entre modalidades de servicio (CRUD 04)
 * y materias de apoyo escolar (CRUD 06). Impide asociar asignaturas escolares al servicio asistencial `SRV_NINERA`.
 */
export class ServicioMateriaEligibilityService {
  private readonly servicioRepo: IServicioRepository;
  private readonly materiaRepo: IMateriaRepository;

  constructor(servicioRepo: IServicioRepository, materiaRepo: IMateriaRepository) {
    this.servicioRepo = servicioRepo;
    this.materiaRepo = materiaRepo;
  }

  /**
   * Indica si el código de modalidad corresponde a un servicio pedagógico que admite asignaturas.
   */
  public esServicioPedagogico(codigoServicio: string): boolean {
    const normalized = codigoServicio.trim().toUpperCase();
    return (CODIGOS_SERVICIOS_PEDAGOGICOS as ReadonlyArray<string>).includes(normalized);
  }

  /**
   * Valida si un servicio admite o no la materia indicada y comprueba la existencia y vigencia de ambos.
   */
  public validarCompatibilidad(
    idServicio: number,
    idMateria?: number | null
  ): CompatibilidadServicioMateriaResult {
    const servicio = this.servicioRepo.findById(idServicio);
    if (!servicio) {
      throw new ServicioNotFoundError(`No existe ningún servicio con ID ${idServicio}`);
    }
    if (servicio.activo !== 1) {
      throw new ServicioValidationError(
        `El servicio ${servicio.codigo_servicio} está inactivo y no admite nuevas asignaciones`
      );
    }

    const admiteMaterias = this.esServicioPedagogico(servicio.codigo_servicio);

    if (idMateria === undefined || idMateria === null) {
      return { servicio, materia: null, admiteMaterias };
    }

    if (!admiteMaterias) {
      throw new ServicioMateriaIncompatibleError(
        `El servicio asistencial "${servicio.nombre_servicio}" (${servicio.codigo_servicio}) no admite materias escolares asociadas; solo aplican a modalidades pedagógicas (${CODIGOS_SERVICIOS_PEDAGOGICOS.join(', ')})`
      );
    }

    const materia = this.materiaRepo.findById(idMateria);
    if (!materia) {
      throw new MateriaNotFoundError(`No existe ninguna materia con ID ${idMateria}`);
    }
    if (materia.activo !== 1) {
      throw new MateriaValidationError(
        `La materia "${materia.nombre_materia}" está dada de baja y no puede asignarse`
      );
    }

    return { servicio, materia, admiteMaterias: true };
  }

  /**
   * Lista las materias compatibles para una modalidad concreta (`[]` si es `SRV_NINERA`).
   */
  public listarMateriasCompatiblesPorServicio(idServicio: number): MateriasPorServicioResult {
    const { servicio, admiteMaterias } = this.validarCompatibilidad(idServicio, null);
    if (!admiteMaterias) {
      return { servicio, admiteMaterias: false, materias: [] };
    }

    const materias = this.materiaRepo.findAll({ activo: 1, limit: 200 });
    return { servicio, admiteMaterias: true, materias };
  }
}
