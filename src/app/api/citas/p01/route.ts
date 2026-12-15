import { NextRequest, NextResponse } from 'next/server';
import {
  OutOfServiceRadiusError,
  P01RoadMovementEngine,
  type P01BookingRequest,
} from '@/core/services/P01RoadMovementEngine';
import { DatabaseConnection } from '@/infrastructure/database/connection';
import { ensureAgendaBaseInicializada, handleAgendaApiError } from '../_helpers';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as P01BookingRequest;
    ensureAgendaBaseInicializada();

    const db = DatabaseConnection.getInstance();
    const engine = new P01RoadMovementEngine(db);
    const result = engine.programarReservaConP01(body);

    return NextResponse.json(
      {
        success: true,
        data: result.cita,
        bloqueos: result.bloqueos,
        zona: result.zona,
        suplementoDesplazamiento: result.suplementoDesplazamiento,
        precioTotal: result.precioTotal,
        margenMinutosAplicado: result.margenMinutosAplicado,
        enlaceReunion: result.enlaceReunion,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (error instanceof OutOfServiceRadiusError) {
      return NextResponse.json(
        {
          success: false,
          code: error.code,
          error: error.message,
          distanciaKm: error.distanciaKm,
          radioMaxKm: error.radioMaxKm,
        },
        { status: 422 }
      );
    }
    return handleAgendaApiError(error, 'Error interno al ejecutar el motor autónomo P01');
  }
}
