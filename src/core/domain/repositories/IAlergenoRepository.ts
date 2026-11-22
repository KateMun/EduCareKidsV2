import type {
  AlergenoFilterOptions,
  AlergenoMenor,
  CreateAlergenoDTO,
  UpdateAlergenoDTO,
} from '../entities/Alergeno.ts';

/**
 * Puerto de repositorio para la tabla `alergenos_menores` (CRUD 03).
 */
export interface IAlergenoRepository {
  create(data: CreateAlergenoDTO): AlergenoMenor;
  findById(id: number): AlergenoMenor | null;
  findByMenorId(idMenor: number, activo?: number | 'all'): AlergenoMenor[];
  findAll(options?: AlergenoFilterOptions): AlergenoMenor[];
  update(id: number, data: UpdateAlergenoDTO): AlergenoMenor;
  softDelete(id: number): boolean;
  softDeleteByMenorId(idMenor: number): number;
}
