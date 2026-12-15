import { NextRequest, NextResponse } from 'next/server';
import type { UpdateFranjaHorariaDTO } from '@/core/domain/entities/FranjaHoraria';
import {
  createAgendaServices,
  handleAgendaApiError,
  parsePositiveId,
} from '../../citas/_helpers';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de franja inválido' },
        { status: 400 }
      );
    }

    const body = (await request.json()) as UpdateFranjaHorariaDTO;
    const { franjaService } = createAgendaServices();
    const updated = franjaService.actualizarFranja(id, body);

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    return handleAgendaApiError(error, 'Error interno al actualizar la franja horaria');
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de franja inválido' },
        { status: 400 }
      );
    }

    const { franjaService } = createAgendaServices();
    franjaService.darDeBaja(id);

    return NextResponse.json({ success: true, deactivatedId: id });
  } catch (error: unknown) {
    return handleAgendaApiError(error, 'Error interno al desactivar la franja horaria');
  }
}
