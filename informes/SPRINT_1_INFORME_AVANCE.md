# Informe de Avance — Sprint 1 (EduCare Kids V2)

- **Proyecto:** EduCare Kids V2 — Sistema Integral de Centro Infantil y Pedagógico
- **Sprint:** Sprint 1 (del `2026-11-16` al `2026-11-25`)
- **Ítem de Cierre Jira:** `ECK-12` (`#203` — `[VALIDACIÓN SPRINT 1] Ejecución de pruebas unitarias/integración de M01 (PRU-01, PRU-02) e Informe de Avance Sprint 1`)
- **Subtarea:** `ECK-49` (`SUB-203-03`)
- **Estado del Sprint:** Completado al 100 % (**23 / 23 Story Points**)

---

## 1. Resumen de Velocidad y Cumplimiento del Backlog

| Clave Jira | ID Backlog | Resumen | SP | Estado |
| :--- | :---: | :--- | :---: | :---: |
| `ECK-7` | `#101` | Diseño e implementación del esquema relacional 3FN en SQLite (16 tablas CRUD) y configuración de sede (M07 / CRUD 15) | **4** | Completada |
| `ECK-8` | `#102` | Definición de casos de uso (`CU-01`..`CU-16`), configuración del arnés Vitest y estructuración del backlog | **3** | Completada |
| `ECK-9` | `#103` | `[VALIDACIÓN BASE 3FN - SPRINT 1]` Certificación de esquema 3FN en SQLite y arquitectura base | **2** | Completada |
| **Subtotal Base** | — | **Cimentación y Arquitectura Base (3 Capas + 3FN)** | **9** | **100 %** |
| `ECK-10` | `#201` | Gestión de titulares familiares con dirección postal y validación estática de distancia a sede (M01 / CRUD 01) | **5** | Completada |
| `ECK-11` | `#202` | Gestión de fichas de menores con cálculo dinámico de edad y catálogo relacional de alérgenos (M01 / CRUD 02 y 03) | **6** | Completada |
| `ECK-12` | `#203` | `[VALIDACIÓN SPRINT 1]` Pruebas unitarias/integración de M01 (`PRU-01`, `PRU-02`) e Informe de Avance | **3** | Completada |
| **Subtotal M01** | — | **Módulo Familiar y Validación Clínica / QA** | **14** | **100 %** |
| **TOTAL SPRINT 1** | — | **6 ítems padre · 22 subtareas técnicas** | **23 SP** | **Completado** |

---

## 2. Certificación de los Módulos M01 y M07

### 2.1. Módulo M07 — Parametrización de Sede (`CRUD 15`)
- Esquema SQLite 3FN con `PRAGMA foreign_keys = ON` compuesto por **16 tablas CRUD** más `auditoria_eventos` (**17 tablas físicas**).
- Reglas de negocio validadas mediante restricciones `CHECK` y pruebas de dominio (`test/qa/crud15_boundary_rules.test.ts`, `test/qa/pru_02_schema_certification.test.ts`):
  - Radio máximo de cobertura presencial limitado estrictamente al intervalo `(0, 25.0]` km.
  - Margen mínimo de antelación entre reservas `>= 0` minutos.

### 2.2. Módulo M01 — Gestión Familiar, Menores y Alérgenos (`CRUD 01`, `CRUD 02`, `CRUD 03`)
- **CRUD 01 (`familias`):** Validación española de DNI/NIE, email único, teléfono, código postal y clasificación automática presencial/online respecto a `radio_max_km` (`DistanceEligibilityService`: `12 km -> apto`, `28 km -> solo online/asíncrono`).
- **CRUD 02 (`menores`):** Enlace relacional estricto con `familias` (`ON DELETE RESTRICT`), baja lógica (`activo = 0`) sin pérdida histórica y función pura `calculateChildAge` en 3FN con clasificación en tres franjas (`LACTANTE_0_2` `+30%`, `INFANTIL_3_5` `+15%`, `ESCOLAR_MAYOR_5` `+0%`).
- **CRUD 03 (`alergenos_menores`):** Catálogo clínico 1:N con pauta médica obligatoria (`NOT NULL`), medicación de urgencia exigida en nivel `ANAFILACTICA` y archivado lógico coherente al dar de baja un menor.
- **API REST e Interfaz Adaptativa:** Endpoints operativos bajo `/api/sede`, `/api/familias`, `/api/menores` y `/api/alergenos`, junto a las vistas `/`, `/familias` y `/menores`.

---

## 3. Evidencia de Ejecución de Pruebas y Compilación

Ejecución verificada en consola al cierre del Sprint 1:

1. **Suite automatizada (`npm test` / `vitest run`):**
   - **15 archivos de prueba ejecutados — 15 pasados (0 fallidos)**
   - **43 tests individuales — 43 pasados (0 fallidos)**
   - Cobertura destacada de validación QA (`ECK-12`):
     - `PRU-01` (`test/unit/age_calculator.test.ts`): 4 tests en verde (`18 meses -> 1.5 años / +30%`, `4 años -> +15%`, `0 días -> recién nacido`, transiciones en `2º` y `5º` cumpleaños).
     - `PRU-02` (`test/integration/modulo_01_familias_menores.test.ts`): 3 tests en verde (ciclo completo `Familia -> Menor -> 2 Alérgenos` con `INNER JOIN` 3FN, bloqueo `ON DELETE RESTRICT` y cobertura de distancia `28 km` vs `12 km`).
2. **Validación estricta de tipos (`npm run type-check` / `tsc --noEmit`):** finalizado con código de salida `0`.
3. **Compilación de producción (`npm run build` / `next build`):** compilación, verificación de tipos y generación de rutas de Next.js 14.2.35 completadas con código de salida `0`.

---

## 4. Planificación Detallada del Sprint 2

- **Período:** Del `2026-11-26` al `2026-12-09`
- **Velocidad Planificada:** **14 Story Points** (módulo **M02** + validación **QA**)
- **Objetivo:** Implementar el catálogo de 4 modalidades de servicio (`CRUD 04`), el motor de tarifas dinámicas según edad (`CRUD 05`: `+30%` lactantes 0-2 años, `+15%` infantil 3-5 años) y el catálogo de materias escolares por etapa (`CRUD 06`).

| ID Backlog | Tipo | Resumen del Entregable Planificado | Épica | SP | Prioridad |
| :---: | :---: | :--- | :---: | :---: | :---: |
| `#301` | `Historia` | Catálogo de servicios y motor de tarifas dinámicas según franja de edad del menor (M02 - CRUD 04 y 05) | Épica 2 | **6** | `Highest` |
| `#302` | `Historia` | Gestión del catálogo de asignaturas y etapas escolares (M02 - CRUD 06) | Épica 2 | **5** | `High` |
| `#303` | `Tarea` | `[VALIDACIÓN SPRINT 2]` Certificación de pruebas de tarificación dinámica (`PRU-01`, `PRU-02`) e Informe de Avance Sprint 2 | Épica 6 | **3** | `Highest` |
| **TOTAL** | — | **3 Ítems Planificados para Sprint 2** | — | **14 SP** | — |
