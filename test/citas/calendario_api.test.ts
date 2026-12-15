import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as createFamilia } from '@/app/api/familias/route.ts';
import { POST as createMenor } from '@/app/api/menores/route.ts';
import { GET as listServicios } from '@/app/api/servicios/route.ts';
import { GET as listFranjas } from '@/app/api/franjas/route.ts';
import { GET as listCitas, POST as createCita } from '@/app/api/citas/route.ts';
import { DELETE as cancelCita } from '@/app/api/citas/[id]/route.ts';
import { DatabaseConnection } from '@/infrastructure/database/connection.ts';
import { seedInitialData } from '@/infrastructure/database/seed.ts';

describe('API REST Calendario, Franjas y Enlaces Virtuales (ECK-64 / SUB-401-04)', () => {
  let idFamilia: number;
  let idMenor: number;
  let idServicioOnline: number;
  let idServicioNinera: number;

  beforeEach(async () => {
    process.env.EDUCARE_DB_PATH = ':memory:';
    DatabaseConnection.resetInstance();
    const db = DatabaseConnection.getInstance(':memory:');
    seedInitialData(db);

    const famJson = await (
      await createFamilia(
        new NextRequest('http://localhost/api/familias', {
          method: 'POST',
          body: JSON.stringify({
            nombre_titular: 'Lucía',
            apellidos_titular: 'Cuesta',
            dni_nie: '65432109B',
            email: 'lucia.cuesta@educare.es',
            telefono: '655443322',
            direccion_postal: 'Calle Colón 18',
            codigo_postal: '46004',
            distancia_sede_km: 3.5,
          }),
        })
      )
    ).json();
    idFamilia = famJson.data.id_familia;

    const currentYear = new Date().getUTCFullYear();
    const menorJson = await (
      await createMenor(
        new NextRequest('http://localhost/api/menores', {
          method: 'POST',
          body: JSON.stringify({
            id_familia: idFamilia,
            nombre: 'Mateo',
            apellidos: 'Cuesta',
            fecha_nacimiento: `${currentYear - 4}-05-10`,
          }),
        })
      )
    ).json();
    idMenor = menorJson.data.id_menor;

    const srvJson = await (
      await listServicios(new NextRequest('http://localhost/api/servicios'))
    ).json();
    idServicioOnline = srvJson.data.find(
      (s: { codigo_servicio: string }) => s.codigo_servicio === 'SRV_CLASE_ONLINE'
    ).id_servicio;
    idServicioNinera = srvJson.data.find(
      (s: { codigo_servicio: string }) => s.codigo_servicio === 'SRV_NINERA'
    ).id_servicio;
  });

  afterEach(() => {
    DatabaseConnection.resetInstance();
  });

  it('reserva clase online con Google Meet y tarifa dinámica, bloquea solapamientos (409) y domingos (400)', async () => {
    const resFranjas = await listFranjas(new NextRequest('http://localhost/api/franjas'));
    expect(resFranjas.status).toBe(200);
    expect((await resFranjas.json()).data).toHaveLength(7);

    // 1. Lunes 2026-12-14 10:00-12:00 (2h clase online 18 €/h +15% = 20.70 €/h * 2 = 41.40 €)
    const resPostOnline = await createCita(
      new NextRequest('http://localhost/api/citas', {
        method: 'POST',
        body: JSON.stringify({
          id_familia: idFamilia,
          id_menor: idMenor,
          id_servicio: idServicioOnline,
          fecha_cita: '2026-12-14',
          hora_inicio: '10:00',
          hora_fin: '12:00',
          proveedor_virtual: 'MEET',
        }),
      })
    );
    expect(resPostOnline.status).toBe(201);
    const postJson = await resPostOnline.json();
    expect(postJson.data.enlace_reunion).toMatch(/^https:\/\/meet\.google\.com\//);
    expect(postJson.data.precio_calculado).toBe(41.4);
    const idCitaOnline = postJson.data.id_cita;

    // 2. Intento solapado en la misma franja (11:00-12:30) -> HTTP 409 CONFLICT_SLOT_OCCUPIED
    const resCollision = await createCita(
      new NextRequest('http://localhost/api/citas', {
        method: 'POST',
        body: JSON.stringify({
          id_familia: idFamilia,
          id_menor: idMenor,
          id_servicio: idServicioNinera,
          fecha_cita: '2026-12-14',
          hora_inicio: '11:00',
          hora_fin: '12:30',
        }),
      })
    );
    expect(resCollision.status).toBe(409);
    expect((await resCollision.json()).code).toBe('CONFLICT_SLOT_OCCUPIED');

    // 3. Intento en domingo no laborable (2026-12-20) -> HTTP 400
    const resDomingo = await createCita(
      new NextRequest('http://localhost/api/citas', {
        method: 'POST',
        body: JSON.stringify({
          id_familia: idFamilia,
          id_menor: idMenor,
          id_servicio: idServicioNinera,
          fecha_cita: '2026-12-20',
          hora_inicio: '10:00',
          hora_fin: '11:00',
        }),
      })
    );
    expect(resDomingo.status).toBe(400);

    // 4. Cancelar cita online libera el turno y permite reservar presencial con enlace_reunion = null
    const resCancel = await cancelCita(new NextRequest(`http://localhost/api/citas/${idCitaOnline}`), {
      params: { id: String(idCitaOnline) },
    });
    expect(resCancel.status).toBe(200);

    const resNinera = await createCita(
      new NextRequest('http://localhost/api/citas', {
        method: 'POST',
        body: JSON.stringify({
          id_familia: idFamilia,
          id_menor: idMenor,
          id_servicio: idServicioNinera,
          fecha_cita: '2026-12-14',
          hora_inicio: '10:00',
          hora_fin: '11:00',
        }),
      })
    );
    expect(resNinera.status).toBe(201);
    expect((await resNinera.json()).data.enlace_reunion).toBeNull();

    const listJson = await (await listCitas(new NextRequest('http://localhost/api/citas'))).json();
    expect(listJson.total).toBe(1);
  });
});
