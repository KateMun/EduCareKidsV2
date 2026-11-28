import { NextRequest, NextResponse } from 'next/server';
import type { UpdateTarifaEdadDTO } from '@/core/domain/entities/TarifaEdad';
import {
  createCatalogoTarifasServices,
  handleCatalogoApiError,
  parsePositiveId,
} from '../../servicios/_helpers';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de tarifa inválido' },
        { status: 400 }
      );
    }

    const { tarifaService } = createCatalogoTarifasServices();
    const tarifa = tarifaService.obtenerPorId(id);

    return NextResponse.json({ success: true, data: tarifa });
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al consultar el tramo tarifario');
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de tarifa inválido' },
        { status: 400 }
      );
    }

    const body = (await request.json()) as UpdateTarifaEdadDTO;
    const { tarifaService } = createCatalogoTarifasServices();
    const updated = tarifaService.actualizarTramo(id, body);

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al actualizar el tramo tarifario');
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de tarifa inválido' },
        { status: 400 }
      );
    }

    const { tarifaService } = createCatalogoTarifasServices();
    tarifaService.darDeBaja(id);

    return NextResponse.json({ success: true, deactivatedId: id });
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al dar de baja el tramo tarifario');
  }
}
