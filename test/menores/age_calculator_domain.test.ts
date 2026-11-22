import { describe, expect, it } from 'vitest';
import { calculateChildAge } from '@/core/services/ageCalculator.ts';

describe('Cálculo Dinámico de Edad 3FN y Clasificación Etaria (ECK-43 / SUB-202-01)', () => {
  it('retorna exactamente 1 año y 6 meses (1.5 años) y franja LACTANTE_0_2 para un menor de 18 meses', () => {
    const res = calculateChildAge('2025-05-21', '2026-11-21');

    expect(res.years).toBe(1);
    expect(res.months).toBe(6);
    expect(res.totalMonths).toBe(18);
    expect(res.decimalYears).toBe(1.5);
    expect(res.etiquetaEdad).toBe('1 año y 6 meses (1.5 años)');
    expect(res.franja).toBe('LACTANTE_0_2');
    expect(res.recargoPorcentaje).toBe(30);
  });

  it('retorna 4 años y franja INFANTIL_3_5 (+15%) para un menor de 4 años', () => {
    const res = calculateChildAge('2022-11-21', '2026-11-21');

    expect(res.years).toBe(4);
    expect(res.months).toBe(0);
    expect(res.totalMonths).toBe(48);
    expect(res.etiquetaEdad).toBe('4 años');
    expect(res.franja).toBe('INFANTIL_3_5');
    expect(res.recargoPorcentaje).toBe(15);
  });

  it('gestiona recién nacidos (0 días), años bisiestos y fronteras exactas de 2 y 5 años', () => {
    const recienNacido = calculateChildAge('2026-11-21', '2026-11-21');
    expect(recienNacido.totalMonths).toBe(0);
    expect(recienNacido.days).toBe(0);
    expect(recienNacido.franja).toBe('LACTANTE_0_2');

    // Día exacto del 2º cumpleaños (24 meses -> LACTANTE_0_2) y un mes después (25 meses -> INFANTIL_3_5)
    expect(calculateChildAge('2024-11-21', '2026-11-21').franja).toBe('LACTANTE_0_2');
    expect(calculateChildAge('2024-10-21', '2026-11-21').franja).toBe('INFANTIL_3_5');

    // Día exacto del 5º cumpleaños (60 meses -> INFANTIL_3_5) y un mes después (61 meses -> ESCOLAR_MAYOR_5)
    expect(calculateChildAge('2021-11-21', '2026-11-21').franja).toBe('INFANTIL_3_5');
    const escolar = calculateChildAge('2021-10-21', '2026-11-21');
    expect(escolar.franja).toBe('ESCOLAR_MAYOR_5');
    expect(escolar.recargoPorcentaje).toBe(0);

    // Año bisiesto: nacido el 29 de febrero de 2024
    const bisiestoAniversario = calculateChildAge('2024-02-29', '2026-03-01');
    expect(bisiestoAniversario.years).toBe(2);
    expect(bisiestoAniversario.months).toBe(0);
    expect(bisiestoAniversario.days).toBe(0);

    const bisiestoDiaDespues = calculateChildAge('2024-02-29', '2026-03-02');
    expect(bisiestoDiaDespues.years).toBe(2);
    expect(bisiestoDiaDespues.months).toBe(0);
    expect(bisiestoDiaDespues.days).toBe(1);
  });

  it('rechaza fechas futuras o con formato inválido', () => {
    expect(() => calculateChildAge('2027-01-01', '2026-11-21')).toThrow(/posterior/);
    expect(() => calculateChildAge('2024-02-30', '2026-11-21')).toThrow(/inexistente/);
    expect(() => calculateChildAge('21/11/2024', '2026-11-21')).toThrow(/Formato de fecha inválido/);
  });
});
