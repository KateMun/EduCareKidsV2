import { NextRequest, NextResponse } from 'next/server';
import type { CreateServicioDTO } from '@/core/domain/entities/Servicio';
import {
  createCatalogoTarifasServices,
  ensureCatalogoInicializado,
  handleCatalogoApiError,
} from './_helpers';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const initIfEmpty = params.get('init') !== 'false';
    const { servicioService, tarifaService } = initIfEmpty
      ? ensureCatalogoInicializado()
      : createCatalogoTarifasServices();

    const rawActivo = params.get('activo');
    const activo = rawActivo === 'all' ? 'all' : rawActivo === '0' ? 0 : 1;

    const rawDespl = params.get('desplazamiento');
    const requiereDesplazamiento =
      rawDespl === '1' ? 1 : rawDespl === '0' ? 0 : 'all';

    const query = params.get('q') ?? undefined;

    const { items, total } = servicioService.listarServicios({
      activo,
      requiere_desplazamiento: requiereDesplazamiento,
      query,
      limit: 100,
    });

    const data = items.map((servicio) => ({
      ...servicio,
      tarifas_edad: servicio.id_servicio
        ? tarifaService.listarPorServicio(servicio.id_servicio, activo)
        : [],
    }));

    return NextResponse.json({
      success: true,
      data,
      total,
    });
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al listar servicios');
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateServicioDTO;
    const { servicioService } = createCatalogoTarifasServices();

    const created = servicioService.crearServicio(body);
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al crear el servicio');
  }
}
