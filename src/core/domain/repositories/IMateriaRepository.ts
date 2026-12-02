import type {
  CreateMateriaDTO,
  Materia,
  MateriaFilterOptions,
  UpdateMateriaDTO,
} from '../entities/Materia.ts';

/**
 * Puerto de repositorio para la tabla `materias_apoyo` (CRUD 06 / M02).
 */
export interface IMateriaRepository {
  create(data: CreateMateriaDTO): Materia;
  findById(id: number): Materia | null;
  findByCodigo(codigoMateria: string): Materia | null;
  findAll(options?: MateriaFilterOptions): Materia[];
  count(options?: Omit<MateriaFilterOptions, 'limit' | 'offset'>): number;
  update(id: number, data: UpdateMateriaDTO): Materia;
  softDelete(id: number): boolean;
}
