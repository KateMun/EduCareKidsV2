export type FranjaEtaria = 'LACTANTE_0_2' | 'INFANTIL_3_5' | 'ESCOLAR_MAYOR_5';

export interface ChildAgeResult {
  years: number;
  months: number;
  days: number;
  totalMonths: number;
  decimalYears: number;
  franja: FranjaEtaria;
  recargoPorcentaje: 30 | 15 | 0;
  etiquetaEdad: string;
}

function parseUtcDate(input: Date | string): { year: number; month: number; day: number } {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) {
      throw new Error('Fecha de nacimiento inválida');
    }
    return {
      year: input.getUTCFullYear(),
      month: input.getUTCMonth() + 1,
      day: input.getUTCDate(),
    };
  }

  const trimmed = input.trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    throw new Error(`Formato de fecha inválido (${input}): se esperaba YYYY-MM-DD`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));

  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`Fecha de calendario inexistente: ${input}`);
  }

  return { year, month, day };
}

function daysInUtcMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function classifyFranja(totalMonths: number): {
  franja: FranjaEtaria;
  recargoPorcentaje: 30 | 15 | 0;
} {
  if (totalMonths <= 24) {
    return { franja: 'LACTANTE_0_2', recargoPorcentaje: 30 };
  }
  if (totalMonths <= 60) {
    return { franja: 'INFANTIL_3_5', recargoPorcentaje: 15 };
  }
  return { franja: 'ESCOLAR_MAYOR_5', recargoPorcentaje: 0 };
}

function formatEtiquetaEdad(years: number, months: number, days: number, decimalYears: number): string {
  if (years === 0 && months === 0) {
    return `${days} ${days === 1 ? 'día' : 'días'}`;
  }
  if (years === 0) {
    return `${months} ${months === 1 ? 'mes' : 'meses'}`;
  }
  if (months === 0) {
    return `${years} ${years === 1 ? 'año' : 'años'}`;
  }
  const yearLabel = years === 1 ? 'año' : 'años';
  const monthLabel = months === 1 ? 'mes' : 'meses';
  return `${years} ${yearLabel} y ${months} ${monthLabel} (${decimalYears} años)`;
}

/**
 * Función pura (3FN) que calcula la edad exacta en años, meses y días y clasifica la franja etaria.
 * No persiste resultados en BD para evitar redundancias o datos obsoletos.
 */
export function calculateChildAge(
  birthDate: Date | string,
  referenceDate: Date | string = new Date()
): ChildAgeResult {
  const birth = parseUtcDate(birthDate);
  const ref = parseUtcDate(referenceDate);

  const birthUtcMs = Date.UTC(birth.year, birth.month - 1, birth.day);
  const refUtcMs = Date.UTC(ref.year, ref.month - 1, ref.day);
  if (birthUtcMs > refUtcMs) {
    throw new Error('La fecha de nacimiento no puede ser posterior a la fecha de referencia');
  }

  let years = ref.year - birth.year;
  let months = ref.month - birth.month;
  let days = ref.day - birth.day;

  if (days < 0) {
    months -= 1;
    const prevMonthYear = ref.month === 1 ? ref.year - 1 : ref.year;
    const prevMonth = ref.month === 1 ? 12 : ref.month - 1;
    days += daysInUtcMonth(prevMonthYear, prevMonth);
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalMonths = years * 12 + months;
  const decimalYears = Math.round((totalMonths / 12) * 100) / 100;
  const { franja, recargoPorcentaje } = classifyFranja(totalMonths);
  const etiquetaEdad = formatEtiquetaEdad(years, months, days, decimalYears);

  return {
    years,
    months,
    days,
    totalMonths,
    decimalYears,
    franja,
    recargoPorcentaje,
    etiquetaEdad,
  };
}
