# Informe de Avance — Sprint 3 (EduCare Kids V2)

- **Proyecto:** EduCare Kids V2 — Sistema Integral de Centro Infantil y Pedagógico
- **Sprint:** Sprint 3 (del `2026-12-10` al `2026-12-18`)
- **Ítem de Cierre Jira:** `ECK-18` (`#403` — `[VALIDACIÓN SPRINT 3] Ejecución de pruebas del motor autónomo P01 (PRU-03, PRU-04, PRU-06) e Informe de Avance Sprint 3`)
- **Subtarea:** `ECK-71` (`SUB-403-03`)
- **Velocidad:** **15 / 15 Story Points completados en Sprint 3** (**52 Story Points acumulados** en los Sprints 1, 2 y 3)

---

## 1. Resumen de Velocidad y Cumplimiento del Backlog

| Clave Jira | ID Backlog | Resumen | SP | Estado |
| :--- | :---: | :--- | :---: | :---: |
| `ECK-16` | `#401` | Calendario interactivo semanal/mensual, reserva de citas y gestión de franjas horarias (`M03 - CRUD 07 y 08`) | **6** | Completada |
| `ECK-17` | `#402` | Zonas viales, bloqueos de 20 min y motor autónomo `P01` de validación de distancia `<= 25 km` (`M04 - CRUD 09, 10 y P01`) | **6** | Completada |
| `ECK-18` | `#403` | `[VALIDACIÓN SPRINT 3]` Pruebas del motor autónomo `P01` (`PRU-03`, `PRU-04`, `PRU-06`) e Informe de Avance | **3** | Completada |
| **TOTAL SPRINT 3** | — | **3 ítems padre · 11 subtareas técnicas** | **15 SP** | **100 %** |
| **ACUMULADO S1 + S2 + S3** | — | **12 ítems padre · 44 subtareas técnicas** | **52 SP** | **Al día** |

---

## 2. Certificación Técnica de Agenda Reactiva (M03) y Motor Autónomo `P01` (M04)

### 2.1. Módulo M03 — Citas, Turnos Operativos y Aulas Virtuales (`CRUD 07`, `CRUD 08`)
- **CRUD 07 (`citas`):** Alta, lectura filtrada, reprogramación y cancelación lógica con algoritmo anti-solapamiento (`CONFLICT_SLOT_OCCUPIED` ante intersecciones `hora_inicio < nueva_fin AND hora_fin > nueva_inicio`).
- **CRUD 08 (`franjas_horarias`):** Parametrización semanal de apertura (`L-V 08:00–20:00`, `S 09:00–14:00`, `D` no laborable) rechazando reservas en días festivos o fuera de horario (`FranjaHorariaClosedError`).
- **Aulas virtuales (`VirtualMeetingLinkService`):** Generación automática con token criptográfico HTTPS (Google Meet o Zoom) exclusivamente para `SRV_CLASE_ONLINE`, manteniendo `enlace_reunion = NULL` en modalidades presenciales o asíncronas.
- **Calendario Interactivo (`/calendario`):** Cuadrícula semanal y mensual con codificación visual y bloqueo operativo (`disabled` + tooltip) para turnos ocupados, franjas cerradas y bloqueos viales `P01`.

### 2.2. Módulo M04 y Motor Autónomo `P01` (`CRUD 09`, `CRUD 10`, `P01RoadMovementEngine`, `P01AgendaSyncService`)
- **CRUD 09 (`zonas_desplazamiento`):** Tramos concéntricos (`0–5 km: 0 € / 10 min`, `5.01–15 km: 5 € / 20 min`, `15.01–25 km: 10 € / 25 min`) con barrera SQLite `CHECK (distancia_max_km <= 25.0)`.
- **CRUD 10 (`bloqueos_viales`):** Registro técnico dependiente por clave foránea (`ON DELETE CASCADE`) sobre `citas`.
- **Motor Autónomo `P01` (Transacción Atómica ACID en SQLite):**
  - Valida radio máximo de sede (`<= 25 km`); rechaza reservas presenciales fuera de cobertura con `OUT_OF_SERVICE_RADIUS_ERROR` (`HTTP 422`), permitiendo clases online/asíncronas sin bloqueos viales.
  - Ejecuta `BEGIN IMMEDIATE` ... `COMMIT` insertando la cita presencial junto a sus dos bloqueos de 20 minutos (`PREVIO_20MIN` y `POSTERIOR_20MIN`), garantizando `ROLLBACK` total ante cualquier error o colisión.
  - Sincronización en cascada al reprogramar o cancelar citas presenciales (liberación inmediata de `2 horas y 40 minutos` = `160 minutos` sin ventanas residuales).

---

## 3. Evidencia de Pruebas Automatizadas (`PRU-03`, `PRU-04`, `PRU-06`)

1. **Suite completa (`npm test` / `vitest run`):**
   - **35 archivos de prueba ejecutados — 35 pasados (0 fallidos)**
   - **85 tests individuales — 85 pasados (0 fallidos)**
   - Cobertura destacada de certificación Sprint 3:
     - `PRU-03` (`test/qa/pru_03_distance_limit.test.ts`): 2 tests (bloqueo estricto a 28 km en presencial vs aceptación a 25.00 km; vía libre en `SRV_CLASE_ONLINE` y `SRV_TUTORIA_ASINC`).
     - `PRU-04` (`test/qa/pru_04_vial_blocks.test.ts`): 1 test verificando que la cita presencial de `16:00–18:00` a 12 km genera exactamente `PREVIO_20MIN` (`15:40–16:00`) y `POSTERIOR_20MIN` (`18:00–18:20`).
     - `PRU-06` (`test/qa/pru_06_calendar_anticollision_ui.test.ts`): 2 tests certificando que los casilleros de `15:40` a `18:20` y días no laborables renderizan deshabilitados en `InteractiveCalendarGrid` sin disparar reservas.
2. **Validación estricta de tipos (`npm run type-check`):** código de salida `0`.
3. **Compilación de producción (`npm run build`):** compilación completa de Next.js 14.2.35 incluyendo `/calendario`, `/api/citas`, `/api/citas/p01`, `/api/citas/p01/[id]` y `/api/franjas`.

---

## 4. Planificación Detallada del Sprint 4

- **Período:** Del `2026-12-19` al `2026-12-27`
- **Velocidad Planificada:** **15 Story Points** (módulos **M05** + **M06** + motores autónomos **P02** y **P03** + **QA**)
- **Objetivo:** Implementar el monedero de bonos prepago (`CRUD 11`, `CRUD 12`) con procesos autónomos de débito por reserva (`P02`) y alerta de saldo `<= 2 h` (`P03`), habilitar el buzón de tutoría asíncrona (`CRUD 13`), el diario de cuidados infantiles (`CRUD 14`) y ejecutar la matriz consolidada `PRU-01` a `PRU-06`.

| ID Backlog | Tipo | Resumen del Entregable Planificado | Épica | SP | Prioridad |
| :---: | :---: | :--- | :---: | :---: | :---: |
| `#501` | `Historia` | Catálogo de bonos prepago, saldos familiares y procesos autónomos de débito y alerta `<= 2h` (`M05 - CRUD 11, 12, P02, P03`) | Épica 4 | **6** | `High` |
| `#502` | `Historia` | Buzón de entregas de tutoría asíncrona y registro de diario de cuidados infantiles (`M06 - CRUD 13 y 14`) | Épica 4 | **5** | `Medium` |
| `#503` | `Tarea` | `[VALIDACIÓN SPRINT 4]` Auditoría de código, ejecución integral de Matriz de Pruebas (`PRU-01` a `PRU-06`) e Informe Sprint 4 | Épica 6 | **4** | `Highest` |
| **TOTAL** | — | **3 Ítems Planificados para Sprint 4** | — | **15 SP** | — |
