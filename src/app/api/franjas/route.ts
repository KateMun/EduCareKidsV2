import { NextRequest, NextResponse } from 'next/server';
import type { CreateFranjaHorariaDTO } from '@/core/domain/entities/FranjaHoraria';
import {
  createAgendaServices,
  ensureAgendaBaseInicializada,
  handleAgendaApiError,
} from '../citas/_helpers';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const initIfEmpty = params.get('init') !== 'false';
    const { franjaService } = initIfEmpty
      ? ensureAgendaBaseInicializada()
      : createAgendaServices();

    const rawDia = params.get('dia_semana');
    const diaSemana = rawDia ? Number(rawDia) : undefined;
    const rawActivo = params.get('activo');
    const activo = rawActivo === 'all' ? 'all' : rawActivo === '0' ? 0 : 1;

    const data = franjaService.listarFranjas({
      dia_semana: diaSemana,
      activo,
    });

    return NextResponse.json({ success: true, data });
  } catch (error: unknown) {
    return handleAgendaApiError(error, 'Error interno al listar franjas horarias');
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateFranjaHorariaDTO;
    const { franjaService } = createAgendaServices();

    const created = franjaService.crearFranja(body);
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: unknown) {
    return handleAgendaApiError(error, 'Error interno al crear la franja horaria');
  }
}
