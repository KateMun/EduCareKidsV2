import type {
  CatalogoBono,
  CatalogoBonoFilterOptions,
  CreateCatalogoBonoDTO,
  UpdateCatalogoBonoDTO,
} from '../entities/CatalogoBono.ts';

/**
 * Contrato de persistencia CRUD 11 para la tabla `catalogo_bonos`.
 */
export interface ICatalogoBonoRepository {
  create(data: CreateCatalogoBonoDTO): CatalogoBono;
  findById(id: number): CatalogoBono | null;
  findAll(options?: CatalogoBonoFilterOptions): CatalogoBono[];
  update(id: number, data: UpdateCatalogoBonoDTO): CatalogoBono;
  softDelete(id: number): boolean;
}
