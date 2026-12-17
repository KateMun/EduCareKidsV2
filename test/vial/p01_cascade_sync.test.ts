import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { CitaConflictError } from '@/core/services/CitaService.ts';
import { FamiliaService } from '@/core/services/FamiliaService.ts';
import { FranjaHorariaService } from '@/core/services/FranjaHorariaService.ts';
import { MenorService } from '@/core/services/MenorService.ts';
import { P01AgendaSyncService } from '@/core/services/P01AgendaSyncService.ts';
import { P01RoadMovementEngine } from '@/core/services/P01RoadMovementEngine.ts';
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

describe('Sincronización en Cascada P01 · Reprogramación y Anulación (ECK-68 / SUB-402-04)', () => {
  let db: DatabaseSync;
  let engine: P01RoadMovementEngine;
  let syncService: P01AgendaSyncService;
  let citaRepo: CitaRepository;
  let bloqueoRepo: BloqueoVialRepository;
  let idFamilia: number;
  let idMenor: number;
  let idNinera: number;

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    const familiaRepo = new FamiliaRepository(db);
    const menorRepo = new MenorRepository(db);
    const servicioRepo = new ServicioRepository(db);
    const tarifaRepo = new TarifaEdadRepository(db);
    const zonaRepo = new ZonaDesplazamientoRepository(db);
    citaRepo = new CitaRepository(db);
    bloqueoRepo = new BloqueoVialRepository(db);

    const familia = new FamiliaService(familiaRepo).crearFamilia({
      nombre_titular: 'Miriam',
      apellidos_titular: 'Vega',
      dni_nie: '55667788P',
      email: 'miriam@educare.es',
      telefono: '655667788',
      direccion_postal: 'Gran Vía 40',
      codigo_postal: '46005',
      distancia_sede_km: 10,
    });
    idFamilia = familia.id_familia!;

    const menor = new MenorService(menorRepo, familiaRepo).crearMenor(
      {
        id_familia: idFamilia,
        nombre: 'Noa',
        apellidos: 'Vega',
        fecha_nacimiento: '2021-07-20',
      },
      '2026-12-15'
    );
    idMenor = menor.id_menor!;

    const servicioService = new ServicioService(servicioRepo);
    const tarifaService = new TarifaEdadService(tarifaRepo, servicioRepo);
    new FranjaHorariaService(new FranjaHorariaRepository(db)).inicializarTurnosPorDefecto();
    new ZonaDesplazamientoService(zonaRepo).inicializarZonasPorDefecto();

    for (const s of servicioService.inicializarCatalogoBase()) {
      tarifaService.inicializarTramosPorDefecto(s.id_servicio!);
    }
    idNinera = servicioService.obtenerPorCodigo('SRV_NINERA').id_servicio!;

    engine = new P01RoadMovementEngine(db);
    syncService = new P01AgendaSyncService(db);
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('reprograma cita de 16:00-18:00 a 10:00-12:00 moviendo bloqueos a 09:40-10:00 y 12:00-12:20 sin residuales', () => {
    const inicial = engine.programarReservaConP01({
      id_familia: idFamilia,
      id_menor: idMenor,
      id_servicio: idNinera,
      fecha_cita: '2026-12-15',
      hora_inicio: '16:00',
      hora_fin: '18:00',
    });

    const reprogramada = syncService.reprogramarCitaConSincronizacion(
      inicial.cita.id_cita!,
      '2026-12-15',
      '10:00',
      '12:00'
    );

    expect(reprogramada.cita.hora_inicio).toBe('10:00');
    expect(reprogramada.cita.hora_fin).toBe('12:00');
    expect(reprogramada.bloqueos).toHaveLength(2);
    expect(reprogramada.bloqueos[0]).toMatchObject({
      tipo_bloqueo: 'PREVIO_20MIN',
      hora_inicio: '09:40',
      hora_fin: '10:00',
    });
    expect(reprogramada.bloqueos[1]).toMatchObject({
      tipo_bloqueo: 'POSTERIOR_20MIN',
      hora_inicio: '12:00',
      hora_fin: '12:20',
    });

    // La ventana antigua 15:40-18:20 queda completamente libre para otro cliente
    const nuevaEnTarde = engine.programarReservaConP01({
      id_familia: idFamilia,
      id_menor: idMenor,
      id_servicio: idNinera,
      fecha_cita: '2026-12-15',
      hora_inicio: '16:00',
      hora_fin: '17:30',
    });
    expect(nuevaEnTarde.cita.id_cita).toBeGreaterThan(0);

    // Intentar reprogramar la primera sobre el margen de la segunda -> ROLLBACK sin alterar horario 10:00-12:00
    expect(() =>
      syncService.reprogramarCitaConSincronizacion(
        inicial.cita.id_cita!,
        '2026-12-15',
        '14:00',
        '15:50' // 15:50 + 20m = 16:10 colisiona con 15:40-16:00
      )
    ).toThrow(CitaConflictError);

    expect(citaRepo.findById(inicial.cita.id_cita!)?.hora_inicio).toBe('10:00');
    expect(bloqueoRepo.findByCitaId(inicial.cita.id_cita!)[0].hora_inicio).toBe('09:40');
  });

  it('cancela la cita eliminando sus 2 bloqueos viales y liberando 2 horas y 40 minutos (160 min)', () => {
    const reserva = engine.programarReservaConP01({
      id_familia: idFamilia,
      id_menor: idMenor,
      id_servicio: idNinera,
      fecha_cita: '2026-12-16',
      hora_inicio: '16:00',
      hora_fin: '18:00',
    });

    const cancelacion = syncService.cancelarCitaConLiberacion(reserva.cita.id_cita!);
    expect(cancelacion.bloqueosEliminados).toBe(2);
    expect(cancelacion.minutosTotalesLiberados).toBe(160);
    expect(citaRepo.findById(reserva.cita.id_cita!)?.estado_cita).toBe('CANCELADA');
    expect(bloqueoRepo.findByCitaId(reserva.cita.id_cita!)).toHaveLength(0);
    expect(bloqueoRepo.findAll({ fecha_bloqueo: '2026-12-16' })).toHaveLength(0);
  });
});
