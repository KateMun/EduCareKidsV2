import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import {
  FamiliaConflictError,
  FamiliaNotFoundError,
  FamiliaService,
} from '@/core/services/FamiliaService.ts';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('CRUD 01 Familias y Validación de Formato (ECK-39 / SUB-201-01)', () => {
  let db: DatabaseSync;
  let service: FamiliaService;

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    const repo = new FamiliaRepository(db);
    service = new FamiliaService(repo);
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('ejecuta el ciclo completo CREATE, READ, UPDATE y baja lógica en SQLite 3FN', () => {
    const creada = service.crearFamilia({
      nombre_titular: 'Laura',
      apellidos_titular: 'Martínez Ruiz',
      dni_nie: '12345678z',
      email: 'LAURA@educare.es',
      telefono: '600123456',
      direccion_postal: 'Av. del Cid 45',
      codigo_postal: '46018',
      ciudad: 'Valencia',
      distancia_sede_km: 12.0,
    });

    expect(creada.id_familia).toBeGreaterThan(0);
    expect(creada.dni_nie).toBe('12345678Z');
    expect(creada.email).toBe('laura@educare.es');
    expect(creada.activo).toBe(1);

    const listado = service.listarFamilias({ query: 'Martínez' });
    expect(listado.total).toBe(1);
    expect(listado.items[0].id_familia).toBe(creada.id_familia);

    const actualizada = service.actualizarFamilia(creada.id_familia!, {
      direccion_postal: 'Calle Xàtiva 10',
      distancia_sede_km: 4.5,
      telefono: '611222333',
    });
    expect(actualizada.distancia_sede_km).toBe(4.5);
    expect(actualizada.telefono).toBe('611222333');

    const baja = service.darDeBaja(creada.id_familia!);
    expect(baja).toBe(true);

    // No aparece en el listado por defecto (activo = 1) pero sí se conserva en histórico
    expect(service.listarFamilias().total).toBe(0);
    expect(service.listarFamilias({ activo: 'all' }).total).toBe(1);
    expect(service.obtenerPorId(creada.id_familia!).activo).toBe(0);
  });

  it('rechaza formatos inválidos de DNI/NIE, email, teléfono, código postal y distancia negativa', () => {
    const base = {
      nombre_titular: 'Carlos',
      apellidos_titular: 'Sánchez',
      dni_nie: 'X1234567L',
      email: 'carlos@test.es',
      telefono: '612345678',
      direccion_postal: 'Calle Colón 12',
      codigo_postal: '46004',
      distancia_sede_km: 8,
    };

    expect(() => service.crearFamilia({ ...base, dni_nie: 'INVALIDO' })).toThrow(/DNI\/NIE/);
    expect(() => service.crearFamilia({ ...base, email: 'correo-sin-dominio' })).toThrow(/email/);
    expect(() => service.crearFamilia({ ...base, telefono: '123' })).toThrow(/teléfono/);
    expect(() => service.crearFamilia({ ...base, codigo_postal: '460' })).toThrow(/Código postal/);
    expect(() => service.crearFamilia({ ...base, distancia_sede_km: -2 })).toThrow(/Distancia/);

    // NIE válido pasa sin error
    const conNie = service.crearFamilia(base);
    expect(conNie.dni_nie).toBe('X1234567L');
  });

  it('impide duplicados de DNI/NIE o email y protege contra inyección SQL en búsquedas', () => {
    service.crearFamilia({
      nombre_titular: 'Elena',
      apellidos_titular: 'Navarro',
      dni_nie: '87654321X',
      email: 'elena@test.es',
      telefono: '655444333',
      direccion_postal: 'Gran Vía 20',
      codigo_postal: '46005',
      distancia_sede_km: 3.2,
    });

    expect(() =>
      service.crearFamilia({
        nombre_titular: 'Otro',
        apellidos_titular: 'Titular',
        dni_nie: '87654321X',
        email: 'otro@test.es',
        telefono: '655444334',
        direccion_postal: 'Gran Vía 22',
        codigo_postal: '46005',
        distancia_sede_km: 3.2,
      })
    ).toThrow(FamiliaConflictError);

    expect(() =>
      service.crearFamilia({
        nombre_titular: 'Otro',
        apellidos_titular: 'Titular',
        dni_nie: '11223344A',
        email: 'ELENA@test.es',
        telefono: '655444334',
        direccion_postal: 'Gran Vía 22',
        codigo_postal: '46005',
        distancia_sede_km: 3.2,
      })
    ).toThrow(FamiliaConflictError);

    // Intento de inyección SQL en buscador tratado como texto literal seguro
    const sqlAttempt = service.listarFamilias({ query: "' OR '1'='1" });
    expect(sqlAttempt.total).toBe(0);

    expect(() => service.obtenerPorId(9999)).toThrow(FamiliaNotFoundError);
  });
});
