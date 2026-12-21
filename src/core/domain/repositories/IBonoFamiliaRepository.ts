import type {
  BonoFamilia,
  BonoFamiliaFilterOptions,
  CreateBonoFamiliaDTO,
  UpdateBonoFamiliaDTO,
} from '../entities/BonoFamilia.ts';

/**
 * Contrato de persistencia CRUD 12 para la tabla `bonos_familias`.
 */
export interface IBonoFamiliaRepository {
  create(data: CreateBonoFamiliaDTO): BonoFamilia;
  findById(id: number): BonoFamilia | null;
  findAll(options?: BonoFamiliaFilterOptions): BonoFamilia[];
  findActiveByFamilia(idFamilia: number): BonoFamilia[];
  update(id: number, data: UpdateBonoFamiliaDTO): BonoFamilia;
  markExpired(id: number): boolean;
}
