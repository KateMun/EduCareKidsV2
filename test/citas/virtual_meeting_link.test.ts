import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { CitaService } from '@/core/services/CitaService.ts';
import { FamiliaService } from '@/core/services/FamiliaService.ts';
import { MenorService } from '@/core/services/MenorService.ts';
import { ServicioService } from '@/core/services/ServicioService.ts';
import { VirtualMeetingLinkService } from '@/core/services/VirtualMeetingLinkService.ts';
import { CitaRepository } from '@/infrastructure/repositories/CitaRepository.ts';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository.ts';
import { MenorRepository } from '@/infrastructure/repositories/MenorRepository.ts';
import { ServicioRepository } from '@/infrastructure/repositories/ServicioRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('Generador de Enlaces Virtuales Meet/Zoom (ECK-63 / SUB-401-03)', () => {
  let db: DatabaseSync;
  let citaService: CitaService;
  let servicioService: ServicioService;
  let meetingService: VirtualMeetingLinkService;
  let idFamilia: number;
  let idMenor: number;

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    const familiaRepo = new FamiliaRepository(db);
    const menorRepo = new MenorRepository(db);
    const servicioRepo = new ServicioRepository(db);
    const citaRepo = new CitaRepository(db);

    const familiaService = new FamiliaService(familiaRepo);
    const menorService = new MenorService(menorRepo, familiaRepo);
    servicioService = new ServicioService(servicioRepo);
    citaService = new CitaService(citaRepo, familiaRepo, menorRepo, servicioRepo);
    meetingService = new VirtualMeetingLinkService(citaRepo, servicioRepo);

    const fam = familiaService.crearFamilia({
      nombre_titular: 'Marcos',
      apellidos_titular: 'Reyes',
      dni_nie: '22223333A',
      email: 'marcos@educare.es',
      telefono: '622334455',
      direccion_postal: 'Av. del Cid 12',
      codigo_postal: '46018',
      distancia_sede_km: 6.5,
    });
    idFamilia = fam.id_familia!;

    const menor = menorService.crearMenor(
      {
        id_familia: idFamilia,
        nombre: 'Vera',
        apellidos: 'Reyes',
        fecha_nacimiento: '2017-09-10',
      },
      '2026-12-13'
    );
    idMenor = menor.id_menor!;

    servicioService.inicializarCatalogoBase();
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('genera enlace HTTPS único Meet/Zoom para SRV_CLASE_ONLINE y lo persiste en citas.enlace_reunion', () => {
    const idOnline = servicioService.obtenerPorCodigo('SRV_CLASE_ONLINE').id_servicio!;
    const citaOnline = citaService.crearCita({
      id_familia: idFamilia,
      id_menor: idMenor,
      id_servicio: idOnline,
      fecha_cita: '2026-12-15',
      hora_inicio: '17:00',
      hora_fin: '18:00',
    });

    const meet = meetingService.asignarEnlaceACita(citaOnline.id_cita!, 'MEET');
    expect(meet.meeting.requiereSalaVirtual).toBe(true);
    expect(meet.meeting.enlace_reunion).toMatch(/^https:\/\/meet\.google\.com\/[a-f0-9-]+$/);
    expect(meet.cita.enlace_reunion).toBe(meet.meeting.enlace_reunion);
    expect(meet.meeting.notificacion_familia).toContain(meet.meeting.enlace_reunion!);
    expect(meet.meeting.notificacion_docente).toContain(meet.meeting.enlace_reunion!);

    const zoom = meetingService.generarParaModalidad('SRV_CLASE_ONLINE', 'ZOOM');
    expect(zoom.enlace_reunion).toMatch(/^https:\/\/zoom\.us\/j\/\d+\?pwd=[a-f0-9]+$/);
  });

  it('deja enlace_reunion en null para modalidades presenciales SRV_NINERA y SRV_CLASE_PRES', () => {
    for (const codigo of ['SRV_NINERA', 'SRV_CLASE_PRES', 'SRV_TUTORIA_ASINC']) {
      const srv = servicioService.obtenerPorCodigo(codigo);
      const cita = citaService.crearCita({
        id_familia: idFamilia,
        id_menor: idMenor,
        id_servicio: srv.id_servicio!,
        fecha_cita: '2026-12-16',
        hora_inicio: codigo === 'SRV_NINERA' ? '10:00' : codigo === 'SRV_CLASE_PRES' ? '12:00' : '15:00',
        hora_fin: codigo === 'SRV_NINERA' ? '11:00' : codigo === 'SRV_CLASE_PRES' ? '13:00' : '16:00',
      });

      const res = meetingService.asignarEnlaceACita(cita.id_cita!, 'MEET');
      expect(res.meeting.requiereSalaVirtual).toBe(false);
      expect(res.meeting.enlace_reunion).toBeNull();
      expect(res.cita.enlace_reunion).toBeNull();
    }
  });
});
