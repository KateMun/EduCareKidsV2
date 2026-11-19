import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as listFamilias, POST as createFamilia } from '@/app/api/familias/route.ts';
import {
  DELETE as deleteFamilia,
  GET as getFamiliaById,
  PUT as updateFamilia,
} from '@/app/api/familias/[id]/route.ts';
import { DatabaseConnection } from '@/infrastructure/database/connection.ts';
import { seedInitialData } from '@/infrastructure/database/seed.ts';

describe('API REST Familias /api/familias (ECK-41 / SUB-201-03)', () => {
  beforeEach(() => {
    process.env.EDUCARE_DB_PATH = ':memory:';
    DatabaseConnection.resetInstance();
    const db = DatabaseConnection.getInstance(':memory:');
    seedInitialData(db);
  });

  afterEach(() => {
    DatabaseConnection.resetInstance();
  });

  it('POST, GET, GET /:id, PUT /:id y DELETE /:id ejecutan el ciclo completo con códigos HTTP correctos', async () => {
    // 1. POST /api/familias (201) - Familia a 28 km (> 25 km)
    const reqPost = new NextRequest('http://localhost/api/familias', {
      method: 'POST',
      body: JSON.stringify({
        nombre_titular: 'Sofía',
        apellidos_titular: 'Beltrán',
        dni_nie: '12345678Z',
        email: 'sofia@test.es',
        telefono: '611223344',
        direccion_postal: 'Camino Real 50',
        codigo_postal: '46410',
        ciudad: 'Sueca',
        distancia_sede_km: 28,
      }),
    });

    const resPost = await createFamilia(reqPost);
    expect(resPost.status).toBe(201);
    const jsonPost = await resPost.json();
    expect(jsonPost.success).toBe(true);
    expect(jsonPost.data.elegibilidad.apto_presencial).toBe(false);
    const id = jsonPost.data.id_familia;

    // 2. GET /api/familias (200 con paginación)
    const reqGetList = new NextRequest('http://localhost/api/familias?page=1&limit=10&q=Beltrán');
    const resGetList = await listFamilias(reqGetList);
    expect(resGetList.status).toBe(200);
    const jsonList = await resGetList.json();
    expect(jsonList.pagination.total).toBe(1);
    expect(jsonList.data[0].id_familia).toBe(id);

    // 3. GET /api/familias/:id (200 con menores vacíos y elegibilidad)
    const resGetOne = await getFamiliaById(new NextRequest(`http://localhost/api/familias/${id}`), {
      params: { id: String(id) },
    });
    expect(resGetOne.status).toBe(200);
    const jsonOne = await resGetOne.json();
    expect(jsonOne.data.menores).toEqual([]);
    expect(jsonOne.data.elegibilidad.apto_presencial).toBe(false);

    // 4. PUT /api/familias/:id (200 recalcula elegibilidad al acercar domicilio a 12 km)
    const reqPut = new NextRequest(`http://localhost/api/familias/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ distancia_sede_km: 12 }),
    });
    const resPut = await updateFamilia(reqPut, { params: { id: String(id) } });
    expect(resPut.status).toBe(200);
    const jsonPut = await resPut.json();
    expect(jsonPut.data.elegibilidad.apto_presencial).toBe(true);

    // 5. DELETE /api/familias/:id (200 baja lógica)
    const resDelete = await deleteFamilia(new NextRequest(`http://localhost/api/familias/${id}`), {
      params: { id: String(id) },
    });
    expect(resDelete.status).toBe(200);
    expect((await resDelete.json()).deactivatedId).toBe(id);
  });

  it('retorna 400 en datos inválidos, 404 si no existe y 409 en DNI/email duplicado', async () => {
    const resInvalid = await createFamilia(
      new NextRequest('http://localhost/api/familias', {
        method: 'POST',
        body: JSON.stringify({ nombre_titular: 'Incompleta' }),
      })
    );
    expect(resInvalid.status).toBe(400);

    const resNotFound = await getFamiliaById(new NextRequest('http://localhost/api/familias/999'), {
      params: { id: '999' },
    });
    expect(resNotFound.status).toBe(404);

    const payload = {
      nombre_titular: 'Pedro',
      apellidos_titular: 'Soler',
      dni_nie: '87654321X',
      email: 'pedro@test.es',
      telefono: '622334455',
      direccion_postal: 'Av. Baleares 10',
      codigo_postal: '46023',
      distancia_sede_km: 6,
    };

    const first = await createFamilia(
      new NextRequest('http://localhost/api/familias', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
    );
    expect(first.status).toBe(201);

    const duplicate = await createFamilia(
      new NextRequest('http://localhost/api/familias', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
    );
    expect(duplicate.status).toBe(409);
  });
});
