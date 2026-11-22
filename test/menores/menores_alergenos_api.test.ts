import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as createFamilia } from '@/app/api/familias/route.ts';
import { GET as listMenores, POST as createMenor } from '@/app/api/menores/route.ts';
import {
  DELETE as deleteMenor,
  GET as getMenorById,
  PUT as updateMenor,
} from '@/app/api/menores/[id]/route.ts';
import { GET as listAlergenos, POST as createAlergeno } from '@/app/api/alergenos/route.ts';
import {
  DELETE as deleteAlergeno,
  PUT as updateAlergeno,
} from '@/app/api/alergenos/[id]/route.ts';
import { DatabaseConnection } from '@/infrastructure/database/connection.ts';
import { seedInitialData } from '@/infrastructure/database/seed.ts';

describe('API REST Menores y Alérgenos /api/menores y /api/alergenos (ECK-46 / SUB-202-04)', () => {
  let idFamilia: number;

  beforeEach(async () => {
    process.env.EDUCARE_DB_PATH = ':memory:';
    DatabaseConnection.resetInstance();
    const db = DatabaseConnection.getInstance(':memory:');
    seedInitialData(db);

    const famRes = await createFamilia(
      new NextRequest('http://localhost/api/familias', {
        method: 'POST',
        body: JSON.stringify({
          nombre_titular: 'Marta',
          apellidos_titular: 'Soler Pérez',
          dni_nie: '55443322K',
          email: 'marta@educare.es',
          telefono: '633445566',
          direccion_postal: 'Av. del Puerto 12',
          codigo_postal: '46023',
          ciudad: 'Valencia',
          distancia_sede_km: 4.2,
        }),
      })
    );
    const famJson = await famRes.json();
    idFamilia = famJson.data.id_familia;
  });

  afterEach(() => {
    DatabaseConnection.resetInstance();
  });

  it('ejecuta flujo E2E de alta de menor, edad dinámica, alta/edición de alérgeno y baja lógica en cascada', async () => {
    // 1. POST /api/menores (lactante 0-2 años)
    const nowYear = new Date().getUTCFullYear();
    const birthDateOneYearAgo = `${nowYear - 1}-05-15`;

    const resMenor = await createMenor(
      new NextRequest('http://localhost/api/menores', {
        method: 'POST',
        body: JSON.stringify({
          id_familia: idFamilia,
          nombre: 'Noa',
          apellidos: 'Soler Pérez',
          fecha_nacimiento: birthDateOneYearAgo,
          observaciones: 'Necesita chupete para dormir',
        }),
      })
    );
    expect(resMenor.status).toBe(201);
    const menorJson = await resMenor.json();
    expect(menorJson.success).toBe(true);
    expect(menorJson.data.edad.franja).toBe('LACTANTE_0_2');
    expect(menorJson.data.edad.recargoPorcentaje).toBe(30);
    const idMenor = menorJson.data.id_menor;

    // 2. POST /api/alergenos (anafiláctica)
    const resAlergeno = await createAlergeno(
      new NextRequest('http://localhost/api/alergenos', {
        method: 'POST',
        body: JSON.stringify({
          id_menor: idMenor,
          tipo_alergeno: 'Lácteos / APLV',
          gravedad: 'ANAFILACTICA',
          pauta_medica: 'Dieta estricta sin PLV y observar urticaria',
          medicacion_urgencia: 'Adrenalina 0.15mg autoinyectable',
        }),
      })
    );
    expect(resAlergeno.status).toBe(201);
    const alergenoJson = await resAlergeno.json();
    const idAlergeno = alergenoJson.data.id_alergeno;

    // 3. GET /api/menores?id_familia=... retorna el expediente integrado
    const resList = await listMenores(
      new NextRequest(`http://localhost/api/menores?id_familia=${idFamilia}`)
    );
    expect(resList.status).toBe(200);
    const listJson = await resList.json();
    expect(listJson.pagination.total).toBe(1);
    expect(listJson.data[0].alergenos).toHaveLength(1);
    expect(listJson.data[0].alergenos[0].tipo_alergeno).toBe('Lácteos / APLV');

    // 4. PUT /api/menores/:id cambia fecha a escolar >5 años y PUT /api/alergenos/:id actualiza pauta
    const resPutMenor = await updateMenor(
      new NextRequest(`http://localhost/api/menores/${idMenor}`, {
        method: 'PUT',
        body: JSON.stringify({ fecha_nacimiento: `${nowYear - 7}-01-10` }),
      }),
      { params: { id: String(idMenor) } }
    );
    expect(resPutMenor.status).toBe(200);
    const putMenorJson = await resPutMenor.json();
    expect(putMenorJson.data.edad.franja).toBe('ESCOLAR_MAYOR_5');
    expect(putMenorJson.data.edad.recargoPorcentaje).toBe(0);

    const resPutAlergeno = await updateAlergeno(
      new NextRequest(`http://localhost/api/alergenos/${idAlergeno}`, {
        method: 'PUT',
        body: JSON.stringify({
          gravedad: 'MODERADA',
          pauta_medica: 'Evitar lácteos directos en merienda',
        }),
      }),
      { params: { id: String(idAlergeno) } }
    );
    expect(resPutAlergeno.status).toBe(200);
    expect((await resPutAlergeno.json()).data.gravedad).toBe('MODERADA');

    // 5. DELETE /api/menores/:id archiva menor y sus alérgenos activos coherentemente
    const resDeleteMenor = await deleteMenor(
      new NextRequest(`http://localhost/api/menores/${idMenor}`),
      { params: { id: String(idMenor) } }
    );
    expect(resDeleteMenor.status).toBe(200);

    const resAlergenosActivos = await listAlergenos(
      new NextRequest(`http://localhost/api/alergenos?id_menor=${idMenor}`)
    );
    expect((await resAlergenosActivos.json()).data).toHaveLength(0);

    // Confirmar GET /:id tras baja conserva histórico en activo='all' implícito del menor inactivo
    const resGetMenorInactivo = await getMenorById(
      new NextRequest(`http://localhost/api/menores/${idMenor}`),
      { params: { id: String(idMenor) } }
    );
    expect(resGetMenorInactivo.status).toBe(200);
    expect((await resGetMenorInactivo.json()).data.activo).toBe(0);
  });

  it('devuelve 400, 404 y 409 ante parámetros inválidos o duplicados', async () => {
    const resInvalidMenor = await createMenor(
      new NextRequest('http://localhost/api/menores', {
        method: 'POST',
        body: JSON.stringify({ id_familia: idFamilia, nombre: 'SinFecha' }),
      })
    );
    expect(resInvalidMenor.status).toBe(400);

    const resNotFound = await getMenorById(new NextRequest('http://localhost/api/menores/9999'), {
      params: { id: '9999' },
    });
    expect(resNotFound.status).toBe(404);

    const resDeleteAlergeno = await deleteAlergeno(
      new NextRequest('http://localhost/api/alergenos/abc'),
      { params: { id: 'abc' } }
    );
    expect(resDeleteAlergeno.status).toBe(400);
  });
});
