import { describe, expect, it } from 'vitest';
import { calculateChildAge } from '@/core/services/ageCalculator.ts';

describe('PRU-01 · Suite Automatizada de Cálculo de Edad 3FN (ECK-47 / SUB-203-01)', () => {
  it('Caso 1: menor nacido hace exactamente 18 meses -> 1.5 años y recargo lactante (+30%)', () => {
    const res = calculateChildAge('2025-05-24', '2026-11-24');

    expect(res.years).toBe(1);
    expect(res.months).toBe(6);
    expect(res.days).toBe(0);
    expect(res.totalMonths).toBe(18);
    expect(res.decimalYears).toBe(1.5);
    expect(res.franja).toBe('LACTANTE_0_2');
    expect(res.recargoPorcentaje).toBe(30);
    expect(res.etiquetaEdad).toContain('1.5 años');
  });

  it('Caso 2: menor de exactamente 4 años -> 4 años y tramo infantil (+15%)', () => {
    const res = calculateChildAge('2022-11-24', '2026-11-24');

    expect(res.years).toBe(4);
    expect(res.months).toBe(0);
    expect(res.days).toBe(0);
    expect(res.totalMonths).toBe(48);
    expect(res.decimalYears).toBe(4);
    expect(res.franja).toBe('INFANTIL_3_5');
    expect(res.recargoPorcentaje).toBe(15);
    expect(res.etiquetaEdad).toBe('4 años');
  });

  it('Caso 3: menor recién nacido con 0 días de vida -> 0 días y lactante (+30%)', () => {
    const res = calculateChildAge('2026-11-24', '2026-11-24');

    expect(res.years).toBe(0);
    expect(res.months).toBe(0);
    expect(res.days).toBe(0);
    expect(res.totalMonths).toBe(0);
    expect(res.decimalYears).toBe(0);
    expect(res.franja).toBe('LACTANTE_0_2');
    expect(res.recargoPorcentaje).toBe(30);
    expect(res.etiquetaEdad).toBe('0 días');
  });

  it('Caso 4: casos borde exactos en 2º cumpleaños (24->25 meses) y 5º cumpleaños (60->61 meses)', () => {
    const exactTwoYears = calculateChildAge('2024-11-24', '2026-11-24');
    expect(exactTwoYears.totalMonths).toBe(24);
    expect(exactTwoYears.franja).toBe('LACTANTE_0_2');
    expect(exactTwoYears.recargoPorcentaje).toBe(30);

    const twoYearsOneMonth = calculateChildAge('2024-10-24', '2026-11-24');
    expect(twoYearsOneMonth.totalMonths).toBe(25);
    expect(twoYearsOneMonth.franja).toBe('INFANTIL_3_5');
    expect(twoYearsOneMonth.recargoPorcentaje).toBe(15);

    const exactFiveYears = calculateChildAge('2021-11-24', '2026-11-24');
    expect(exactFiveYears.totalMonths).toBe(60);
    expect(exactFiveYears.franja).toBe('INFANTIL_3_5');
    expect(exactFiveYears.recargoPorcentaje).toBe(15);

    const fiveYearsOneMonth = calculateChildAge('2021-10-24', '2026-11-24');
    expect(fiveYearsOneMonth.totalMonths).toBe(61);
    expect(fiveYearsOneMonth.franja).toBe('ESCOLAR_MAYOR_5');
    expect(fiveYearsOneMonth.recargoPorcentaje).toBe(0);
  });
});
