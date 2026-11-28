import type {
  CreateServicioDTO,
  Servicio,
  ServicioFilterOptions,
  UpdateServicioDTO,
} from '../entities/Servicio.ts';

/**
 * Puerto de repositorio para la tabla `servicios` (CRUD 04 / M02).
 */
export interface IServicioRepository {
  create(data: CreateServicioDTO): Servicio;
  findById(id: number): Servicio | null;
  findByCodigo(codigoServicio: string): Servicio | null;
  findAll(options?: ServicioFilterOptions): Servicio[];
  count(options?: Omit<ServicioFilterOptions, 'limit' | 'offset'>): number;
  update(id: number, data: UpdateServicioDTO): Servicio;
  softDelete(id: number): boolean;
}
