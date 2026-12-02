export const ETAPAS_EDUCATIVAS_CATALOGO = ['INFANTIL', 'PRIMARIA', 'ESO'] as const;

export const ETAPAS_EDUCATIVAS_PERMITIDAS = [
  'INFANTIL',
  'PRIMARIA',
  'ESO',
  'SECUNDARIA',
  'GENERAL',
] as const;

export type EtapaEducativa = (typeof ETAPAS_EDUCATIVAS_PERMITIDAS)[number];

/**
 * Entidad de dominio para materias escolares y refuerzo educativo (CRUD 06 / M02).
 */
export interface Materia {
  id_materia?: number;
  codigo_materia: string;
  nombre_materia: string;
  etapa_educativa: EtapaEducativa;
  descripcion: string | null;
  activo: number;
  creado_en?: string;
}

export type CreateMateriaDTO = {
  codigo_materia: string;
  nombre_materia: string;
  etapa_educativa: EtapaEducativa;
  descripcion?: string | null;
  activo?: number;
};

export type UpdateMateriaDTO = Partial<CreateMateriaDTO>;

export interface MateriaFilterOptions {
  etapa_educativa?: EtapaEducativa | 'ALL';
  activo?: number | 'all';
  query?: string;
  limit?: number;
  offset?: number;
}

export const DEFAULT_MATERIAS_CATALOGO: ReadonlyArray<CreateMateriaDTO> = [
  {
    codigo_materia: 'INF_LECTOESCRITURA',
    nombre_materia: 'Apoyo a la Lectoescritura',
    etapa_educativa: 'INFANTIL',
    descripcion: 'Iniciación fonológica, grafomotricidad y comprensión temprana.',
    activo: 1,
  },
  {
    codigo_materia: 'INF_PSICOMOTRICIDAD',
    nombre_materia: 'Estimulación y Juego Cognitivo',
    etapa_educativa: 'INFANTIL',
    descripcion: 'Atención, lógica sensorial y desarrollo psicomotor en 3-5 años.',
    activo: 1,
  },
  {
    codigo_materia: 'PRI_MATEMATICAS',
    nombre_materia: 'Matemáticas Primaria',
    etapa_educativa: 'PRIMARIA',
    descripcion: 'Cálculo mental, resolución de problemas, fracciones y geometría básica.',
    activo: 1,
  },
  {
    codigo_materia: 'PRI_LENGUA',
    nombre_materia: 'Lengua Castellana y Comprensión',
    etapa_educativa: 'PRIMARIA',
    descripcion: 'Ortografía, expresión escrita, gramática y lectura comprensiva.',
    activo: 1,
  },
  {
    codigo_materia: 'PRI_INGLES',
    nombre_materia: 'Inglés Escolar',
    etapa_educativa: 'PRIMARIA',
    descripcion: 'Vocabulario, fonética y práctica comunicativa adaptada al ciclo.',
    activo: 1,
  },
  {
    codigo_materia: 'ESO_MATEMATICAS',
    nombre_materia: 'Matemáticas ESO',
    etapa_educativa: 'ESO',
    descripcion: 'Álgebra, ecuaciones, funciones, trigonometría y estadística.',
    activo: 1,
  },
  {
    codigo_materia: 'ESO_TECNICAS_ESTUDIO',
    nombre_materia: 'Técnicas de Estudio y Organización',
    etapa_educativa: 'ESO',
    descripcion: 'Planificación semanal, resúmenes, mapas conceptuales y preparación de exámenes.',
    activo: 1,
  },
];
