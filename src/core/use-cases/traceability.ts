/**
 * Catálogo Formal de Casos de Uso (CU-01 a CU-16) y Matriz de Trazabilidad con Jira Cloud.
 * Subtarea: ECK-35 (SUB-102-04) — HU Padre: ECK-8 (#102) — Sprint 1
 */

export type JiraEpicId = 'EP01' | 'EP02' | 'EP03' | 'EP04' | 'EP05' | 'EP06';

export type UseCaseActor =
  | 'Administrador'
  | 'Padre / Tutor'
  | 'Docente / Cuidador'
  | 'Motor P01'
  | 'Motor P02 / P03';

export interface UseCaseDefinition {
  id: string;
  title: string;
  crudNumber: number;
  module: string;
  moduleName: string;
  jiraKey: string;
  jiraCsvId: number;
  epic: JiraEpicId;
  component: string;
  primaryActor: UseCaseActor;
  tableName: string;
  preconditions: string[];
  mainFlow: string[];
  postconditions: string[];
}

export const USE_CASES_CATALOG: ReadonlyArray<UseCaseDefinition> = [
  {
    id: 'CU-01',
    title: 'Gestión de Titulares Familiares y Distancia a Sede',
    crudNumber: 1,
    module: 'M01',
    moduleName: 'Filiación y Gestión de Familias',
    jiraKey: 'ECK-10',
    jiraCsvId: 201,
    epic: 'EP01',
    component: 'M01-Familias',
    primaryActor: 'Administrador',
    tableName: 'familias',
    preconditions: ['Configuración de sede activa disponible en CRUD 15 (configuracion_sede)'],
    mainFlow: [
      'El actor registra o actualiza los datos del titular (DNI/NIE, email, teléfono, dirección postal y distancia_sede_km).',
      'El sistema contrasta distancia_sede_km frente al radio límite de 25 km de la sede central.',
      'Se persiste la ficha familiar en 3FN con baja lógica mediante el campo activo.',
    ],
    postconditions: ['Familia registrada y elegibilidad presencial/online determinada'],
  },
  {
    id: 'CU-02',
    title: 'Gestión de Fichas de Menores y Cálculo Dinámico de Edad',
    crudNumber: 2,
    module: 'M01',
    moduleName: 'Filiación y Gestión de Familias',
    jiraKey: 'ECK-11',
    jiraCsvId: 202,
    epic: 'EP01',
    component: 'M01-Familias',
    primaryActor: 'Padre / Tutor',
    tableName: 'menores',
    preconditions: ['Existe una familia titular activa en la tabla familias'],
    mainFlow: [
      'El actor introduce nombre, apellidos, fecha_nacimiento y observaciones del menor.',
      'El sistema calcula dinámicamente la edad exacta en meses/años sin almacenarla como columna redundante (3FN).',
      'Se almacena el registro vinculado por clave foránea id_familia.',
    ],
    postconditions: ['Menor registrado con clasificación etaria automática (0-2, 3-5, >5 años)'],
  },
  {
    id: 'CU-03',
    title: 'Registro y Control de Alérgenos y Pautas Médicas',
    crudNumber: 3,
    module: 'M01',
    moduleName: 'Filiación y Gestión de Familias',
    jiraKey: 'ECK-11',
    jiraCsvId: 202,
    epic: 'EP01',
    component: 'M01-Familias',
    primaryActor: 'Docente / Cuidador',
    tableName: 'alergenos_menores',
    preconditions: ['Existe una ficha de menor activa en la tabla menores'],
    mainFlow: [
      'El actor registra tipo de alérgeno, gravedad (LEVE a ANAFILACTICA), pauta médica y medicación de urgencia.',
      'El sistema persiste la relación 1:N en alergenos_menores respetando integridad referencial.',
    ],
    postconditions: ['Alertas médicas activas visibles en el expediente infantil'],
  },
  {
    id: 'CU-04',
    title: 'Mantenimiento del Catálogo de Modalidades de Servicio',
    crudNumber: 4,
    module: 'M02',
    moduleName: 'Catálogo de Servicios, Tarifas y Materias',
    jiraKey: 'ECK-13',
    jiraCsvId: 301,
    epic: 'EP02',
    component: 'M02-Catalogo',
    primaryActor: 'Administrador',
    tableName: 'servicios',
    preconditions: ['Permisos de administración del centro'],
    mainFlow: [
      'El actor administra las 4 modalidades (niñera a domicilio, clase presencial, clase online, tutoría asíncrona).',
      'Define tarifa base por hora y si la modalidad requiere desplazamiento presencial.',
    ],
    postconditions: ['Catálogo de servicios activo y disponible para reservas'],
  },
  {
    id: 'CU-05',
    title: 'Parametrización del Motor Tarifario por Franjas de Edad',
    crudNumber: 5,
    module: 'M02',
    moduleName: 'Catálogo de Servicios, Tarifas y Materias',
    jiraKey: 'ECK-13',
    jiraCsvId: 301,
    epic: 'EP02',
    component: 'M02-Catalogo',
    primaryActor: 'Administrador',
    tableName: 'tarifas_edad',
    preconditions: ['Servicios base registrados en CRUD 04'],
    mainFlow: [
      'El actor define tramos en meses y porcentajes de recargo (+30% 0-2 años, +15% 3-5 años, 0% mayores).',
      'El motor tarifario combina tarifa base y recargo según la edad calculada del menor.',
    ],
    postconditions: ['Cálculo dinámico de tarifas certificado por tramo etario'],
  },
  {
    id: 'CU-06',
    title: 'Catálogo de Asignaturas y Etapas Escolares de Apoyo',
    crudNumber: 6,
    module: 'M02',
    moduleName: 'Catálogo de Servicios, Tarifas y Materias',
    jiraKey: 'ECK-14',
    jiraCsvId: 302,
    epic: 'EP02',
    component: 'M02-Catalogo',
    primaryActor: 'Docente / Cuidador',
    tableName: 'materias_apoyo',
    preconditions: ['Catálogo de servicios pedagógicos definido'],
    mainFlow: [
      'El actor registra y actualiza asignaturas por etapa educativa (INFANTIL, PRIMARIA, ESO/SECUNDARIA).',
      'El sistema asocia asignaturas únicamente a modalidades educativas.',
    ],
    postconditions: ['Asignaturas disponibles para clases particulares y tutoría asíncrona'],
  },
  {
    id: 'CU-07',
    title: 'Reserva y Agendamiento de Citas Presenciales y a Domicilio',
    crudNumber: 7,
    module: 'M03',
    moduleName: 'Calendario Reactivo y Reservas',
    jiraKey: 'ECK-16',
    jiraCsvId: 401,
    epic: 'EP03',
    component: 'M03-Calendario',
    primaryActor: 'Padre / Tutor',
    tableName: 'citas',
    preconditions: ['Familia, menor, servicio y franja horaria disponibles'],
    mainFlow: [
      'El actor selecciona fecha, horario y modalidad en el calendario interactivo semanal/mensual.',
      'El sistema valida que no exista solapamiento horario y calcula el precio final.',
      'Si la modalidad es online, genera el enlace de sala virtual.',
    ],
    postconditions: ['Cita registrada sin colisiones en agenda'],
  },
  {
    id: 'CU-08',
    title: 'Configuración de Franjas Horarias y Turnos Laborables',
    crudNumber: 8,
    module: 'M03',
    moduleName: 'Calendario Reactivo y Reservas',
    jiraKey: 'ECK-16',
    jiraCsvId: 401,
    epic: 'EP03',
    component: 'M03-Calendario',
    primaryActor: 'Administrador',
    tableName: 'franjas_horarias',
    preconditions: ['Calendario operativo del centro configurado'],
    mainFlow: [
      'El actor define turnos de apertura (MANANA, TARDE, COMPLETO) y días laborables/festivos.',
      'El calendario restringe reservas fuera de las franjas habilitadas.',
    ],
    postconditions: ['Cuadrante operativo actualizado en la agenda'],
  },
  {
    id: 'CU-09',
    title: 'Mantenimiento de Zonas Viales y Suplementos Kilométricos',
    crudNumber: 9,
    module: 'M04',
    moduleName: 'Desplazamientos y Motor Autónomo P01',
    jiraKey: 'ECK-17',
    jiraCsvId: 402,
    epic: 'EP03',
    component: 'M04-Desplazamientos',
    primaryActor: 'Administrador',
    tableName: 'zonas_desplazamiento',
    preconditions: ['Radio máximo de sede configurado en <= 25 km'],
    mainFlow: [
      'El actor define tramos kilométricos hasta 25 km con su suplemento de desplazamiento y tiempo estimado.',
      'La base de datos impide configurar tramos por encima de 25.0 km.',
    ],
    postconditions: ['Tarificador vial por zonas listo para citas a domicilio'],
  },
  {
    id: 'CU-10',
    title: 'Ejecución del Motor Autónomo P01: Bloqueos Viales de 20 min',
    crudNumber: 10,
    module: 'M04',
    moduleName: 'Desplazamientos y Motor Autónomo P01',
    jiraKey: 'ECK-17',
    jiraCsvId: 402,
    epic: 'EP03',
    component: 'M04-Desplazamientos',
    primaryActor: 'Motor P01',
    tableName: 'bloqueos_viales',
    preconditions: ['Solicitud de cita presencial/domicilio con distancia familiar <= 25 km'],
    mainFlow: [
      'El motor P01 valida el límite territorial de 25 km.',
      'En una transacción ACID inserta la cita (CRUD 07) junto con dos bloqueos de 20 min: PREVIO_20MIN y POSTERIOR_20MIN.',
      'Si la cita se reprograma o cancela, sincroniza o libera automáticamente ambos bloqueos.',
    ],
    postconditions: ['Margen vial de 20 minutos protegido antes y después de la cita'],
  },
  {
    id: 'CU-11',
    title: 'Gestión del Catálogo de Bonos Prepago por Horas',
    crudNumber: 11,
    module: 'M05',
    moduleName: 'Monedero de Bonos Prepago (P02/P03)',
    jiraKey: 'ECK-19',
    jiraCsvId: 501,
    epic: 'EP04',
    component: 'M05-Bonos',
    primaryActor: 'Administrador',
    tableName: 'catalogo_bonos',
    preconditions: ['Tarifas base definidas en M02'],
    mainFlow: [
      'El actor configura paquetes comerciales de 5h, 10h y 20h con su descuento y vigencia.',
      'Los paquetes quedan disponibles para adquisición en el monedero familiar.',
    ],
    postconditions: ['Oferta comercial de bonos publicada'],
  },
  {
    id: 'CU-12',
    title: 'Monedero de Bonos Familiares, Débito P02 y Alerta P03 (<= 2h)',
    crudNumber: 12,
    module: 'M05',
    moduleName: 'Monedero de Bonos Prepago (P02/P03)',
    jiraKey: 'ECK-19',
    jiraCsvId: 501,
    epic: 'EP04',
    component: 'M05-Bonos',
    primaryActor: 'Motor P02 / P03',
    tableName: 'bonos_familias',
    preconditions: ['Bono prepago adquirido por una familia activa'],
    mainFlow: [
      'Al confirmar cita pagada con bono, P02 descuenta atómicamente las horas reservadas en bonos_familias.',
      'P03 evalúa el saldo restante: si es <= 2.0 horas, dispara alerta y registra evento en auditoria_eventos.',
    ],
    postconditions: ['Saldo actualizado y trazabilidad de alerta <= 2h persistida'],
  },
  {
    id: 'CU-13',
    title: 'Buzón Asíncrono de Consultas Pedagógicas y Feedback en Vídeo',
    crudNumber: 13,
    module: 'M06',
    moduleName: 'Tutoría Asíncrona y Diario de Cuidados',
    jiraKey: 'ECK-20',
    jiraCsvId: 502,
    epic: 'EP04',
    component: 'M06-Tutoria',
    primaryActor: 'Padre / Tutor',
    tableName: 'entregas_tutoria',
    preconditions: ['Menor y materia de apoyo existentes'],
    mainFlow: [
      'La familia sube una entrega/duda asociada al menor y materia.',
      'El docente registra el feedback pedagógico y enlace de vídeo explicativo.',
    ],
    postconditions: ['Entrega contestada y consultable desde el portal familiar'],
  },
  {
    id: 'CU-14',
    title: 'Diario Infantil de Cuidados Diarios y Alertas Médicas',
    crudNumber: 14,
    module: 'M06',
    moduleName: 'Tutoría Asíncrona y Diario de Cuidados',
    jiraKey: 'ECK-20',
    jiraCsvId: 502,
    epic: 'EP04',
    component: 'M06-Tutoria',
    primaryActor: 'Docente / Cuidador',
    tableName: 'registros_cuidados',
    preconditions: ['Cita de cuidado asociada al menor'],
    mainFlow: [
      'El cuidador registra alimentación, siestas, esfínteres, estado de ánimo e incidencias.',
      'Se contrasta con los alérgenos del menor para señalizar alertas médicas.',
    ],
    postconditions: ['Parte diario de cuidados visible en tiempo real para los padres'],
  },
  {
    id: 'CU-15',
    title: 'Configuración de Sede Central, Radio (25 km) y Margen (20 min)',
    crudNumber: 15,
    module: 'M07',
    moduleName: 'Configuración del Sistema y Sede Central',
    jiraKey: 'ECK-7',
    jiraCsvId: 101,
    epic: 'EP01',
    component: 'M07-Configuracion',
    primaryActor: 'Administrador',
    tableName: 'configuracion_sede',
    preconditions: ['Base de datos 3FN inicializada'],
    mainFlow: [
      'El administrador da de alta o actualiza los parámetros de sede central (radio <= 25 km, margen >= 0 min).',
      'Al activar una nueva sede, la anterior pasa a baja lógica (activo = 0) preservando histórico.',
    ],
    postconditions: ['Parámetros vigentes disponibles para M01 y motor P01'],
  },
  {
    id: 'CU-16',
    title: 'Emisión de Facturación Familiar Transparente y Control RBAC',
    crudNumber: 16,
    module: 'M08',
    moduleName: 'Facturación, Analítica y Seguridad RBAC',
    jiraKey: 'ECK-22',
    jiraCsvId: 601,
    epic: 'EP05',
    component: 'M08-Facturacion',
    primaryActor: 'Administrador',
    tableName: 'facturas_usuarios',
    preconditions: ['Servicios o bonos consumidos por la familia y usuario autenticado'],
    mainFlow: [
      'El sistema emite facturas correlativas (FAC-YYYY-XXXX) con desglose de base, recargo, desplazamiento e IVA.',
      'El middleware RBAC (MNF01) restringe acceso administrativo a usuarios con rol PADRES.',
    ],
    postconditions: ['Factura emitida con aislamiento por rol garantizado'],
  },
];

export function getUseCaseById(id: string): UseCaseDefinition | undefined {
  return USE_CASES_CATALOG.find((cu) => cu.id.toUpperCase() === id.toUpperCase());
}

export function getUseCaseByCrud(crudNumber: number): UseCaseDefinition | undefined {
  return USE_CASES_CATALOG.find((cu) => cu.crudNumber === crudNumber);
}

export function getUseCasesByJiraKey(jiraKey: string): UseCaseDefinition[] {
  return USE_CASES_CATALOG.filter((cu) => cu.jiraKey.toUpperCase() === jiraKey.toUpperCase());
}

export function getUseCasesByModule(moduleCode: string): UseCaseDefinition[] {
  return USE_CASES_CATALOG.filter((cu) => cu.module.toUpperCase() === moduleCode.toUpperCase());
}

export function getUseCasesByEpic(epic: JiraEpicId): UseCaseDefinition[] {
  return USE_CASES_CATALOG.filter((cu) => cu.epic === epic);
}
