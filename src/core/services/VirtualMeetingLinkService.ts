import { randomBytes } from 'node:crypto';
import type { Cita } from '../domain/entities/Cita.ts';
import type { ICitaRepository } from '../domain/repositories/ICitaRepository.ts';
import type { IServicioRepository } from '../domain/repositories/IServicioRepository.ts';
import { CitaNotFoundError } from './CitaService.ts';
import { ServicioNotFoundError } from './ServicioService.ts';

export type VirtualMeetingProvider = 'MEET' | 'ZOOM';

export const CODIGO_SERVICIO_ONLINE = 'SRV_CLASE_ONLINE';

export interface VirtualMeetingLinkResult {
  requiereSalaVirtual: boolean;
  enlace_reunion: string | null;
  proveedor: VirtualMeetingProvider | null;
  sala_codigo: string | null;
  notificacion_familia: string | null;
  notificacion_docente: string | null;
}

/**
 * Servicio generador de enlaces dinámicos de sala virtual (Google Meet / Zoom) para clases online (SUB-401-03).
 * Las modalidades presenciales (`SRV_NINERA`, `SRV_CLASE_PRES`) o asíncronas mantienen `enlace_reunion = null`.
 */
export class VirtualMeetingLinkService {
  private readonly citaRepo?: ICitaRepository;
  private readonly servicioRepo?: IServicioRepository;

  constructor(citaRepo?: ICitaRepository, servicioRepo?: IServicioRepository) {
    this.citaRepo = citaRepo;
    this.servicioRepo = servicioRepo;
  }

  /**
   * Genera una sala virtual con token criptográfico si el código es `SRV_CLASE_ONLINE`;
   * en cualquier otra modalidad retorna `enlace_reunion = null`.
   */
  public generarParaModalidad(
    codigoServicio: string,
    provider: VirtualMeetingProvider = 'MEET',
    contexto?: { fecha_cita?: string; hora_inicio?: string }
  ): VirtualMeetingLinkResult {
    const normalized = codigoServicio.trim().toUpperCase();
    if (normalized !== CODIGO_SERVICIO_ONLINE) {
      return {
        requiereSalaVirtual: false,
        enlace_reunion: null,
        proveedor: null,
        sala_codigo: null,
        notificacion_familia: null,
        notificacion_docente: null,
      };
    }

    const tokenHex = randomBytes(6).toString('hex');
    let salaCodigo: string;
    let url: string;

    if (provider === 'ZOOM') {
      const numericPart = String(parseInt(tokenHex.slice(0, 9), 16)).padStart(10, '7').slice(0, 10);
      const pwd = tokenHex.slice(6, 12);
      salaCodigo = numericPart;
      url = `https://zoom.us/j/${numericPart}?pwd=${pwd}`;
    } else {
      const p1 = tokenHex.slice(0, 3);
      const p2 = tokenHex.slice(3, 7);
      const p3 = tokenHex.slice(7, 10);
      salaCodigo = `${p1}-${p2}-${p3}`;
      url = `https://meet.google.com/${salaCodigo}`;
    }

    const horario = contexto?.fecha_cita
      ? ` para el ${contexto.fecha_cita}${contexto.hora_inicio ? ` a las ${contexto.hora_inicio}` : ''}`
      : '';

    return {
      requiereSalaVirtual: true,
      enlace_reunion: url,
      proveedor: provider,
      sala_codigo: salaCodigo,
      notificacion_familia: `Enlace de aula virtual (${provider})${horario}: ${url}`,
      notificacion_docente: `Sala docente asignada (${provider})${horario}: ${url}`,
    };
  }

  /**
   * Resuelve el servicio de una cita existente, genera el enlace si aplica y lo persiste en `citas.enlace_reunion`.
   */
  public asignarEnlaceACita(
    idCita: number,
    provider: VirtualMeetingProvider = 'MEET'
  ): { cita: Cita; meeting: VirtualMeetingLinkResult } {
    if (!this.citaRepo || !this.servicioRepo) {
      throw new Error('VirtualMeetingLinkService requiere citaRepo y servicioRepo configurados');
    }

    const cita = this.citaRepo.findById(idCita);
    if (!cita) {
      throw new CitaNotFoundError(`No existe ninguna cita con ID ${idCita}`);
    }

    const servicio = this.servicioRepo.findById(cita.id_servicio);
    if (!servicio) {
      throw new ServicioNotFoundError(`No existe ningún servicio con ID ${cita.id_servicio}`);
    }

    const meeting = this.generarParaModalidad(servicio.codigo_servicio, provider, {
      fecha_cita: cita.fecha_cita,
      hora_inicio: cita.hora_inicio,
    });

    const updated = this.citaRepo.update(idCita, {
      enlace_reunion: meeting.enlace_reunion,
    });

    return { cita: updated, meeting };
  }
}
