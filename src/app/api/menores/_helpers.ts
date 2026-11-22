import { NextResponse } from 'next/server';
import {
  AlergenoConflictError,
  AlergenoNotFoundError,
  AlergenoService,
  AlergenoValidationError,
} from '@/core/services/AlergenoService';
import {
  FamiliaConflictError,
  FamiliaNotFoundError,
  FamiliaService,
} from '@/core/services/FamiliaService';
import {
  MenorNotFoundError,
  MenorService,
  MenorValidationError,
} from '@/core/services/MenorService';
import { AlergenoRepository } from '@/infrastructure/repositories/AlergenoRepository';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository';
import { MenorRepository } from '@/infrastructure/repositories/MenorRepository';

export function createMenorAlergenoServices() {
  const familiaRepo = new FamiliaRepository();
  const menorRepo = new MenorRepository();
  const alergenoRepo = new AlergenoRepository();

  return {
    familiaService: new FamiliaService(familiaRepo),
    menorService: new MenorService(menorRepo, familiaRepo, alergenoRepo),
    alergenoService: new AlergenoService(alergenoRepo, menorRepo),
  };
}

export function parsePositiveId(rawId: string): number | null {
  if (!/^\d+$/.test(rawId)) {
    return null;
  }
  const num = Number(rawId);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export function handleMenorAlergenoApiError(error: unknown, fallbackMessage: string) {
  if (
    error instanceof FamiliaNotFoundError ||
    error instanceof MenorNotFoundError ||
    error instanceof AlergenoNotFoundError
  ) {
    return NextResponse.json({ success: false, error: error.message }, { status: 404 });
  }

  if (error instanceof FamiliaConflictError || error instanceof AlergenoConflictError) {
    return NextResponse.json({ success: false, error: error.message }, { status: 409 });
  }

  if (error instanceof SyntaxError) {
    return NextResponse.json({ success: false, error: 'Cuerpo JSON malformado' }, { status: 400 });
  }

  if (error instanceof MenorValidationError || error instanceof AlergenoValidationError) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }

  if (error instanceof Error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: false, error: fallbackMessage }, { status: 500 });
}
