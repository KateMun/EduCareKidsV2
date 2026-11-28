/**
 * Entidad de dominio para modalidades comerciales de servicio (CRUD 04 / M02).
 */
export interface Servicio {
  id_servicio?: number;
  codigo_servicio: string;
  nombre_servicio: string;
  descripcion: string | null;
  precio_base_hora: number;
  requiere_desplazamiento: number;
  activo: number;
  creado_en?: string;
  actualizado_en?: string;
}

export type CreateServicioDTO = {
  codigo_servicio: string;
  nombre_servicio: string;
  descripcion?: string | null;
  precio_base_hora: number;
  requiere_desplazamiento?: number;
  activo?: number;
};

export type UpdateServicioDTO = Partial<CreateServicioDTO>;

export interface ServicioFilterOptions {
  requiere_desplazamiento?: 0 | 1 | 'all';
  activo?: number | 'all';
  query?: string;
  limit?: number;
  offset?: number;
}

export const DEFAULT_SERVICIOS_CATALOGO: ReadonlyArray<CreateServicioDTO> = [
  {
    codigo_servicio: 'SRV_NINERA',
    nombre_servicio: 'Niñera a Domicilio',
    descripcion: 'Cuidado asistencial y rutinas en el domicilio familiar (modalidad presencial).',
    precio_base_hora: 20.0,
    requiere_desplazamiento: 1,
    activo: 1,
  },
  {
    codigo_servicio: 'SRV_CLASE_PRES',
    nombre_servicio: 'Clase Particular Presencial',
    descripcion: 'Refuerzo escolar y acompañamiento pedagógico presencial (requiere desplazamiento).',
    precio_base_hora: 22.0,
    requiere_desplazamiento: 1,
    activo: 1,
  },
  {
    codigo_servicio: 'SRV_CLASE_ONLINE',
    nombre_servicio: 'Clase Particular Online',
    descripcion: 'Sesión pedagógica en directo por videoconferencia (modalidad remota).',
    precio_base_hora: 18.0,
    requiere_desplazamiento: 0,
    activo: 1,
  },
  {
    codigo_servicio: 'SRV_TUTORIA_ASINC',
    nombre_servicio: 'Tutoría Asíncrona',
    descripcion: 'Corrección de tareas, planificación de estudio y seguimiento asíncrono.',
    precio_base_hora: 15.0,
    requiere_desplazamiento: 0,
    activo: 1,
  },
];

/**
 * Redondeo monetario exacto a dos decimales operando en céntimos enteros (evita errores IEEE 754).
 */
export function roundCurrency(amount: number): number {
  return Math.round(amount * 100) / 100;
}
