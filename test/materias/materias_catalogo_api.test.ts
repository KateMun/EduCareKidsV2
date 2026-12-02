import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as listMaterias, POST as createMateria } from '@/app/api/materias/route.ts';
import {
  DELETE as deleteMateria,
  PUT as updateMateria,
} from '@/app/api/materias/[id]/route.ts';
import { GET as listServicios } from '@/app/api/servicios/route.ts';
import { POST as calcularTarifa } from '@/app/api/tarifas/calcular/route.ts';
import { DatabaseConnection } from '@/infrastructure/database/connection.ts';
import { seedInitialData } from '@/infrastructure/database/seed.ts';

describe('API REST Materias y Cotización Remota /api/materias y /api/tarifas/calcular (ECK-57 / SUB-302-04)', () => {
  beforeEach(() => {
    process.env.EDUCARE_DB_PATH = ':memory:';
    DatabaseConnection.resetInstance();
    const db = DatabaseConnection.getInstance(':memory:');
    seedInitialData(db);
  });

  afterEach(() => {
    DatabaseConnection.resetInstance();
  });

  it('filtra GET /api/materias?etapa=PRIMARIA, ejecuta POST/PUT/DELETE y comprueba compatibilidad por servicio', async () => {
    const resPrimaria = await listMaterias(
      new NextRequest('http://localhost/api/materias?etapa=PRIMARIA')
    );
    expect(resPrimaria.status).toBe(200);
    const primariaJson = await resPrimaria.json();
    expect(primariaJson.total).toBe(3);

    const resPost = await createMateria(
      new NextRequest('http://localhost/api/materias', {
        method: 'POST',
        body: JSON.stringify({
          codigo_materia: 'ESO_FISICA',
          nombre_materia: 'Física y Química ESO',
          etapa_educativa: 'ESO',
          descripcion: 'Cinemática y formulación inorgánica',
        }),
      })
    );
    expect(resPost.status).toBe(201);
    const createdId = (await resPost.json()).data.id_materia;

    const resPut = await updateMateria(
      new NextRequest(`http://localhost/api/materias/${createdId}`, {
        method: 'PUT',
        body: JSON.stringify({ descripcion: 'Física, Química y resolución práctica' }),
      }),
      { params: { id: String(createdId) } }
    );
    expect(resPut.status).toBe(200);

    // Compatibilidad de niñera -> devuelve 0 materias y admiteMaterias: false
    const servicesJson = await (await listServicios(new NextRequest('http://localhost/api/servicios'))).json();
    const ninera = servicesJson.data.find((s: { codigo_servicio: string }) => s.codigo_servicio === 'SRV_NINERA');

    const resCompatNinera = await listMaterias(
      new NextRequest(`http://localhost/api/materias?id_servicio=${ninera.id_servicio}`)
    );
    const compatJson = await resCompatNinera.json();
    expect(compatJson.admiteMaterias).toBe(false);
    expect(compatJson.data).toEqual([]);

    const resDel = await deleteMateria(
      new NextRequest(`http://localhost/api/materias/${createdId}`),
      { params: { id: String(createdId) } }
    );
    expect(resDel.status).toBe(200);
  });

  it('POST /api/tarifas/calcular cotiza por fecha_nacimiento_menor y rechaza asignatura en SRV_NINERA', async () => {
    const servicesJson = await (
      await listServicios(new NextRequest('http://localhost/api/servicios'))
    ).json();
    const materiasJson = await (
      await listMaterias(new NextRequest('http://localhost/api/materias?etapa=PRIMARIA'))
    ).json();

    const ninera = servicesJson.data.find((s: { codigo_servicio: string }) => s.codigo_servicio === 'SRV_NINERA');
    const clasePresencial = servicesJson.data.find(
      (s: { codigo_servicio: string }) => s.codigo_servicio === 'SRV_CLASE_PRES'
    );
    const mates = materiasJson.data[0];

    // 1. Cotización de clase presencial (22 €/h) + niño de 4 años (+15%) + materia compatible = 25.30 €/h
    const resQuoteClase = await calcularTarifa(
      new NextRequest('http://localhost/api/tarifas/calcular', {
        method: 'POST',
        body: JSON.stringify({
          id_servicio: clasePresencial.id_servicio,
          fecha_nacimiento_menor: '2022-12-01',
          referenceDate: '2026-12-01',
          id_materia: mates.id_materia,
        }),
      })
    );
    expect(resQuoteClase.status).toBe(200);
    const quoteClase = (await resQuoteClase.json()).data;
    expect(quoteClase.precioFinalHora).toBe(25.3);
    expect(quoteClase.materia.id_materia).toBe(mates.id_materia);

    // 2. Intentar asociar una asignatura escolar al servicio asistencial de niñera -> HTTP 400
    const resIncompatible = await calcularTarifa(
      new NextRequest('http://localhost/api/tarifas/calcular', {
        method: 'POST',
        body: JSON.stringify({
          id_servicio: ninera.id_servicio,
          fecha_nacimiento_menor: '2025-06-01',
          referenceDate: '2026-12-01',
          id_materia: mates.id_materia,
        }),
      })
    );
    expect(resIncompatible.status).toBe(400);
  });
});
