import type {
  CreateZonaDesplazamientoDTO,
  UpdateZonaDesplazamientoDTO,
  ZonaDesplazamiento,
  ZonaDesplazamientoFilterOptions,
} from '../entities/ZonaDesplazamiento.ts';

/**
 * Puerto de repositorio para la tabla `zonas_desplazamiento` (CRUD 09 / M04).
 */
export interface IZonaDesplazamientoRepository {
  create(data: CreateZonaDesplazamientoDTO): ZonaDesplazamiento;
  findById(id: number): ZonaDesplazamiento | null;
  findMatchingByDistanceKm(distanciaKm: number): ZonaDesplazamiento | null;
  findAll(options?: ZonaDesplazamientoFilterOptions): ZonaDesplazamiento[];
  update(id: number, data: UpdateZonaDesplazamientoDTO): ZonaDesplazamiento;
  softDelete(id: number): boolean;
}
