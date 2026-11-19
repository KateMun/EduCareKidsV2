import { NextRequest, NextResponse } from 'next/server';
import type { UpdateFamiliaDTO } from '@/core/domain/entities/Familia';
import {
  createFamiliaServices,
  handleFamiliaApiError,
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
      return NextResponse.json({ success: false, error: 'Identificador de familia inválido' }, { status: 400 });
    }

    const { familiaService, eligibilityService } = createFamiliaServices();
    const detalle = familiaService.obtenerDetalleConMenores(id);
    const elegibilidad = eligibilityService.evaluarDistancia(detalle.distancia_sede_km);

    return NextResponse.json({
      success: true,
      data: {
        ...detalle,
        elegibilidad,
      },
    });
  } catch (error: unknown) {
    return handleFamiliaApiError(error, 'Error interno al consultar detalle familiar');
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Identificador de familia inválido' }, { status: 400 });
    }

    const body = (await request.json()) as UpdateFamiliaDTO;
    const { familiaService, eligibilityService } = createFamiliaServices();

    const updated = familiaService.actualizarFamilia(id, body);
    const enriched = eligibilityService.enriquecerFamilia(updated);

    return NextResponse.json({ success: true, data: enriched });
  } catch (error: unknown) {
    return handleFamiliaApiError(error, 'Error interno al actualizar la familia');
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Identificador de familia inválido' }, { status: 400 });
    }

    const { familiaService } = createFamiliaServices();
    familiaService.darDeBaja(id);

    return NextResponse.json({ success: true, deactivatedId: id });
  } catch (error: unknown) {
    return handleFamiliaApiError(error, 'Error interno al dar de baja la familia');
  }
}
