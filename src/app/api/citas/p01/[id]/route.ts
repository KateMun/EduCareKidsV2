import { NextRequest, NextResponse } from 'next/server';
import { P01AgendaSyncService } from '@/core/services/P01AgendaSyncService';
import { DatabaseConnection } from '@/infrastructure/database/connection';
import {
  ensureAgendaBaseInicializada,
  handleAgendaApiError,
  parsePositiveId,
} from '../../_helpers';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

interface ReprogramarBody {
  fecha_cita: string;
  hora_inicio: string;
  hora_fin: string;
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

    const body = (await request.json()) as ReprogramarBody;
    ensureAgendaBaseInicializada();

    const syncService = new P01AgendaSyncService(DatabaseConnection.getInstance());
    const result = syncService.reprogramarCitaConSincronizacion(
      id,
      body.fecha_cita,
      body.hora_inicio,
      body.hora_fin
    );

    return NextResponse.json({
      success: true,
      data: result.cita,
      bloqueos: result.bloqueos,
    });
  } catch (error: unknown) {
    return handleAgendaApiError(error, 'Error interno al reprogramar la cita con P01');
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

    const syncService = new P01AgendaSyncService(DatabaseConnection.getInstance());
    const result = syncService.cancelarCitaConLiberacion(id);

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error: unknown) {
    return handleAgendaApiError(error, 'Error interno al cancelar la cita con P01');
  }
}
