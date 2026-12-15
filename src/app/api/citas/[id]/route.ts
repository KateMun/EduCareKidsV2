import { NextRequest, NextResponse } from 'next/server';
import type { UpdateCitaDTO } from '@/core/domain/entities/Cita';
import {
  createAgendaServices,
  handleAgendaApiError,
  parsePositiveId,
} from '../_helpers';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de cita inválido' },
        { status: 400 }
      );
    }

    const { citaService } = createAgendaServices();
    const cita = citaService.obtenerPorId(id);

    return NextResponse.json({ success: true, data: cita });
  } catch (error: unknown) {
    return handleAgendaApiError(error, 'Error interno al consultar la cita');
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de cita inválido' },
        { status: 400 }
      );
    }

    const body = (await request.json()) as UpdateCitaDTO;
    const { citaService, franjaService } = createAgendaServices();
    const current = citaService.obtenerPorId(id);

    if (
      body.fecha_cita !== undefined ||
      body.hora_inicio !== undefined ||
      body.hora_fin !== undefined
    ) {
      franjaService.validarHorarioOperativo(
        body.fecha_cita ?? current.fecha_cita,
        body.hora_inicio ?? current.hora_inicio,
        body.hora_fin ?? current.hora_fin
      );
    }

    const updated = citaService.actualizarCita(id, body);
    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    return handleAgendaApiError(error, 'Error interno al actualizar la cita');
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de cita inválido' },
        { status: 400 }
      );
    }

    const { citaService } = createAgendaServices();
    citaService.cancelarCita(id);

    return NextResponse.json({ success: true, cancelledId: id });
  } catch (error: unknown) {
    return handleAgendaApiError(error, 'Error interno al cancelar la cita');
  }
}
