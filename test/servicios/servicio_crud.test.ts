import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import {
  ServicioConflictError,
  ServicioNotFoundError,
  ServicioService,
  ServicioValidationError,
} from '@/core/services/ServicioService.ts';
import { ServicioRepository } from '@/infrastructure/repositories/ServicioRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('CRUD 04 Catálogo de Servicios M02 (ECK-50 / SUB-301-01)', () => {
  let db: DatabaseSync;
  let service: ServicioService;

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    service = new ServicioService(new ServicioRepository(db));
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('inicializa de forma idempotente las 4 modalidades oficiales y filtra por presencial/remoto', () => {
    const primera = service.inicializarCatalogoBase();
    const segunda = service.inicializarCatalogoBase();

    expect(primera).toHaveLength(4);
    expect(segunda).toHaveLength(4);
    expect(service.listarServicios().total).toBe(4);

    const ninera = service.obtenerPorCodigo('SRV_NINERA');
    expect(ninera.precio_base_hora).toBe(20);
    expect(ninera.requiere_desplazamiento).toBe(1);

    const presenciales = service.listarServicios({ requiere_desplazamiento: 1 });
    expect(presenciales.total).toBe(2);

    const remotos = service.listarServicios({ requiere_desplazamiento: 0 });
    expect(remotos.total).toBe(2);
  });

  it('ejecuta CREATE, READ, UPDATE con redondeo exacto y baja lógica preservando histórico', () => {
    const creado = service.crearServicio({
      codigo_servicio: 'srv_taller_ludico',
      nombre_servicio: 'Taller Lúdico Fin de Semana',
      descripcion: 'Actividad grupal en sede',
      precio_base_hora: 24.555,
      requiere_desplazamiento: 0,
    });

    expect(creado.codigo_servicio).toBe('SRV_TALLER_LUDICO');
    expect(creado.precio_base_hora).toBe(24.56);

    const actualizado = service.actualizarServicio(creado.id_servicio!, {
      precio_base_hora: 26.25,
      descripcion: 'Taller adaptado en sede central',
    });
    expect(actualizado.precio_base_hora).toBe(26.25);

    expect(service.darDeBaja(creado.id_servicio!)).toBe(true);
    expect(service.listarServicios().total).toBe(0);
    expect(service.listarServicios({ activo: 'all' }).total).toBe(1);
    expect(service.obtenerPorId(creado.id_servicio!).activo).toBe(0);
  });

  it('rechaza códigos duplicados, precios negativos y consultas inexistentes', () => {
    service.crearServicio({
      codigo_servicio: 'SRV_UNICO',
      nombre_servicio: 'Servicio Único',
      precio_base_hora: 19,
    });

    expect(() =>
      service.crearServicio({
        codigo_servicio: 'srv_unico',
        nombre_servicio: 'Otro',
        precio_base_hora: 20,
      })
    ).toThrow(ServicioConflictError);

    expect(() =>
      service.crearServicio({
        codigo_servicio: 'SRV_NEG',
        nombre_servicio: 'Precio inválido',
        precio_base_hora: -5,
      })
    ).toThrow(ServicioValidationError);

    expect(() => service.obtenerPorId(9999)).toThrow(ServicioNotFoundError);
  });
});
