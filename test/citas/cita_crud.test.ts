import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import {
  CitaConflictError,
  CitaNotFoundError,
  CitaService,
  CitaValidationError,
} from '@/core/services/CitaService.ts';
import { FamiliaService } from '@/core/services/FamiliaService.ts';
import { MenorService } from '@/core/services/MenorService.ts';
import { ServicioService } from '@/core/services/ServicioService.ts';
import { CitaRepository } from '@/infrastructure/repositories/CitaRepository.ts';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository.ts';
import { MenorRepository } from '@/infrastructure/repositories/MenorRepository.ts';
import { ServicioRepository } from '@/infrastructure/repositories/ServicioRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('CRUD 07 Citas y Algoritmo Anti-Solapamiento (ECK-61 / SUB-401-01)', () => {
  let db: DatabaseSync;
  let citaService: CitaService;
  let idFamilia: number;
  let idMenor: number;
  let idServicio: number;

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    const familiaRepo = new FamiliaRepository(db);
    const menorRepo = new MenorRepository(db);
    const servicioRepo = new ServicioRepository(db);
    const citaRepo = new CitaRepository(db);

    const familiaService = new FamiliaService(familiaRepo);
    const menorService = new MenorService(menorRepo, familiaRepo);
    const servicioService = new ServicioService(servicioRepo);
    citaService = new CitaService(citaRepo, familiaRepo, menorRepo, servicioRepo);

    const fam = familiaService.crearFamilia({
      nombre_titular: 'Elena',
      apellidos_titular: 'Martín',
      dni_nie: '12344321Z',
      email: 'elena.martin@educare.es',
      telefono: '611223344',
      direccion_postal: 'Av. Cortes Valencianas 20',
      codigo_postal: '46015',
      distancia_sede_km: 5.0,
    });
    idFamilia = fam.id_familia!;

    const menor = menorService.crearMenor(
      {
        id_familia: idFamilia,
        nombre: 'Sofía',
        apellidos: 'Martín',
        fecha_nacimiento: '2022-06-15',
      },
      '2026-12-13'
    );
    idMenor = menor.id_menor!;

    servicioService.inicializarCatalogoBase();
    idServicio = servicioService.obtenerPorCodigo('SRV_CLASE_PRES').id_servicio!;
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('ejecuta CREATE, READ, UPDATE, detección de colisión CONFLICT_SLOT_OCCUPIED y cancelación que libera hueco', () => {
    const cita1 = citaService.crearCita({
      id_familia: idFamilia,
      id_menor: idMenor,
      id_servicio: idServicio,
      fecha_cita: '2026-12-14',
      hora_inicio: '10:00',
      hora_fin: '12:00',
      precio_calculado: 50.6,
    });

    expect(cita1.id_cita).toBeGreaterThan(0);
    expect(cita1.estado_cita).toBe('CONFIRMADA');
    expect(cita1.es_domicilio).toBe(1);

    // Intento solapado parcialmente (11:00 a 13:00) -> CONFLICT_SLOT_OCCUPIED
    expect(() =>
      citaService.crearCita({
        id_familia: idFamilia,
        id_menor: idMenor,
        id_servicio: idServicio,
        fecha_cita: '2026-12-14',
        hora_inicio: '11:00',
        hora_fin: '13:00',
      })
    ).toThrow(CitaConflictError);

    // Contigua inmediatamente después (12:00 a 13:30) no colisiona y debe permitirse
    const citaContigua = citaService.crearCita({
      id_familia: idFamilia,
      id_menor: idMenor,
      id_servicio: idServicio,
      fecha_cita: '2026-12-14',
      hora_inicio: '12:00',
      hora_fin: '13:30',
    });
    expect(citaContigua.id_cita).toBeGreaterThan(0);
    expect(citaService.listarCitas({ id_familia: idFamilia }).total).toBe(2);

    // Cancelar cita1 libera el tramo 10:00 - 12:00
    expect(citaService.cancelarCita(cita1.id_cita!)).toBe(true);
    expect(citaService.verificarDisponibilidadHorario('2026-12-14', '10:00', '12:00')).toBe(true);

    const nuevaEnHueco = citaService.crearCita({
      id_familia: idFamilia,
      id_menor: idMenor,
      id_servicio: idServicio,
      fecha_cita: '2026-12-14',
      hora_inicio: '10:00',
      hora_fin: '11:30',
    });
    expect(nuevaEnHueco.id_cita).toBeGreaterThan(0);

    // Reprogramación de citaContigua sobre nuevaEnHueco debe lanzar conflicto
    expect(() =>
      citaService.actualizarCita(citaContigua.id_cita!, {
        hora_inicio: '10:30',
        hora_fin: '12:00',
      })
    ).toThrow(/CONFLICT_SLOT_OCCUPIED/);
  });

  it('valida horas incoherentes e IDs inexistentes', () => {
    expect(() =>
      citaService.crearCita({
        id_familia: idFamilia,
        id_menor: idMenor,
        id_servicio: idServicio,
        fecha_cita: '2026-12-15',
        hora_inicio: '16:00',
        hora_fin: '15:00',
      })
    ).toThrow(CitaValidationError);

    expect(() => citaService.obtenerPorId(9999)).toThrow(CitaNotFoundError);
  });
});
