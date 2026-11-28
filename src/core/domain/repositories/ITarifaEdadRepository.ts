import type {
  CreateTarifaEdadDTO,
  TarifaEdad,
  TarifaEdadFilterOptions,
  UpdateTarifaEdadDTO,
} from '../entities/TarifaEdad.ts';

/**
 * Puerto de repositorio para la tabla `tarifas_edad` (CRUD 05 / M02).
 */
export interface ITarifaEdadRepository {
  create(data: CreateTarifaEdadDTO): TarifaEdad;
  findById(id: number): TarifaEdad | null;
  findByServicioId(idServicio: number, activo?: number | 'all'): TarifaEdad[];
  findMatchingTariff(idServicio: number, edadMeses: number): TarifaEdad | null;
  findAll(options?: TarifaEdadFilterOptions): TarifaEdad[];
  update(id: number, data: UpdateTarifaEdadDTO): TarifaEdad;
  softDelete(id: number): boolean;
}
