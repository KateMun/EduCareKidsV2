import type {
  BloqueoVial,
  BloqueoVialFilterOptions,
  CreateBloqueoVialDTO,
  UpdateBloqueoVialDTO,
} from '../entities/BloqueoVial.ts';

/**
 * Puerto de repositorio para la tabla `bloqueos_viales` (CRUD 10 / M04).
 */
export interface IBloqueoVialRepository {
  create(data: CreateBloqueoVialDTO): BloqueoVial;
  findById(id: number): BloqueoVial | null;
  findByCitaId(idCita: number): BloqueoVial[];
  findAll(options?: BloqueoVialFilterOptions): BloqueoVial[];
  countOverlappingBlocks(
    fechaBloqueo: string,
    horaInicio: string,
    horaFin: string,
    excludeIdCita?: number
  ): number;
  update(id: number, data: UpdateBloqueoVialDTO): BloqueoVial;
  deleteById(id: number): boolean;
  deleteByCitaId(idCita: number): number;
}
