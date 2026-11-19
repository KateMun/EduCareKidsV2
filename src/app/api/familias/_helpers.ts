import { NextResponse } from 'next/server';
import {
  FamiliaConflictError,
  FamiliaNotFoundError,
  FamiliaService,
} from '@/core/services/FamiliaService';
import { DistanceEligibilityService } from '@/core/services/DistanceEligibilityService';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository';
import { SedeConfigRepository } from '@/infrastructure/repositories/SedeConfigRepository';

export function createFamiliaServices() {
  const familiaRepo = new FamiliaRepository();
  const sedeRepo = new SedeConfigRepository();
  return {
    familiaService: new FamiliaService(familiaRepo),
    eligibilityService: new DistanceEligibilityService(sedeRepo),
  };
}

export function parsePositiveId(rawId: string): number | null {
  if (!/^\d+$/.test(rawId)) {
    return null;
  }
  const num = Number(rawId);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export function handleFamiliaApiError(error: unknown, fallbackMessage: string) {
  if (error instanceof FamiliaNotFoundError) {
    return NextResponse.json({ success: false, error: error.message }, { status: 404 });
  }
  if (error instanceof FamiliaConflictError) {
    return NextResponse.json({ success: false, error: error.message }, { status: 409 });
  }
  if (error instanceof SyntaxError) {
    return NextResponse.json({ success: false, error: 'Cuerpo JSON malformado' }, { status: 400 });
  }
  if (error instanceof Error) {
    const isClientValidation =
      /obligatorio|vacío|inválido|inválida|formato|dígitos|estado/i.test(error.message);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: isClientValidation ? 400 : 500 }
    );
  }
  return NextResponse.json({ success: false, error: fallbackMessage }, { status: 500 });
}
