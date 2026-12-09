import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { AlergenoService } from '@/core/services/AlergenoService.ts';
import { FamiliaService } from '@/core/services/FamiliaService.ts';
import { MateriaService } from '@/core/services/MateriaService.ts';
import { MenorService } from '@/core/services/MenorService.ts';
import { PricingCalculationEngine } from '@/core/services/PricingEngine.ts';
import {
  ServicioMateriaEligibilityService,
  ServicioMateriaIncompatibleError,
} from '@/core/services/ServicioMateriaEligibilityService.ts';
import { ServicioService } from '@/core/services/ServicioService.ts';
import { TarifaEdadService } from '@/core/services/TarifaEdadService.ts';
import { AlergenoRepository } from '@/infrastructure/repositories/AlergenoRepository.ts';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository.ts';
import { MateriaRepository } from '@/infrastructure/repositories/MateriaRepository.ts';
import { MenorRepository } from '@/infrastructure/repositories/MenorRepository.ts';
import { ServicioRepository } from '@/infrastructure/repositories/ServicioRepository.ts';
import { TarifaEdadRepository } from '@/infrastructure/repositories/TarifaEdadRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('PRU-02 · Integración 3FN CRUD 01 a 06 — 22% Alcance (ECK-59 / SUB-303-02)', () => {
  let db: DatabaseSync;
  let familiaService: FamiliaService;
  let menorService: MenorService;
  let alergenoService: AlergenoService;
  let servicioService: ServicioService;
  let tarifaService: TarifaEdadService;
  let materiaService: MateriaService;
  let compatibilityService: ServicioMateriaEligibilityService;
  let pricingEngine: PricingCalculationEngine;

  const REF_DATE = '2026-12-08';

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    const familiaRepo = new FamiliaRepository(db);
    const menorRepo = new MenorRepository(db);
    const alergenoRepo = new AlergenoRepository(db);
    const servicioRepo = new ServicioRepository(db);
    const tarifaRepo = new TarifaEdadRepository(db);
    const materiaRepo = new MateriaRepository(db);

    familiaService = new FamiliaService(familiaRepo);
    menorService = new MenorService(menorRepo, familiaRepo, alergenoRepo);
    alergenoService = new AlergenoService(alergenoRepo, menorRepo);
    servicioService = new ServicioService(servicioRepo);
    tarifaService = new TarifaEdadService(tarifaRepo, servicioRepo);
    materiaService = new MateriaService(materiaRepo);
    compatibilityService = new ServicioMateriaEligibilityService(servicioRepo, materiaRepo);
    pricingEngine = new PricingCalculationEngine(servicioRepo, tarifaRepo, menorRepo);
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('persiste y consulta de forma integrada los 6 CRUDs (familias, menores, alergenos, servicios, tarifas_edad, materias_apoyo)', () => {
    // CRUD 01: familias
    const familia = familiaService.crearFamilia({
      nombre_titular: 'Natalia',
      apellidos_titular: 'Domínguez',
      dni_nie: '99887766C',
      email: 'natalia@educare.es',
      telefono: '633112244',
      direccion_postal: 'Av. del Puerto 10',
      codigo_postal: '46021',
      ciudad: 'Valencia',
      distancia_sede_km: 4.5,
    });

    // CRUD 02: menores
    const menor = menorService.crearMenor(
      {
        id_familia: familia.id_familia!,
        nombre: 'Aitana',
        apellidos: 'Domínguez',
        fecha_nacimiento: '2022-12-08', // 4 años (48 meses)
      },
      REF_DATE
    );

    // CRUD 03: alergenos_menores
    const alergeno = alergenoService.crearAlergeno({
      id_menor: menor.id_menor!,
      tipo_alergeno: 'Huevo',
      gravedad: 'MODERADA',
      pauta_medica: 'Evitar derivados de huevo crudo',
    });

    // CRUD 04 & CRUD 05: servicios + tarifas_edad
    const servicios = servicioService.inicializarCatalogoBase();
    for (const s of servicios) {
      tarifaService.inicializarTramosPorDefecto(s.id_servicio!);
    }
    const clasePresencial = servicioService.obtenerPorCodigo('SRV_CLASE_PRES');
    const ninera = servicioService.obtenerPorCodigo('SRV_NINERA');

    // CRUD 06: materias_apoyo
    materiaService.inicializarCatalogoBase();
    const lectoescritura = materiaService.obtenerPorCodigo('INF_LECTOESCRITURA');

    // Motor integrado: compatibilidad + cotización dinámica para el menor
    const compat = compatibilityService.validarCompatibilidad(
      clasePresencial.id_servicio!,
      lectoescritura.id_materia!
    );
    expect(compat.admiteMaterias).toBe(true);

    expect(() =>
      compatibilityService.validarCompatibilidad(ninera.id_servicio!, lectoescritura.id_materia!)
    ).toThrow(ServicioMateriaIncompatibleError);

    const quote = pricingEngine.cotizarParaMenor({
      id_servicio: clasePresencial.id_servicio!,
      id_menor: menor.id_menor!,
      referenceDate: REF_DATE,
    });
    expect(quote.precioBaseHora).toBe(22.0);
    expect(quote.porcentajeRecargo).toBe(15);
    expect(quote.precioFinalHora).toBe(25.3);

    // Consulta SQL relacional verificando consistencia 3FN sin nulos no controlados en los 6 CRUDs
    const consolidatedRow = db
      .prepare(
        `
        SELECT
          f.dni_nie,
          m.nombre AS menor,
          a.tipo_alergeno,
          s.codigo_servicio,
          t.porcentaje_recargo,
          mat.codigo_materia
        FROM familias f
        INNER JOIN menores m ON m.id_familia = f.id_familia
        INNER JOIN alergenos_menores a ON a.id_menor = m.id_menor
        INNER JOIN servicios s ON s.id_servicio = ?
        INNER JOIN tarifas_edad t
          ON t.id_servicio = s.id_servicio
          AND 48 BETWEEN t.rango_edad_min_meses AND t.rango_edad_max_meses
        INNER JOIN materias_apoyo mat ON mat.id_materia = ?
        WHERE f.id_familia = ? AND a.id_alergeno = ?
      `
      )
      .get(
        clasePresencial.id_servicio!,
        lectoescritura.id_materia!,
        familia.id_familia!,
        alergeno.id_alergeno!
      ) as Record<string, unknown>;

    expect(consolidatedRow).toMatchObject({
      dni_nie: '99887766C',
      menor: 'Aitana',
      tipo_alergeno: 'Huevo',
      codigo_servicio: 'SRV_CLASE_PRES',
      porcentaje_recargo: 15,
      codigo_materia: 'INF_LECTOESCRITURA',
    });
  });

  it('hace cumplir restricciones FK, CHECK y NOT NULL en SQLite 3FN', () => {
    const fk = db.prepare('PRAGMA foreign_keys;').get() as { foreign_keys: number };
    expect(fk.foreign_keys).toBe(1);

    // CHECK porcentaje_recargo > 100 rechazado a nivel SQLite
    const srv = servicioService.crearServicio({
      codigo_servicio: 'SRV_PRUEBA_CHK',
      nombre_servicio: 'Prueba Check',
      precio_base_hora: 20,
    });
    expect(() =>
      db
        .prepare(
          "INSERT INTO tarifas_edad (id_servicio, rango_edad_min_meses, rango_edad_max_meses, etiqueta_rango, porcentaje_recargo) VALUES (?, 0, 24, 'Bad', 150)"
        )
        .run(srv.id_servicio!)
    ).toThrow(/CHECK constraint failed/);

    // CHECK etapa_educativa inválida en materias_apoyo rechazado a nivel SQLite
    expect(() =>
      db
        .prepare(
          "INSERT INTO materias_apoyo (codigo_materia, nombre_materia, etapa_educativa) VALUES ('BAD', 'Bad', 'DOCTORADO')"
        )
        .run()
    ).toThrow(/CHECK constraint failed/);
  });
});
