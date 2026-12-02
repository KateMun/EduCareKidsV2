import { NextRequest, NextResponse } from 'next/server';
import type { UpdateServicioDTO } from '@/core/domain/entities/Servicio';
import {
  createCatalogoTarifasServices,
  handleCatalogoApiError,
  parsePositiveId,
  safeRevalidateCatalogoTags,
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
        { success: false, error: 'Identificador de servicio inválido' },
        { status: 400 }
      );
    }

    const { servicioService, tarifaService } = createCatalogoTarifasServices();
    const servicio = servicioService.obtenerPorId(id);
    const tarifas_edad = tarifaService.listarPorServicio(id, servicio.activo === 0 ? 'all' : 1);

    return NextResponse.json({
      success: true,
      data: {
        ...servicio,
        tarifas_edad,
      },
    });
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al consultar el servicio');
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de servicio inválido' },
        { status: 400 }
      );
    }

    const body = (await request.json()) as UpdateServicioDTO;
    const { servicioService } = createCatalogoTarifasServices();
    const updated = servicioService.actualizarServicio(id, body);
    safeRevalidateCatalogoTags();

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al actualizar el servicio');
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de servicio inválido' },
        { status: 400 }
      );
    }

    const { servicioService } = createCatalogoTarifasServices();
    servicioService.darDeBaja(id);

    return NextResponse.json({ success: true, deactivatedId: id });
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al dar de baja el servicio');
  }
}
