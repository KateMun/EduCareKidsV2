import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('PRU-02 Inicial: Certificación de Claves Foráneas y Restricciones 3FN (ECK-36 / SUB-103-01)', () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = createTestDatabase({ seed: false });
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('contiene en sqlite_master las 16 tablas funcionales CRUD más auditoria_eventos (17 en total) y sus índices', () => {
    const tables = (
      db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC;")
        .all() as Array<{ name: string }>
    ).map((r) => r.name);

    expect(tables).toEqual([
      'alergenos_menores',
      'auditoria_eventos',
      'bloqueos_viales',
      'bonos_familias',
      'catalogo_bonos',
      'citas',
      'configuracion_sede',
      'entregas_tutoria',
      'facturas_usuarios',
      'familias',
      'franjas_horarias',
      'materias_apoyo',
      'menores',
      'registros_cuidados',
      'servicios',
      'tarifas_edad',
      'zonas_desplazamiento',
    ]);

    const indexes = (
      db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_%' ORDER BY name ASC;")
        .all() as Array<{ name: string }>
    ).map((r) => r.name);

    for (const expectedIdx of [
      'idx_sede_activo',
      'idx_menores_familia',
      'idx_alergenos_menor',
      'idx_tarifas_servicio',
      'idx_citas_fecha_estado',
      'idx_citas_familia',
      'idx_bloqueos_fecha',
      'idx_bonos_familia_estado',
      'idx_cuidados_cita_menor',
      'idx_facturas_familia',
    ]) {
      expect(indexes).toContain(expectedIdx);
    }
  });

  it('mantiene PRAGMA foreign_keys = ON y rechaza registros huérfanos en relaciones FK', () => {
    const fk = db.prepare('PRAGMA foreign_keys;').get() as { foreign_keys: number };
    expect(fk.foreign_keys).toBe(1);

    // Menor sin familia
    expect(() => {
      db.prepare(
        "INSERT INTO menores (id_familia, nombre, apellidos, fecha_nacimiento) VALUES (9999, 'Lucas', 'Gómez', '2023-05-10')"
      ).run();
    }).toThrow(/FOREIGN KEY constraint failed/);

    // Alérgeno sin menor
    expect(() => {
      db.prepare(
        "INSERT INTO alergenos_menores (id_menor, tipo_alergeno, gravedad, pauta_medica) VALUES (8888, 'Lactosa', 'MODERADA', 'Evitar lácteos')"
      ).run();
    }).toThrow(/FOREIGN KEY constraint failed/);

    // Bloqueo vial sin cita
    expect(() => {
      db.prepare(
        "INSERT INTO bloqueos_viales (id_cita, tipo_bloqueo, fecha_bloqueo, hora_inicio, hora_fin) VALUES (7777, 'PREVIO_20MIN', '2026-12-12', '15:40', '16:00')"
      ).run();
    }).toThrow(/FOREIGN KEY constraint failed/);

    // Factura sin familia
    expect(() => {
      db.prepare(
        "INSERT INTO facturas_usuarios (numero_factura, id_familia, importe_base, total_neto) VALUES ('FAC-2026-0001', 6666, 20.0, 24.2)"
      ).run();
    }).toThrow(/FOREIGN KEY constraint failed/);
  });

  it('verifica políticas ON DELETE RESTRICT (familias -> menores) y ON DELETE CASCADE (menores -> alergenos_menores)', () => {
    const famRes = db
      .prepare(
        "INSERT INTO familias (nombre_titular, apellidos_titular, dni_nie, email, telefono, direccion_postal, codigo_postal) VALUES ('Ana', 'Pérez', '12345678Z', 'ana@test.es', '600111222', 'Calle Sol 1', '46001')"
      )
      .run();
    const famId = Number(famRes.lastInsertRowid);

    const menRes = db
      .prepare("INSERT INTO menores (id_familia, nombre, apellidos, fecha_nacimiento) VALUES (?, 'Leo', 'Pérez', '2024-01-15')")
      .run(famId);
    const menorId = Number(menRes.lastInsertRowid);

    db.prepare(
      "INSERT INTO alergenos_menores (id_menor, tipo_alergeno, gravedad, pauta_medica) VALUES (?, 'Huevo', 'GRAVE', 'Evitar huevo')"
    ).run(menorId);

    // No se puede eliminar físicamente una familia con menores vinculados (ON DELETE RESTRICT)
    expect(() => {
      db.prepare('DELETE FROM familias WHERE id_familia = ?').run(famId);
    }).toThrow(/FOREIGN KEY constraint failed/);

    // Si se elimina el menor directamente, sus alérgenos se limpian en cascada (ON DELETE CASCADE)
    db.prepare('DELETE FROM menores WHERE id_menor = ?').run(menorId);
    const remainingAlergenos = (
      db.prepare('SELECT COUNT(*) AS c FROM alergenos_menores WHERE id_menor = ?').get(menorId) as { c: number }
    ).c;
    expect(remainingAlergenos).toBe(0);
  });

  it('garantiza tipos SQL estrictos en columnas críticas de configuracion_sede, familias, menores, citas y facturas', () => {
    const assertColumnTypes = (tableName: string, expected: Record<string, string>) => {
      const cols = db.prepare(`PRAGMA table_info(${tableName});`).all() as Array<{ name: string; type: string }>;
      const map = new Map(cols.map((c) => [c.name, c.type]));
      for (const [col, sqlType] of Object.entries(expected)) {
        expect(map.get(col)).toBe(sqlType);
      }
    };

    assertColumnTypes('configuracion_sede', {
      id_sede: 'INTEGER',
      nombre_sede: 'TEXT',
      radio_max_km: 'REAL',
      margen_minutos: 'INTEGER',
      activo: 'INTEGER',
    });
    assertColumnTypes('familias', {
      id_familia: 'INTEGER',
      dni_nie: 'TEXT',
      distancia_sede_km: 'REAL',
      activo: 'INTEGER',
    });
    assertColumnTypes('menores', {
      id_menor: 'INTEGER',
      id_familia: 'INTEGER',
      fecha_nacimiento: 'TEXT',
    });
    assertColumnTypes('citas', {
      id_cita: 'INTEGER',
      fecha_cita: 'TEXT',
      precio_calculado: 'REAL',
    });
    assertColumnTypes('facturas_usuarios', {
      id_factura: 'INTEGER',
      numero_factura: 'TEXT',
      total_neto: 'REAL',
    });
  });
});
