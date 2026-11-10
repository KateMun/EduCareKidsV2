import type {
  CreateSedeConfigDTO,
  SedeConfig,
  UpdateSedeConfigDTO,
} from '../entities/SedeConfig.ts';

/**
 * Contrato de repositorio para la persistencia de configuracion_sede (CRUD 15).
 */
export interface ISedeConfigRepository {
  create(data: CreateSedeConfigDTO): SedeConfig;
  findById(id: number): SedeConfig | null;
  findActive(): SedeConfig | null;
  findAll(): SedeConfig[];
  update(id: number, data: UpdateSedeConfigDTO): SedeConfig;
  softDelete(id: number): boolean;
}
