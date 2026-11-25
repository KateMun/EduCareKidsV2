import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { AlergenoService } from '@/core/services/AlergenoService.ts';
import { DistanceEligibilityService } from '@/core/services/DistanceEligibilityService.ts';
import { FamiliaService } from '@/core/services/FamiliaService.ts';
import { MenorService } from '@/core/services/MenorService.ts';
import { AlergenoRepository } from '@/infrastructure/repositories/AlergenoRepository.ts';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository.ts';
import { MenorRepository } from '@/infrastructure/repositories/MenorRepository.ts';
import { SedeConfigRepository } from '@/infrastructure/repositories/SedeConfigRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('PRU-02 · Integración 3FN Módulo M01 (CRUD 01 a 03) (ECK-48 / SUB-203-02)', () => {
  let db: DatabaseSync;
  let familiaService: FamiliaService;
  let menorService: MenorService;
  let alergenoService: AlergenoService;
  let eligibilityService: DistanceEligibilityService;

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    const sedeRepo = new SedeConfigRepository(db);
    const familiaRepo = new FamiliaRepository(db);
    const menorRepo = new MenorRepository(db);
    const alergenoRepo = new AlergenoRepository(db);

    familiaService = new FamiliaService(familiaRepo);
    menorService = new MenorService(menorRepo, familiaRepo, alergenoRepo);
    alergenoService = new AlergenoService(alergenoRepo, menorRepo);
    eligibilityService = new DistanceEligibilityService(sedeRepo);
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('ejecuta el ciclo completo Familia -> Menor -> 2 Alérgenos y valida consulta relacional JOIN 3FN', () => {
    const familia = familiaService.crearFamilia({
      nombre_titular: 'Beatriz',
      apellidos_titular: 'Molina Ortega',
      dni_nie: '44556677R',
      email: 'beatriz@educare.es',
      telefono: '644556677',
      direccion_postal: 'Calle Colón 42',
      codigo_postal: '46004',
      ciudad: 'Valencia',
      distancia_sede_km: 6.4,
    });

    const menor = menorService.crearMenor(
      {
        id_familia: familia.id_familia!,
        nombre: 'Martín',
        apellidos: 'Molina Ortega',
        fecha_nacimiento: '2025-05-24',
        observaciones: 'Control alimentario estricto',
      },
      '2026-11-24'
    );
    expect(menor.edad.decimalYears).toBe(1.5);
    expect(menor.edad.recargoPorcentaje).toBe(30);

    alergenoService.crearAlergeno({
      id_menor: menor.id_menor!,
      tipo_alergeno: 'Frutos secos',
      gravedad: 'ANAFILACTICA',
      pauta_medica: 'Protocolo emergencia escolar y vigilancia directa',
      medicacion_urgencia: 'Autoinyector Adrenalina 0.15mg',
    });

    alergenoService.crearAlergeno({
      id_menor: menor.id_menor!,
      tipo_alergeno: 'Gluten',
      gravedad: 'MODERADA',
      pauta_medica: 'Menú certificado sin gluten',
    });

    const rows = db
      .prepare(
        `
        SELECT
          f.dni_nie,
          f.distancia_sede_km,
          m.nombre AS menor_nombre,
          m.fecha_nacimiento,
          a.tipo_alergeno,
          a.gravedad
        FROM familias f
        INNER JOIN menores m ON m.id_familia = f.id_familia
        INNER JOIN alergenos_menores a ON a.id_menor = m.id_menor
        WHERE f.id_familia = ? AND m.activo = 1 AND a.activo = 1
        ORDER BY a.id_alergeno ASC
      `
      )
      .all(familia.id_familia!) as Array<{
      dni_nie: string;
      distancia_sede_km: number;
      menor_nombre: string;
      fecha_nacimiento: string;
      tipo_alergeno: string;
      gravedad: string;
    }>;

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      dni_nie: '44556677R',
      menor_nombre: 'Martín',
      tipo_alergeno: 'Frutos secos',
      gravedad: 'ANAFILACTICA',
    });
    expect(rows[1]).toMatchObject({
      tipo_alergeno: 'Gluten',
      gravedad: 'MODERADA',
    });
  });

  it('rechaza eliminación física de familia con menor activo (ON DELETE RESTRICT) sin dejar huérfanos', () => {
    const familia = familiaService.crearFamilia({
      nombre_titular: 'Jorge',
      apellidos_titular: 'Ibarra Pardo',
      dni_nie: '33445566T',
      email: 'jorge@educare.es',
      telefono: '677889900',
      direccion_postal: 'Av. Blasco Ibáñez 19',
      codigo_postal: '46010',
      ciudad: 'Valencia',
      distancia_sede_km: 4.8,
    });

    const menor = menorService.crearMenor(
      {
        id_familia: familia.id_familia!,
        nombre: 'Clara',
        apellidos: 'Ibarra Pardo',
        fecha_nacimiento: '2022-11-24',
      },
      '2026-11-24'
    );
    expect(menor.edad.years).toBe(4);
    expect(menor.edad.recargoPorcentaje).toBe(15);

    expect(() =>
      db.prepare('DELETE FROM familias WHERE id_familia = ?').run(familia.id_familia!)
    ).toThrow(/FOREIGN KEY constraint failed/);

    expect(menorService.obtenerPorId(menor.id_menor!, '2026-11-24').id_familia).toBe(
      familia.id_familia
    );
  });

  it('valida elegibilidad presencial por distancia: 28 km = false y 12 km = true', () => {
    const lejana = familiaService.crearFamilia({
      nombre_titular: 'Raquel',
      apellidos_titular: 'Ferrer Díaz',
      dni_nie: '66778899N',
      email: 'raquel@educare.es',
      telefono: '655112233',
      direccion_postal: 'Av. del País Valencià 8',
      codigo_postal: '46600',
      ciudad: 'Alzira',
      distancia_sede_km: 28,
    });

    const cercana = familiaService.crearFamilia({
      nombre_titular: 'Pablo',
      apellidos_titular: 'Vidal Camps',
      dni_nie: '77889900M',
      email: 'pablo@educare.es',
      telefono: '666223344',
      direccion_postal: 'Calle Mayor 21',
      codigo_postal: '46900',
      ciudad: 'Torrent',
      distancia_sede_km: 12,
    });

    expect(eligibilityService.evaluarDistancia(lejana.distancia_sede_km).apto_presencial).toBe(
      false
    );
    expect(eligibilityService.evaluarDistancia(cercana.distancia_sede_km).apto_presencial).toBe(
      true
    );
  });
});
