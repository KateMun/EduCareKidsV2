import { NextRequest, NextResponse } from 'next/server';
import type { CreateTarifaEdadDTO } from '@/core/domain/entities/TarifaEdad';
import {
  createCatalogoTarifasServices,
  handleCatalogoApiError,
  parsePositiveId,
} from '../servicios/_helpers';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { tarifaService } = createCatalogoTarifasServices();
    const params = request.nextUrl.searchParams;

    const rawServicioId = params.get('id_servicio');
    let idServicio: number | undefined;
    if (rawServicioId !== null && rawServicioId !== '') {
      const parsed = parsePositiveId(rawServicioId);
      if (!parsed) {
        return NextResponse.json(
          { success: false, error: 'Identificador de servicio inválido' },
          { status: 400 }
        );
      }
      idServicio = parsed;
    }

    const rawActivo = params.get('activo');
    const activo = rawActivo === 'all' ? 'all' : rawActivo === '0' ? 0 : 1;

    const data =
      idServicio !== undefined
        ? tarifaService.listarPorServicio(idServicio, activo)
        : tarifaService.listarTramos({ activo });

    return NextResponse.json({ success: true, data });
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al listar tramos de tarifa');
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateTarifaEdadDTO;
    const { tarifaService } = createCatalogoTarifasServices();

    const created = tarifaService.crearTramo(body);
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al crear la tarifa por edad');
  }
}
