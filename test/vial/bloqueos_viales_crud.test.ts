import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import {
  BloqueoVialNotFoundError,
  BloqueosVialesService,
  shiftTimeMinutes,
} from '@/core/services/BloqueosVialesService.ts';
import { CitaNotFoundError, CitaService } from '@/core/services/CitaService.ts';
import { FamiliaService } from '@/core/services/FamiliaService.ts';
import { MenorService } from '@/core/services/MenorService.ts';
import { ServicioService } from '@/core/services/ServicioService.ts';
import { BloqueoVialRepository } from '@/infrastructure/repositories/BloqueoVialRepository.ts';
import { CitaRepository } from '@/infrastructure/repositories/CitaRepository.ts';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository.ts';
import { MenorRepository } from '@/infrastructure/repositories/MenorRepository.ts';
import { ServicioRepository } from '@/infrastructure/repositories/ServicioRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('CRUD 10 Bloqueos Viales (ECK-66 / SUB-402-02)', () => {
  let db: DatabaseSync;
  let bloqueosService: BloqueosVialesService;
  let citaService: CitaService;
  let idCita: number;

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    const familiaRepo = new FamiliaRepository(db);
    const menorRepo = new MenorRepository(db);
    const servicioRepo = new ServicioRepository(db);
    const citaRepo = new CitaRepository(db);
    const bloqueoRepo = new BloqueoVialRepository(db);

    const fam = new FamiliaService(familiaRepo).crearFamilia({
      nombre_titular: 'Óscar',
      apellidos_titular: 'Navas',
      dni_nie: '44332211W',
      email: 'oscar@educare.es',
      telefono: '611445566',
      direccion_postal: 'Calle San Vicente 90',
      codigo_postal: '46007',
      distancia_sede_km: 8.5,
    });
    const menor = new MenorService(menorRepo, familiaRepo).crearMenor(
      {
        id_familia: fam.id_familia!,
        nombre: 'Noel',
        apellidos: 'Navas',
        fecha_nacimiento: '2023-05-12',
      },
      '2026-12-13'
    );
    const srvSvc = new ServicioService(servicioRepo);
    srvSvc.inicializarCatalogoBase();
    const ninera = srvSvc.obtenerPorCodigo('SRV_NINERA');

    citaService = new CitaService(citaRepo, familiaRepo, menorRepo, servicioRepo);
    bloqueosService = new BloqueosVialesService(bloqueoRepo, citaRepo);

    const cita = citaService.crearCita({
      id_familia: fam.id_familia!,
      id_menor: menor.id_menor!,
      id_servicio: ninera.id_servicio!,
      fecha_cita: '2026-12-15',
      hora_inicio: '16:00',
      hora_fin: '18:00',
    });
    idCita = cita.id_cita!;
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('crea, consulta, actualiza y libera bloqueos viales vinculados a cita con aritmética ±20 min', () => {
    expect(shiftTimeMinutes('16:00', -20)).toBe('15:40');
    expect(shiftTimeMinutes('18:00', 20)).toBe('18:20');

    const previo = bloqueosService.crearBloqueo({
      id_cita: idCita,
      tipo_bloqueo: 'PREVIO_20MIN',
      fecha_bloqueo: '2026-12-15',
      hora_inicio: '15:40',
      hora_fin: '16:00',
    });
    const posterior = bloqueosService.crearBloqueo({
      id_cita: idCita,
      tipo_bloqueo: 'POSTERIOR_20MIN',
      fecha_bloqueo: '2026-12-15',
      hora_inicio: '18:00',
      hora_fin: '18:20',
    });

    expect(bloqueosService.listarPorCita(idCita)).toHaveLength(2);
    expect(bloqueosService.listarBloqueos({ fecha_bloqueo: '2026-12-15' })).toHaveLength(2);

    const actualizado = bloqueosService.actualizarBloqueo(posterior.id_bloqueo!, {
      hora_fin: '18:25',
      motivo: 'Ajuste tráfico denso',
    });
    expect(actualizado.hora_fin).toBe('18:25');

    expect(bloqueosService.liberarPorCita(idCita)).toBe(2);
    expect(bloqueosService.listarPorCita(idCita)).toHaveLength(0);
    expect(() => bloqueosService.obtenerPorId(previo.id_bloqueo!)).toThrow(
      BloqueoVialNotFoundError
    );
  });

  it('impide bloqueos huérfanos con id_cita inexistente', () => {
    expect(() =>
      bloqueosService.crearBloqueo({
        id_cita: 9999,
        tipo_bloqueo: 'PREVIO_20MIN',
        fecha_bloqueo: '2026-12-15',
        hora_inicio: '15:40',
        hora_fin: '16:00',
      })
    ).toThrow(CitaNotFoundError);
  });
});
