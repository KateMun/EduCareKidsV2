# Informe de Avance — Sprint 2 (EduCare Kids V2)

- **Proyecto:** EduCare Kids V2 — Sistema Integral de Centro Infantil y Pedagógico
- **Sprint:** Sprint 2 (del `2026-11-26` al `2026-12-09`)
- **Ítem de Cierre Jira:** `ECK-15` (`#303` — `[VALIDACIÓN SPRINT 2] Certificación de pruebas de tarificación dinámica (PRU-01, PRU-02) e Informe de Avance Sprint 2`)
- **Subtarea:** `ECK-60` (`SUB-303-03`)
- **Hito Alcanzado:** **Certificación del 22 % del alcance práctico base funcional (CRUD 01 a CRUD 06 operativos)**
- **Velocidad:** **14 / 14 Story Points completados en Sprint 2** (**37 Story Points acumulados** entre Sprint 1 y Sprint 2)

---

## 1. Resumen de Velocidad y Cumplimiento del Backlog

| Clave Jira | ID Backlog | Resumen | SP | Estado |
| :--- | :---: | :--- | :---: | :---: |
| `ECK-13` | `#301` | Catálogo de servicios y motor de tarifas dinámicas según franja de edad del menor (M02 - CRUD 04 y 05) | **6** | Completada |
| `ECK-14` | `#302` | Gestión del catálogo de asignaturas y etapas escolares para apoyo educativo (M02 - CRUD 06) | **5** | Completada |
| `ECK-15` | `#303` | `[VALIDACIÓN SPRINT 2]` Certificación de pruebas de tarificación dinámica (`PRU-01`, `PRU-02`) e Informe de Avance | **3** | Completada |
| **TOTAL SPRINT 2** | — | **3 ítems padre · 11 subtareas técnicas** | **14 SP** | **100 %** |
| **ACUMULADO S1 + S2** | — | **9 ítems padre · 33 subtareas técnicas** | **37 SP** | **22 % Alcance Base** |

---

## 2. Certificación Técnica de los 6 Primeros CRUDs (M01 + M02)

### 2.1. Módulo M02 — Servicios, Tarifas Dinámicas y Materias (`CRUD 04`, `CRUD 05`, `CRUD 06`)
- **CRUD 04 (`servicios`):** Modalidades oficiales activas (`SRV_NINERA` 20.00 €/h presencial, `SRV_CLASE_PRES` 22.00 €/h presencial, `SRV_CLASE_ONLINE` 18.00 €/h remoto y `SRV_TUTORIA_ASINC` 15.00 €/h asíncrono) con baja lógica para proteger históricos.
- **CRUD 05 (`tarifas_edad`):** Tramos paramétricos en base de datos (`0–24 meses: +30%`, `25–60 meses: +15%`, `61–216 meses: 0%`) con validación `CHECK (porcentaje_recargo >= 0 AND porcentaje_recargo <= 100)` y prevención de intervalos solapados.
- **Motor `PricingCalculationEngine`:** Operación aritmética en céntimos enteros (`computeDynamicHourlyRate`) combinando tarifa base + cálculo de edad dinámica + tramo de recargo sin imprecisiones IEEE 754:
  - `20.00 EUR * 1.30 = 26.00 EUR/h` (Niñera a lactante de 18 meses).
  - `20.00 EUR * 1.15 = 23.00 EUR/h` (Niñera a menor de 4 años).
  - `22.00 EUR * 1.15 = 25.30 EUR/h` (Clase particular presencial a menor de 4 años).
  - `18.00 EUR * 1.00 = 18.00 EUR/h` (Clase online a escolar de 9 años).
- **CRUD 06 (`materias_apoyo`) y compatibilidad (`ServicioMateriaEligibilityService`):** Gestión por etapa (`INFANTIL`, `PRIMARIA`, `ESO`), rechazo estricto al asociar materias escolares al servicio asistencial `SRV_NINERA`, protección `ON DELETE RESTRICT` ante `entregas_tutoria`, catálogo público en `/catalogo` y panel + simulador reactivo en `/tarifas`.

---

## 3. Evidencia de Ejecución de Pruebas `PRU-01` y `PRU-02`

Resultados verificados en consola tras completar todas las subtareas técnicas del Sprint 2:

1. **Suite automatizada (`npm test` / `vitest run`):**
   - **24 archivos de prueba ejecutados — 24 pasados (0 fallidos)**
   - **64 tests individuales — 64 pasados (0 fallidos)**
   - Suites clave de certificación `ECK-15`:
     - `PRU-01` (`test/unit/pricing_engine.test.ts`): 2 tests (4 cotizaciones exactas al céntimo + límites temporales `24` vs `25` meses y `60` vs `61` meses).
     - `PRU-02` (`test/integration/modulo_02_catalogo_tarifas.test.ts`): 2 tests certificando CRUD 01..06 en SQLite 3FN con `INNER JOIN`, compatibilidad de materias, `PRAGMA foreign_keys = ON` y restricciones `CHECK`.
2. **Validación estricta de tipos (`npm run type-check` / `tsc --noEmit`):** código de salida `0`.
3. **Compilación Next.js 14.2.35 (`npm run build` / `next build`):** compilación completa de páginas y rutas API (`/tarifas`, `/catalogo`, `/api/servicios`, `/api/tarifas-edad`, `/api/materias`, `/api/tarifas/calcular`) con código de salida `0`.

---

## 4. Planificación Detallada del Sprint 3

- **Período:** Del `2026-12-10` al `2026-12-18`
- **Velocidad Planificada:** **15 Story Points** (módulos **M03** + **M04** + motor autónomo **P01** + **QA**)
- **Objetivo:** Construir el calendario interactivo semanal/mensual con control de franjas horarias (`CRUD 07`, `CRUD 08`), definir zonas de desplazamiento (`CRUD 09`) e implementar el proceso autónomo **P01** (radio presencial `<= 25 km` e inserción automática de bloqueos viales de 20 minutos previos y posteriores en `CRUD 10`).

| ID Backlog | Tipo | Resumen del Entregable Planificado | Épica | SP | Prioridad |
| :---: | :---: | :--- | :---: | :---: | :---: |
| `#401` | `Historia` | Calendario interactivo semanal/mensual, reserva de citas y gestión de franjas horarias (M03 - CRUD 07 y 08) | Épica 3 | **6** | `Highest` |
| `#402` | `Historia` | Zonas viales, bloqueos de 20 min y motor autónomo P01 de validación de distancia `<= 25 km` (M04 - CRUD 09, 10 y P01) | Épica 3 | **6** | `Highest` |
| `#403` | `Tarea` | `[VALIDACIÓN SPRINT 3]` Ejecución de pruebas del motor autónomo P01 (`PRU-03`, `PRU-04`, `PRU-06`) e Informe de Avance Sprint 3 | Épica 6 | **3** | `Highest` |
| **TOTAL** | — | **3 Ítems Planificados para Sprint 3** | — | **15 SP** | — |
