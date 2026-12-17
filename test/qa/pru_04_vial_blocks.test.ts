import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { FamiliaService } from '@/core/services/FamiliaService.ts';
import { FranjaHorariaService } from '@/core/services/FranjaHorariaService.ts';
import { MenorService } from '@/core/services/MenorService.ts';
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

describe('PRU-04 · Suite Automatizada de Inserción de Bloqueos Viales de 20 min (ECK-70 / SUB-403-02)', () => {
  let db: DatabaseSync;
  let engine: P01RoadMovementEngine;
  let citaRepo: CitaRepository;
  let bloqueoRepo: BloqueoVialRepository;
  let idFamilia12Km: number;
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

    const fam = new FamiliaService(familiaRepo).crearFamilia({
      nombre_titular: 'Laura',
      apellidos_titular: 'Alboraya',
      dni_nie: '81234567D',
      email: 'laura12@educare.es',
      telefono: '622000444',
      direccion_postal: 'Av. Horchata 12',
      codigo_postal: '46120',
      ciudad: 'Alboraya',
      distancia_sede_km: 12,
    });
    idFamilia12Km = fam.id_familia!;

    const menor = new MenorService(menorRepo, familiaRepo).crearMenor(
      {
        id_familia: idFamilia12Km,
        nombre: 'Marc',
        apellidos: 'Alboraya',
        fecha_nacimiento: '2022-12-17',
      },
      '2026-12-17'
    );
    idMenor = menor.id_menor!;

    const servicioService = new ServicioService(servicioRepo);
    const tarifaService = new TarifaEdadService(tarifaRepo, servicioRepo);
    new FranjaHorariaService(new FranjaHorariaRepository(db)).inicializarTurnosPorDefecto();
    new ZonaDesplazamientoService(zonaRepo).inicializarZonasPorDefecto();

    for (const srv of servicioService.inicializarCatalogoBase()) {
      tarifaService.inicializarTramosPorDefecto(srv.id_servicio!);
    }
    idNinera = servicioService.obtenerPorCodigo('SRV_NINERA').id_servicio!;
    engine = new P01RoadMovementEngine(db);
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('Escenario oficial 12 km (16:00-18:00): inserta cita + exactamente 2 bloqueos 15:40-16:00 y 18:00-18:20', () => {
    const res = engine.programarReservaConP01({
      id_familia: idFamilia12Km,
      id_menor: idMenor,
      id_servicio: idNinera,
      fecha_cita: '2026-12-17',
      hora_inicio: '16:00',
      hora_fin: '18:00',
      referenceDate: '2026-12-17',
    });

    // Aserción 1: Comprobar inserción persistida en tabla `citas`
    const citaPersistida = citaRepo.findById(res.cita.id_cita!);
    expect(citaPersistida).not.toBeNull();
    expect(citaPersistida?.fecha_cita).toBe('2026-12-17');
    expect(citaPersistida?.hora_inicio).toBe('16:00');
    expect(citaPersistida?.hora_fin).toBe('18:00');
    expect(citaPersistida?.es_domicilio).toBe(1);

    // Aserción 2: Consultar `bloqueos_viales` por `id_cita` y verificar exactamente 2 registros
    const bloqueos = bloqueoRepo.findByCitaId(res.cita.id_cita!);
    expect(bloqueos).toHaveLength(2);

    // Aserción 3: Primer registro tiene hora_inicio = '15:40' y hora_fin = '16:00'
    expect(bloqueos[0].tipo_bloqueo).toBe('PREVIO_20MIN');
    expect(bloqueos[0].hora_inicio).toBe('15:40');
    expect(bloqueos[0].hora_fin).toBe('16:00');

    // Aserción 4: Segundo registro tiene hora_inicio = '18:00' y hora_fin = '18:20'
    expect(bloqueos[1].tipo_bloqueo).toBe('POSTERIOR_20MIN');
    expect(bloqueos[1].hora_inicio).toBe('18:00');
    expect(bloqueos[1].hora_fin).toBe('18:20');
  });
});
