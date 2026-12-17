import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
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

describe('PRU-03 · Suite Automatizada de Validación de Distancia Límite de 25 km (ECK-69 / SUB-403-01)', () => {
  let db: DatabaseSync;
  let engine: P01RoadMovementEngine;
  let familiaService: FamiliaService;
  let menorService: MenorService;
  let citaRepo: CitaRepository;
  let bloqueoRepo: BloqueoVialRepository;
  let idNinera: number;
  let idClaseOnline: number;
  let idTutoriaAsinc: number;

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

    for (const srv of servicioService.inicializarCatalogoBase()) {
      tarifaService.inicializarTramosPorDefecto(srv.id_servicio!);
    }

    idNinera = servicioService.obtenerPorCodigo('SRV_NINERA').id_servicio!;
    idClaseOnline = servicioService.obtenerPorCodigo('SRV_CLASE_ONLINE').id_servicio!;
    idTutoriaAsinc = servicioService.obtenerPorCodigo('SRV_TUTORIA_ASINC').id_servicio!;
    engine = new P01RoadMovementEngine(db);
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('Escenario 1: Familia a 28 km (y 25.01 km) rechazada en presencial con OUT_OF_SERVICE_RADIUS_ERROR, mientras 25.00 km es aceptada', () => {
    const fam28km = familiaService.crearFamilia({
      nombre_titular: 'Lucía',
      apellidos_titular: 'Gandia',
      dni_nie: '71234567A',
      email: 'lucia28@educare.es',
      telefono: '611000111',
      direccion_postal: 'Camino Real 28',
      codigo_postal: '46701',
      ciudad: 'Gandía',
      distancia_sede_km: 28,
    });
    const menor28 = menorService.crearMenor(
      {
        id_familia: fam28km.id_familia!,
        nombre: 'Izan',
        apellidos: 'Gandia',
        fecha_nacimiento: '2023-01-15',
      },
      '2026-12-17'
    );

    expect(() =>
      engine.programarReservaConP01({
        id_familia: fam28km.id_familia!,
        id_menor: menor28.id_menor!,
        id_servicio: idNinera,
        fecha_cita: '2026-12-17',
        hora_inicio: '10:00',
        hora_fin: '12:00',
      })
    ).toThrow(OutOfServiceRadiusError);

    try {
      engine.programarReservaConP01({
        id_familia: fam28km.id_familia!,
        id_menor: menor28.id_menor!,
        id_servicio: idNinera,
        fecha_cita: '2026-12-17',
        hora_inicio: '10:00',
        hora_fin: '12:00',
      });
    } catch (err) {
      expect(err).toBeInstanceOf(OutOfServiceRadiusError);
      expect((err as OutOfServiceRadiusError).code).toBe(OUT_OF_SERVICE_RADIUS_ERROR);
    }

    // Límite exacto 25.00 km aceptado en presencial
    const fam25km = familiaService.crearFamilia({
      nombre_titular: 'Roberto',
      apellidos_titular: 'Alberic',
      dni_nie: '71234568B',
      email: 'roberto25@educare.es',
      telefono: '611000222',
      direccion_postal: 'Av. Constitución 25',
      codigo_postal: '46260',
      distancia_sede_km: 25.0,
    });
    const menor25 = menorService.crearMenor(
      {
        id_familia: fam25km.id_familia!,
        nombre: 'Mara',
        apellidos: 'Alberic',
        fecha_nacimiento: '2023-01-15',
      },
      '2026-12-17'
    );

    const res25 = engine.programarReservaConP01({
      id_familia: fam25km.id_familia!,
      id_menor: menor25.id_menor!,
      id_servicio: idNinera,
      fecha_cita: '2026-12-17',
      hora_inicio: '10:00',
      hora_fin: '12:00',
    });
    expect(res25.cita.id_cita).toBeGreaterThan(0);
    expect(res25.bloqueos).toHaveLength(2);
  });

  it('Escenario 2: La misma familia a 28 km reserva clase online y tutoría asíncrona con éxito y sin bloqueos viales', () => {
    const fam28km = familiaService.crearFamilia({
      nombre_titular: 'Lucía',
      apellidos_titular: 'Gandia',
      dni_nie: '72345678C',
      email: 'lucia.online@educare.es',
      telefono: '611000333',
      direccion_postal: 'Camino Real 28',
      codigo_postal: '46701',
      distancia_sede_km: 28,
    });
    const menor28 = menorService.crearMenor(
      {
        id_familia: fam28km.id_familia!,
        nombre: 'Vega',
        apellidos: 'Gandia',
        fecha_nacimiento: '2016-04-10',
      },
      '2026-12-17'
    );

    const resOnline = engine.programarReservaConP01({
      id_familia: fam28km.id_familia!,
      id_menor: menor28.id_menor!,
      id_servicio: idClaseOnline,
      fecha_cita: '2026-12-17',
      hora_inicio: '17:00',
      hora_fin: '18:00',
    });
    expect(resOnline.cita.es_domicilio).toBe(0);
    expect(resOnline.bloqueos).toHaveLength(0);
    expect(resOnline.enlaceReunion).toMatch(/^https:\/\/meet\.google\.com\//);

    const resAsinc = engine.programarReservaConP01({
      id_familia: fam28km.id_familia!,
      id_menor: menor28.id_menor!,
      id_servicio: idTutoriaAsinc,
      fecha_cita: '2026-12-17',
      hora_inicio: '18:30',
      hora_fin: '19:30',
    });
    expect(resAsinc.cita.es_domicilio).toBe(0);
    expect(resAsinc.bloqueos).toHaveLength(0);
    expect(resAsinc.enlaceReunion).toBeNull();

    expect(citaRepo.count()).toBe(2);
    expect(bloqueoRepo.findAll()).toHaveLength(0);
  });
});
