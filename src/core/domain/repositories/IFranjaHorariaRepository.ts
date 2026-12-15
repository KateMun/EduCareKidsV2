import type {
  CreateFranjaHorariaDTO,
  FranjaHoraria,
  FranjaHorariaFilterOptions,
  UpdateFranjaHorariaDTO,
} from '../entities/FranjaHoraria.ts';

/**
 * Puerto de repositorio para la tabla `franjas_horarias` (CRUD 08 / M03).
 */
export interface IFranjaHorariaRepository {
  create(data: CreateFranjaHorariaDTO): FranjaHoraria;
  findById(id: number): FranjaHoraria | null;
  findByDiaSemana(diaSemana: number, activo?: number | 'all'): FranjaHoraria[];
  findAll(options?: FranjaHorariaFilterOptions): FranjaHoraria[];
  update(id: number, data: UpdateFranjaHorariaDTO): FranjaHoraria;
  softDelete(id: number): boolean;
}
