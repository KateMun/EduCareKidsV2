import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { CitaConflictError } from '@/core/services/CitaService.ts';
import { FamiliaService } from '@/core/services/FamiliaService.ts';
import { FranjaHorariaService } from '@/core/services/FranjaHorariaService.ts';
import { MenorService } from '@/core/services/MenorService.ts';
import {
  OUT_OF_SERVICE_RADIUS_ERROR,
  OutOfServiceRadiusError,
  P01RoadMovementEngine,
} from '@/core/services/P01RoadMovementEngine.ts';
import { ServicioService } from '@/core/services/ServicioService.ts';
import { TarifaEdadService } from '@/core/services/TarifaEdadService.ts';
import { ZonaDesplazamientoService } from '@/core/services/ZonaDesplazamientoService.ts';
import { BloqueoVialRepository } from '@/infrastructure/repositories/BloqueoVialRepository.ts';
import { CitaRepository } from '@/infrastructure/repositories/CitaRepository.ts';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository.ts';
import { FranjaHorariaRepository } from '@/infrastructure/repositories/FranjaHorariaRepository.ts';
import { MenorRepository } from '@/infrastructure/repositories/MenorRepository.ts';
import { ServicioRepository } from '@/infrastructure/repositories/ServicioRepository.ts';
import { TarifaEdadRepository } from '@/infrastructure/repositories/TarifaEdadRepository.ts';
import { ZonaDesplazamientoRepository } from '@/infrastructure/repositories/ZonaDesplazamientoRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('Motor Autónomo P01 · Transacción Atómica ACID en SQLite (ECK-67 / SUB-402-03)', () => {
  let db: DatabaseSync;
  let engine: P01RoadMovementEngine;
  let citaRepo: CitaRepository;
  let bloqueoRepo: BloqueoVialRepository;
  let familiaService: FamiliaService;
  let menorService: MenorService;
  let idNinera: number;
  let idOnline: number;

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    const familiaRepo = new FamiliaRepository(db);
    const menorRepo = new MenorRepository(db);
    const servicioRepo = new ServicioRepository(db);
    const tarifaRepo = new TarifaEdadRepository(db);
    const zonaRepo = new ZonaDesplazamientoRepository(db);
    citaRepo = new CitaRepository(db);
    bloqueoRepo = new BloqueoVialRepository(db);

    familiaService = new FamiliaService(familiaRepo);
    menorService = new MenorService(menorRepo, familiaRepo);
    const servicioService = new ServicioService(servicioRepo);
    const tarifaService = new TarifaEdadService(tarifaRepo, servicioRepo);
    new FranjaHorariaService(new FranjaHorariaRepository(db)).inicializarTurnosPorDefecto();
    new ZonaDesplazamientoService(zonaRepo).inicializarZonasPorDefecto();

    const servicios = servicioService.inicializarCatalogoBase();
    for (const s of servicios) {
      tarifaService.inicializarTramosPorDefecto(s.id_servicio!);
    }

    idNinera = servicioService.obtenerPorCodigo('SRV_NINERA').id_servicio!;
    idOnline = servicioService.obtenerPorCodigo('SRV_CLASE_ONLINE').id_servicio!;
    engine = new P01RoadMovementEngine(db);
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('inserta atómicamente cita presencial + 2 bloqueos de 20 min y aplica suplemento de zona', () => {
    const fam12km = familiaService.crearFamilia({
      nombre_titular: 'Carmen',
      apellidos_titular: 'Pérez',
      dni_nie: '12345678Z',
      email: 'carmen.p@educare.es',
      telefono: '611223344',
      direccion_postal: 'Calle Mayor 10',
      codigo_postal: '46900',
      distancia_sede_km: 12,
    });
    const menor = menorService.crearMenor(
      {
        id_familia: fam12km.id_familia!,
        nombre: 'Gael',
        apellidos: 'Pérez',
        fecha_nacimiento: '2018-03-10',
      },
      '2026-12-15'
    );

    const result = engine.programarReservaConP01({
      id_familia: fam12km.id_familia!,
      id_menor: menor.id_menor!,
      id_servicio: idNinera,
      fecha_cita: '2026-12-15',
      hora_inicio: '16:00',
      hora_fin: '18:00',
      referenceDate: '2026-12-15',
    });

    expect(result.cita.id_cita).toBeGreaterThan(0);
    expect(result.cita.es_domicilio).toBe(1);
    expect(result.suplementoDesplazamiento).toBe(5);
    // 2h * 20 €/h = 40 € + 5 € zona (5.01-15 km) = 45 €
    expect(result.precioTotal).toBe(45);
    expect(result.bloqueos).toHaveLength(2);
    expect(result.bloqueos[0]).toMatchObject({
      tipo_bloqueo: 'PREVIO_20MIN',
      hora_inicio: '15:40',
      hora_fin: '16:00',
    });
    expect(result.bloqueos[1]).toMatchObject({
      tipo_bloqueo: 'POSTERIOR_20MIN',
      hora_inicio: '18:00',
      hora_fin: '18:20',
    });
  });

  it('aborta con OUT_OF_SERVICE_RADIUS_ERROR si > 25 km y garantiza ROLLBACK total ante fallos en mitad de transacción', () => {
    const fam28km = familiaService.crearFamilia({
      nombre_titular: 'Sergio',
      apellidos_titular: 'Torres',
      dni_nie: '87654321X',
      email: 'sergio.t@educare.es',
      telefono: '622334455',
      direccion_postal: 'Camino Real 50',
      codigo_postal: '46410',
      distancia_sede_km: 28,
    });
    const menor28 = menorService.crearMenor(
      {
        id_familia: fam28km.id_familia!,
        nombre: 'Alma',
        apellidos: 'Torres',
        fecha_nacimiento: '2020-01-10',
      },
      '2026-12-15'
    );

    expect(() =>
      engine.programarReservaConP01({
        id_familia: fam28km.id_familia!,
        id_menor: menor28.id_menor!,
        id_servicio: idNinera,
        fecha_cita: '2026-12-15',
        hora_inicio: '10:00',
        hora_fin: '11:00',
      })
    ).toThrow(OutOfServiceRadiusError);

    expect(citaRepo.count()).toBe(0);
    expect(bloqueoRepo.findAll()).toHaveLength(0);

    // Prueba de atomicidad ACID: fallo tras insertar la cita debe revertir también la cita (0 filas huérfanas)
    const fam5km = familiaService.crearFamilia({
      nombre_titular: 'Eva',
      apellidos_titular: 'Blasco',
      dni_nie: '33221100V',
      email: 'eva.b@educare.es',
      telefono: '633445566',
      direccion_postal: 'Calle Paz 3',
      codigo_postal: '46003',
      distancia_sede_km: 4.0,
    });
    const menor5km = menorService.crearMenor(
      {
        id_familia: fam5km.id_familia!,
        nombre: 'Eric',
        apellidos: 'Blasco',
        fecha_nacimiento: '2019-06-01',
      },
      '2026-12-15'
    );

    expect(() =>
      engine.programarReservaConP01(
        {
          id_familia: fam5km.id_familia!,
          id_menor: menor5km.id_menor!,
          id_servicio: idNinera,
          fecha_cita: '2026-12-15',
          hora_inicio: '10:00',
          hora_fin: '12:00',
        },
        () => {
          throw new Error('Fallo simulado antes de insertar bloqueos viales');
        }
      )
    ).toThrow(/Fallo simulado/);

    expect(citaRepo.count()).toBe(0);
    expect(bloqueoRepo.findAll()).toHaveLength(0);

    // Una reserva que choca con el margen vial (15:00-16:00 tras crear 16:00-18:00) se rechaza
    engine.programarReservaConP01({
      id_familia: fam5km.id_familia!,
      id_menor: menor5km.id_menor!,
      id_servicio: idNinera,
      fecha_cita: '2026-12-15',
      hora_inicio: '16:00',
      hora_fin: '18:00',
    });

    expect(() =>
      engine.programarReservaConP01({
        id_familia: fam5km.id_familia!,
        id_menor: menor5km.id_menor!,
        id_servicio: idNinera,
        fecha_cita: '2026-12-15',
        hora_inicio: '15:00',
        hora_fin: '16:00', // choca con 15:40-16:00
      })
    ).toThrow(CitaConflictError);

    // Misma familia a 28 km sí puede reservar clase online sin bloqueos viales ni error de radio
    const resOnline = engine.programarReservaConP01({
      id_familia: fam28km.id_familia!,
      id_menor: menor28.id_menor!,
      id_servicio: idOnline,
      fecha_cita: '2026-12-16',
      hora_inicio: '17:00',
      hora_fin: '18:00',
    });
    expect(resOnline.bloqueos).toHaveLength(0);
    expect(resOnline.enlaceReunion).toMatch(/^https:\/\/meet\.google\.com\//);
    expect(OUT_OF_SERVICE_RADIUS_ERROR).toBe('OUT_OF_SERVICE_RADIUS_ERROR');
  });
});
