# EduCare Kids V2 — Sistema Integral de Centro Infantil y Pedagógico

> **Arquitectura:** 3 Capas (Next.js 14 / React 18 · Node.js / TypeScript `strict` · SQLite 3FN nativo `node:sqlite`)  
> **Estado Actual:** Sprints 1, 2 y 3 certificados al 100 % (**52 SP acumulados** · `ECK-7` a `ECK-18` | 35 suites / 85 tests en verde)

---

## 1. Arquitectura en 3 Capas

1. **Capa 1 — Presentación (`src/app`, `src/components`):**
   * Next.js App Router, componentes React tipados y rutas API REST (`/api/sede`) sin acceso directo a SQL.
2. **Capa 2 — Lógica de Negocio y Casos de Uso (`src/core`):**
   * Entidades de dominio (`SedeConfig`), contratos de repositorio (`ISedeConfigRepository`), servicios (`SedeConfigService`), casos de uso (`GetActiveSedeUseCase`) y matriz de trazabilidad (`USE_CASES_CATALOG` para `CU-01`..`CU-16` en `src/core/use-cases/traceability.ts`).
3. **Capa 3 — Persistencia y Acceso a Datos (`src/infrastructure`, `migrations`):**
   * Esquema SQLite en Tercera Forma Normal (`src/infrastructure/database/schema.sql` y `migrations/001_initial_schema.sql`) con `PRAGMA foreign_keys = ON;`, **16 tablas CRUD** + `auditoria_eventos` (`17` tablas físicas) e índices de rendimiento.
   * Repositorio CRUD 15 (`SedeConfigRepository`) y semilla transaccional (`seedInitialData`).

---

## 2. Scripts Disponibles

```bash
# Instalar dependencias
npm install

# Regenerar esquema SQLite 3FN limpio e insertar sede central (Valencia, 25 km, 20 min)
npm run db:setup
npm run db:seed

# Ejecutar suite de pruebas y reporte de cobertura V8
npm test
npm run test:coverage

# Comprobación estricta de tipos y build de producción
npm run type-check
npm run build
```

---

## 3. Certificación Base 3FN (`ECK-7` · `ECK-8` · `ECK-9`)

* **Esquema 3FN (`ECK-7`):** 17 tablas físicas verificadas con integridad referencial (`PRAGMA foreign_keys = ON`), restricciones `CHECK` (`0 < radio_max_km <= 25.0`, `margen_minutos >= 0`) y CRUD 15 completo (`configuracion_sede`).
* **Arnés de Pruebas y Trazabilidad (`ECK-8`):** Vitest + TypeScript configurados en `< 1 s`, helper SQLite `:memory:` aislado (`createTestDatabase` / `closeTestDatabase`), smoke tests CRUD 15 y catálogo formal `CU-01`..`CU-16` mapeado a claves Jira `ECK-*`.
* **Validación QA Base (`ECK-9`):** Suite `PRU-02` (`test/qa/pru_02_schema_certification.test.ts`) y pruebas de valores límite (`test/qa/crud15_boundary_rules.test.ts`) certificando **6 archivos / 17 pruebas en verde**.

---

## 4. Cierre y Certificación del Sprint 1 (`ECK-10` · `ECK-11` · `ECK-12`)

* **Módulo Familiar (`ECK-10`):** CRUD 01 (`familias`), validación de cobertura presencial/online (`radio_max_km <= 25 km`), API `/api/familias` y catálogo visual en `/familias`.
* **Menores y Alérgenos (`ECK-11`):** Calculadora pura `calculateChildAge` en 3FN (`LACTANTE_0_2` `+30%`, `INFANTIL_3_5` `+15%`, `ESCOLAR_MAYOR_5` `+0%`), CRUD 02 (`menores`), CRUD 03 (`alergenos_menores`), APIs `/api/menores` + `/api/alergenos` y expediente adaptativo en `/menores`.
* **Validación Final Sprint 1 (`ECK-12`):** Suite unitaria `PRU-01` (`test/unit/age_calculator.test.ts`), integración relacional 3FN `PRU-02` (`test/integration/modulo_01_familias_menores.test.ts`) e [Informe de Avance del Sprint 1](./informes/SPRINT_1_INFORME_AVANCE.md) (**15 suites / 43 pruebas en verde**, `tsc --noEmit` y `next build` OK).

---

## 5. Cierre y Certificación del Sprint 2 (`ECK-13` · `ECK-14` · `ECK-15`)

* **Servicios y Tarifas Dinámicas (`ECK-13`):** CRUD 04 (`servicios`), CRUD 05 (`tarifas_edad`), motor `PricingCalculationEngine` en céntimos enteros (`+30%` lactantes, `+15%` infantil, `0%` >5 años), APIs `/api/servicios` + `/api/tarifas-edad` + `/api/tarifas-edad/cotizar` y panel + simulador en vivo en `/tarifas`.
* **Materias Escolares y Catálogo Público (`ECK-14`):** CRUD 06 (`materias_apoyo`), compatibilidad referencial `ServicioMateriaEligibilityService` (prohibiendo asignaturas en `SRV_NINERA`), catálogo público en `/catalogo` y APIs `/api/materias` + `/api/tarifas/calcular`.
* **Validación Final Sprint 2 (`ECK-15`):** Suite `PRU-01` (`test/unit/pricing_engine.test.ts`), integración 3FN CRUD 01..06 `PRU-02` (`test/integration/modulo_02_catalogo_tarifas.test.ts`) e [Informe de Avance del Sprint 2](./informes/SPRINT_2_INFORME_AVANCE.md) (**24 suites / 64 pruebas en verde**, `tsc --noEmit` y `next build` OK).

---

## 6. Cierre y Certificación del Sprint 3 (`ECK-16` · `ECK-17` · `ECK-18`)

* **Calendario Reactivo y Turnos (`ECK-16`):** CRUD 07 (`citas`), CRUD 08 (`franjas_horarias`), generador `VirtualMeetingLinkService` (Meet/Zoom en `SRV_CLASE_ONLINE`), APIs `/api/citas` + `/api/franjas` e interfaz semanal/mensual en `/calendario`.
* **Zonas Viales y Motor Autónomo `P01` (`ECK-17`):** CRUD 09 (`zonas_desplazamiento` <= 25 km), CRUD 10 (`bloqueos_viales`), transacciones ACID `P01RoadMovementEngine` (cita + 2 bloqueos de 20 min), sincronización en cascada `P01AgendaSyncService` y APIs `/api/citas/p01`.
* **Validación Final Sprint 3 (`ECK-18`):** Suites `PRU-03` (`test/qa/pru_03_distance_limit.test.ts`), `PRU-04` (`test/qa/pru_04_vial_blocks.test.ts`), `PRU-06` (`test/qa/pru_06_calendar_anticollision_ui.test.ts`) e [Informe de Avance del Sprint 3](./informes/SPRINT_3_INFORME_AVANCE.md) (**35 suites / 85 pruebas en verde**, `tsc --noEmit` y `next build` OK).
