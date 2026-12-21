export const HORAS_BONO_PERMITIDAS = [5, 10, 20] as const;
export type HorasBonoPermitidas = (typeof HORAS_BONO_PERMITIDAS)[number];

/**
 * Entidad de dominio para paquetes comerciales de bonos prepago (CRUD 11 / M05).
 */
export interface CatalogoBono {
  id_catalogo_bono?: number;
  nombre_bono: string;
  horas_totales: HorasBonoPermitidas;
  precio_total: number;
  porcentaje_descuento: number;
  dias_validez: number;
  activo: number;
  creado_en?: string;
}

export type CreateCatalogoBonoDTO = {
  nombre_bono: string;
  horas_totales: HorasBonoPermitidas;
  precio_total: number;
  porcentaje_descuento?: number;
  dias_validez?: number;
  activo?: number;
};

export type UpdateCatalogoBonoDTO = Partial<CreateCatalogoBonoDTO>;

export interface CatalogoBonoFilterOptions {
  activo?: number | 'all';
  horas_totales?: HorasBonoPermitidas;
}

/**
 * Oferta comercial estándar de EduCare Kids (tarifa base de referencia 20.00 €/h):
 * - 5h (-5%): 95.00 €
 * - 10h (-10%): 180.00 €
 * - 20h (-15%): 340.00 €
 */
export const DEFAULT_CATALOGO_BONOS: ReadonlyArray<CreateCatalogoBonoDTO> = [
  {
    nombre_bono: 'Paquete Inicial 5h (-5%)',
    horas_totales: 5,
    precio_total: 95.0,
    porcentaje_descuento: 5.0,
    dias_validez: 60,
    activo: 1,
  },
  {
    nombre_bono: 'Paquete Familiar 10h (-10%)',
    horas_totales: 10,
    precio_total: 180.0,
    porcentaje_descuento: 10.0,
    dias_validez: 90,
    activo: 1,
  },
  {
    nombre_bono: 'Paquete Intensivo 20h (-15%)',
    horas_totales: 20,
    precio_total: 340.0,
    porcentaje_descuento: 15.0,
    dias_validez: 180,
    activo: 1,
  },
];
