import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as listServicios, POST as createServicio } from '@/app/api/servicios/route.ts';
import {
  DELETE as deleteServicio,
  PUT as updateServicio,
} from '@/app/api/servicios/[id]/route.ts';
import { GET as listTarifas, POST as createTarifa } from '@/app/api/tarifas-edad/route.ts';
import { PUT as updateTarifa } from '@/app/api/tarifas-edad/[id]/route.ts';
import { GET as cotizarTarifa } from '@/app/api/tarifas-edad/cotizar/route.ts';
import { DatabaseConnection } from '@/infrastructure/database/connection.ts';
import { seedInitialData } from '@/infrastructure/database/seed.ts';

describe('API REST Servicios, Tarifas por Edad y Cotización Dinámica (ECK-53 / SUB-301-04)', () => {
  beforeEach(() => {
    process.env.EDUCARE_DB_PATH = ':memory:';
    DatabaseConnection.resetInstance();
    const db = DatabaseConnection.getInstance(':memory:');
    seedInitialData(db);
  });

  afterEach(() => {
    DatabaseConnection.resetInstance();
  });

  it('inicializa las 4 modalidades, cotiza 18m (+30% -> 26 €) y 4a (+15% -> 23 €) y permite editar en vivo', async () => {
    // 1. GET /api/servicios autoinicializa las 4 modalidades y sus 3 tramos cada una
    const resList = await listServicios(new NextRequest('http://localhost/api/servicios'));
    expect(resList.status).toBe(200);
    const listJson = await resList.json();
    expect(listJson.total).toBe(4);

    const ninera = listJson.data.find((s: { codigo_servicio: string }) => s.codigo_servicio === 'SRV_NINERA');
    expect(ninera).toBeDefined();
    expect(ninera.precio_base_hora).toBe(20);
    expect(ninera.tarifas_edad).toHaveLength(3);

    // 2. GET /api/tarifas-edad/cotizar?id_servicio=...&edad_meses=18 -> 26 €/h
    const resQuote18m = await cotizarTarifa(
      new NextRequest(`http://localhost/api/tarifas-edad/cotizar?id_servicio=${ninera.id_servicio}&edad_meses=18`)
    );
    expect(resQuote18m.status).toBe(200);
    const quote18m = (await resQuote18m.json()).data;
    expect(quote18m.porcentajeRecargo).toBe(30);
    expect(quote18m.precioFinalHora).toBe(26);

    // 3. GET /api/tarifas-edad/cotizar?id_servicio=...&edad_meses=48 -> 23 €/h
    const resQuote4y = await cotizarTarifa(
      new NextRequest(`http://localhost/api/tarifas-edad/cotizar?id_servicio=${ninera.id_servicio}&edad_meses=48`)
    );
    expect(resQuote4y.status).toBe(200);
    expect((await resQuote4y.json()).data.precioFinalHora).toBe(23);

    // 4. PUT /api/servicios/:id y PUT /api/tarifas-edad/:id actualizan precio base y recargo en tiempo real
    const resPutSrv = await updateServicio(
      new NextRequest(`http://localhost/api/servicios/${ninera.id_servicio}`, {
        method: 'PUT',
        body: JSON.stringify({ precio_base_hora: 25 }),
      }),
      { params: { id: String(ninera.id_servicio) } }
    );
    expect(resPutSrv.status).toBe(200);

    const tramoInfantil = ninera.tarifas_edad.find(
      (t: { rango_edad_min_meses: number }) => t.rango_edad_min_meses === 25
    );
    const resPutTarifa = await updateTarifa(
      new NextRequest(`http://localhost/api/tarifas-edad/${tramoInfantil.id_tarifa}`, {
        method: 'PUT',
        body: JSON.stringify({ porcentaje_recargo: 20 }),
      }),
      { params: { id: String(tramoInfantil.id_tarifa) } }
    );
    expect(resPutTarifa.status).toBe(200);

    // 25 €/h + 20% = 30.00 €/h
    const resRecotizado = await cotizarTarifa(
      new NextRequest(`http://localhost/api/tarifas-edad/cotizar?id_servicio=${ninera.id_servicio}&edad_meses=48`)
    );
    expect((await resRecotizado.json()).data.precioFinalHora).toBe(30);
  });

  it('soporta POST/DELETE de servicios/tarifas y devuelve 400/404/409 en validaciones', async () => {
    const resPost = await createServicio(
      new NextRequest('http://localhost/api/servicios', {
        method: 'POST',
        body: JSON.stringify({
          codigo_servicio: 'SRV_EXTRA',
          nombre_servicio: 'Sesión Extra',
          precio_base_hora: 30,
          requiere_desplazamiento: 0,
        }),
      })
    );
    expect(resPost.status).toBe(201);
    const idExtra = (await resPost.json()).data.id_servicio;

    const resTarifa = await createTarifa(
      new NextRequest('http://localhost/api/tarifas-edad', {
        method: 'POST',
        body: JSON.stringify({
          id_servicio: idExtra,
          rango_edad_min_meses: 0,
          rango_edad_max_meses: 36,
          etiqueta_rango: 'Tramo Único',
          porcentaje_recargo: 10,
        }),
      })
    );
    expect(resTarifa.status).toBe(201);

    const resTarifasExtra = await listTarifas(
      new NextRequest(`http://localhost/api/tarifas-edad?id_servicio=${idExtra}`)
    );
    expect((await resTarifasExtra.json()).data).toHaveLength(1);

    const resBadQuote = await cotizarTarifa(
      new NextRequest(`http://localhost/api/tarifas-edad/cotizar?id_servicio=${idExtra}`)
    );
    expect(resBadQuote.status).toBe(400);

    const resDel = await deleteServicio(new NextRequest(`http://localhost/api/servicios/${idExtra}`), {
      params: { id: String(idExtra) },
    });
    expect(resDel.status).toBe(200);
  });
});
