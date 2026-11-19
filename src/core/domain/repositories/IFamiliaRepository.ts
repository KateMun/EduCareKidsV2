import type {
  CreateFamiliaDTO,
  Familia,
  FamiliaFilterOptions,
  MenorResumen,
  UpdateFamiliaDTO,
} from '../entities/Familia.ts';

/**
 * Contrato de repositorio para la persistencia de familias (CRUD 01).
 */
export interface IFamiliaRepository {
  create(data: CreateFamiliaDTO): Familia;
  findById(id: number): Familia | null;
  findByDni(dniNie: string): Familia | null;
  findByEmail(email: string): Familia | null;
  findAll(options?: FamiliaFilterOptions): Familia[];
  count(options?: Omit<FamiliaFilterOptions, 'limit' | 'offset'>): number;
  findMenoresByFamiliaId(idFamilia: number): MenorResumen[];
  update(id: number, data: UpdateFamiliaDTO): Familia;
  softDelete(id: number): boolean;
}
