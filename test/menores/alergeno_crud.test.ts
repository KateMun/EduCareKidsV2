import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import {
  AlergenoConflictError,
  AlergenoNotFoundError,
  AlergenoService,
  AlergenoValidationError,
} from '@/core/services/AlergenoService.ts';
import { FamiliaService } from '@/core/services/FamiliaService.ts';
import { MenorNotFoundError, MenorService } from '@/core/services/MenorService.ts';
import { AlergenoRepository } from '@/infrastructure/repositories/AlergenoRepository.ts';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository.ts';
import { MenorRepository } from '@/infrastructure/repositories/MenorRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('CRUD 03 Alérgenos y pautas médicas (ECK-45 / SUB-202-03)', () => {
  let db: DatabaseSync;
  let familiaService: FamiliaService;
  let menorService: MenorService;
  let alergenoService: AlergenoService;
  let idMenorActivo: number;

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    const familiaRepo = new FamiliaRepository(db);
    const menorRepo = new MenorRepository(db);
    const alergenoRepo = new AlergenoRepository(db);

    familiaService = new FamiliaService(familiaRepo);
    menorService = new MenorService(menorRepo, familiaRepo, alergenoRepo);
    alergenoService = new AlergenoService(alergenoRepo, menorRepo);

    const familia = familiaService.crearFamilia({
      nombre_titular: 'Carmen',
      apellidos_titular: 'Vidal Torres',
      dni_nie: '22334455B',
      email: 'carmen@educare.es',
      telefono: '622111000',
      direccion_postal: 'Av. Aragón 30',
      codigo_postal: '46021',
      ciudad: 'Valencia',
      distancia_sede_km: 3.1,
    });

    const menor = menorService.crearMenor(
      {
        id_familia: familia.id_familia!,
        nombre: 'Leo',
        apellidos: 'Vidal Torres',
        fecha_nacimiento: '2023-08-15',
      },
      '2026-11-20'
    );
    idMenorActivo = menor.id_menor!;
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('ejecuta CRUD completo sobre alergenos_menores y archiva alérgenos al dar de baja al menor', () => {
    const creado = alergenoService.crearAlergeno({
      id_menor: idMenorActivo,
      tipo_alergeno: 'Frutos secos',
      gravedad: 'ANAFILACTICA',
      pauta_medica: 'Administrar adrenalina autoinyectable 0.15mg y llamar al 112',
      medicacion_urgencia: 'Jext 150 microgramos',
    });

    expect(creado.id_alergeno).toBeGreaterThan(0);
    expect(creado.gravedad).toBe('ANAFILACTICA');
    expect(creado.activo).toBe(1);

    const listado = alergenoService.listarPorMenor(idMenorActivo);
    expect(listado).toHaveLength(1);
    expect(listado[0].medicacion_urgencia).toBe('Jext 150 microgramos');

    const actualizado = alergenoService.actualizarAlergeno(creado.id_alergeno!, {
      gravedad: 'GRAVE',
      pauta_medica: 'Evitar exposición cruzada y mantener antihistamínico oral',
    });
    expect(actualizado.gravedad).toBe('GRAVE');

    // Alta adicional de alérgeno leve
    const leve = alergenoService.crearAlergeno({
      id_menor: idMenorActivo,
      tipo_alergeno: 'Gluten',
      gravedad: 'LEVE',
      pauta_medica: 'Dieta sin gluten supervisada en meriendas',
    });
    expect(alergenoService.listarPorMenor(idMenorActivo)).toHaveLength(2);

    // Baja lógica individual
    expect(alergenoService.darDeBaja(leve.id_alergeno!)).toBe(true);
    expect(alergenoService.listarPorMenor(idMenorActivo)).toHaveLength(1);

    // Baja lógica del menor archiva automáticamente los alérgenos activos restantes
    expect(menorService.darDeBaja(idMenorActivo)).toBe(true);
    expect(alergenoService.listarPorMenor(idMenorActivo, 1)).toHaveLength(0);
    expect(alergenoService.listarPorMenor(idMenorActivo, 'all')).toHaveLength(2);
  });

  it('valida menor existente, gravedad permitida, pauta médica obligatoria y duplicados activos', () => {
    expect(() =>
      alergenoService.crearAlergeno({
        id_menor: 9999,
        tipo_alergeno: 'Huevo',
        gravedad: 'LEVE',
        pauta_medica: 'Evitar ingesta directa',
      })
    ).toThrow(MenorNotFoundError);

    expect(() =>
      alergenoService.crearAlergeno({
        id_menor: idMenorActivo,
        tipo_alergeno: 'Huevo',
        gravedad: 'GRAVE',
        pauta_medica: '',
      })
    ).toThrow(AlergenoValidationError);

    expect(() =>
      alergenoService.crearAlergeno({
        id_menor: idMenorActivo,
        tipo_alergeno: 'Cacahuete',
        gravedad: 'ANAFILACTICA',
        pauta_medica: 'Protocolo emergencia inmediato',
      })
    ).toThrow(AlergenoValidationError);

    alergenoService.crearAlergeno({
      id_menor: idMenorActivo,
      tipo_alergeno: 'Huevo',
      gravedad: 'MODERADA',
      pauta_medica: 'Evitar huevo crudo',
    });

    expect(() =>
      alergenoService.crearAlergeno({
        id_menor: idMenorActivo,
        tipo_alergeno: 'huevo',
        gravedad: 'LEVE',
        pauta_medica: 'Sin huevo',
      })
    ).toThrow(AlergenoConflictError);

    expect(() => alergenoService.obtenerPorId(9999)).toThrow(AlergenoNotFoundError);
  });
});
