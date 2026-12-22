import { NextRequest, NextResponse } from 'next/server';
import {
  BonoDebitValidationError,
  InsufficientBonoBalanceError,
  P02BonoDebitEngine,
} from '@/core/services/P02BonoDebitEngine';
import { P03LowBalanceAlertEngine } from '@/core/services/P03LowBalanceAlertEngine';
import { DatabaseConnection } from '@/infrastructure/database/connection';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      id_familia?: number;
      duracion_horas?: number;
      id_bono_familia?: number;
      id_cita?: number;
    };

    if (!body.id_familia || !body.duracion_horas) {
      return NextResponse.json(
        { success: false, error: 'id_familia y duracion_horas son obligatorios' },
        { status: 400 }
      );
    }

    const db = DatabaseConnection.getInstance();
    const p02 = new P02BonoDebitEngine(db);
    const p03 = new P03LowBalanceAlertEngine(db);

    const debit = p02.descontarHoras({
      id_familia: Number(body.id_familia),
      duracion_horas: Number(body.duracion_horas),
      id_bono_familia: body.id_bono_familia ? Number(body.id_bono_familia) : undefined,
      id_cita: body.id_cita ? Number(body.id_cita) : undefined,
    });

    const p03Result = p03.evaluarYAlertar(debit.bonoActualizado);

    return NextResponse.json({
      success: true,
      debit,
      alertaP03: p03Result,
    });
  } catch (error: unknown) {
    if (error instanceof InsufficientBonoBalanceError) {
      return NextResponse.json(
        { success: false, code: error.code, error: error.message },
        { status: 422 }
      );
    }
    if (error instanceof BonoDebitValidationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : 'Error al procesar débito P02';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
