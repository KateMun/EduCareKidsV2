# EduCare Kids V2 — Sistema Integral de Centro Infantil y Pedagógico

> **Arquitectura:** 3 Capas (Next.js 14 / React 18 · Node.js / TypeScript `strict` · SQLite 3FN nativo `node:sqlite`)  
> **Estado Actual:** Base arquitectónica 3FN del Sprint 1 certificada (`ECK-7`, `ECK-8`, `ECK-9` — **9 SP** | 6 suites / 17 tests en verde)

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
