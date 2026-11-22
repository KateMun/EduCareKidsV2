import type {
  CreateMenorDTO,
  Menor,
  MenorFilterOptions,
  UpdateMenorDTO,
} from '../entities/Menor.ts';

/**
 * Puerto de repositorio para la tabla `menores` (CRUD 02).
 */
export interface IMenorRepository {
  create(data: CreateMenorDTO): Menor;
  findById(id: number): Menor | null;
  findByFamiliaId(idFamilia: number, activo?: number | 'all'): Menor[];
  findAll(options?: MenorFilterOptions): Menor[];
  count(options?: Omit<MenorFilterOptions, 'limit' | 'offset'>): number;
  update(id: number, data: UpdateMenorDTO): Menor;
  softDelete(id: number): boolean;
}
