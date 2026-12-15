import { NextRequest, NextResponse } from 'next/server';
import type { CreateCitaDTO } from '@/core/domain/entities/Cita';
import type { VirtualMeetingProvider } from '@/core/services/VirtualMeetingLinkService';
import {
  createAgendaServices,
  ensureAgendaBaseInicializada,
  handleAgendaApiError,
  parsePositiveId,
} from './_helpers';

export const dynamic = 'force-dynamic';

function durationHoursBetween(horaInicio: string, horaFin: string): number {
  const [h1, m1] = horaInicio.split(':').map(Number);
  const [h2, m2] = horaFin.split(':').map(Number);
  return Math.max(0.5, (h2 * 60 + m2 - (h1 * 60 + m1)) / 60);
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const initIfEmpty = params.get('init') !== 'false';
    const { db, citaService, franjaService } = initIfEmpty
      ? ensureAgendaBaseInicializada()
      : createAgendaServices();

    const rawFamiliaId = params.get('id_familia');
    let idFamilia: number | undefined;
    if (rawFamiliaId !== null && rawFamiliaId !== '') {
      const parsed = parsePositiveId(rawFamiliaId);
      if (!parsed) {
        return NextResponse.json(
          { success: false, error: 'Identificador de familia inválido' },
          { status: 400 }
        );
      }
      idFamilia = parsed;
    }

    const fechaCita = params.get('fecha') ?? undefined;
    const fechaDesde = params.get('fecha_desde') ?? undefined;
    const fechaHasta = params.get('fecha_hasta') ?? undefined;
    const incluirCanceladas = params.get('incluir_canceladas') === 'true';

    const { items, total } = citaService.listarCitas({
      id_familia: idFamilia,
      fecha_cita: fechaCita,
      fecha_desde: fechaDesde,
      fecha_hasta: fechaHasta,
      incluir_canceladas: incluirCanceladas,
      limit: 200,
    });

    const franjas = franjaService.listarFranjas({ activo: 1 });
    const bloqueos = db
      .prepare('SELECT id_bloqueo, id_cita, tipo_bloqueo, fecha_bloqueo, hora_inicio, hora_fin, motivo FROM bloqueos_viales ORDER BY fecha_bloqueo ASC, hora_inicio ASC')
      .all();

    return NextResponse.json({
      success: true,
      data: items,
      total,
      franjas,
      bloqueos,
    });
  } catch (error: unknown) {
    return handleAgendaApiError(error, 'Error interno al consultar citas');
  }
}

interface PostCitaBody extends CreateCitaDTO {
  proveedor_virtual?: VirtualMeetingProvider;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as PostCitaBody;
    const {
      citaService,
      franjaService,
      compatibilityService,
      pricingEngine,
      meetingLinkService,
    } = ensureAgendaBaseInicializada();

    // 1. Validar que la fecha y franja entren en turno operativo laborable (CRUD 08)
    const franja = franjaService.validarHorarioOperativo(
      body.fecha_cita,
      body.hora_inicio,
      body.hora_fin
    );

    // 2. Validar compatibilidad entre modalidad de servicio y materia escolar (M02)
    const compat = compatibilityService.validarCompatibilidad(body.id_servicio, body.id_materia);

    // 3. Calcular tarifa dinámica por edad y duración en horas (PricingEngine)
    const duracionHoras = durationHoursBetween(body.hora_inicio, body.hora_fin);
    const quote = pricingEngine.cotizarParaMenor({
      id_servicio: body.id_servicio,
      id_menor: body.id_menor,
      duracionHoras,
    });

    // 4. Generar enlace de sala virtual dinámico si es SRV_CLASE_ONLINE (SUB-401-03)
    const meeting = meetingLinkService.generarParaModalidad(
      compat.servicio.codigo_servicio,
      body.proveedor_virtual ?? 'MEET',
      { fecha_cita: body.fecha_cita, hora_inicio: body.hora_inicio }
    );

    // 5. Persistir cita validando anti-solapamiento en CRUD 07
    const created = citaService.crearCita({
      ...body,
      id_franja: body.id_franja ?? franja.id_franja ?? null,
      es_domicilio: compat.servicio.requiere_desplazamiento,
      enlace_reunion: meeting.enlace_reunion,
      precio_calculado: body.precio_calculado ?? quote.importeTotal,
    });

    return NextResponse.json(
      {
        success: true,
        data: created,
        meeting,
        quote,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    return handleAgendaApiError(error, 'Error interno al registrar la cita');
  }
}
