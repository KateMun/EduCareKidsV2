'use client';

import { useMemo, useState } from 'react';
import { computeDynamicHourlyRate } from '@/core/services/PricingEngine';
import { calculateChildAge } from '@/core/services/ageCalculator';
import { Badge } from '@/components/ui/Badge';
import type { ServicioConTarifas } from './TarifasTable';

interface PricingSimulatorWidgetProps {
  servicios: ServicioConTarifas[];
}

export function PricingSimulatorWidget({ servicios }: PricingSimulatorWidgetProps) {
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    String(servicios[0]?.id_servicio ?? '')
  );
  const [mode, setMode] = useState<'meses' | 'fecha'>('meses');
  const [edadMeses, setEdadMeses] = useState<number>(18);
  const [fechaNacimiento, setFechaNacimiento] = useState<string>('');
  const [horas, setHoras] = useState<number>(1);

  const selectedService = useMemo(() => {
    const id = Number(selectedServiceId);
    return servicios.find((s) => s.id_servicio === id) ?? servicios[0] ?? null;
  }, [servicios, selectedServiceId]);

  const simulation = useMemo(() => {
    if (!selectedService) {
      return null;
    }

    let effectiveMeses = edadMeses;
    let edadLabel = `${Math.floor(edadMeses / 12)} años y ${edadMeses % 12} meses (${edadMeses} meses)`;

    if (mode === 'fecha' && /^\d{4}-\d{2}-\d{2}$/.test(fechaNacimiento)) {
      try {
        const calc = calculateChildAge(fechaNacimiento);
        effectiveMeses = calc.totalMonths;
        edadLabel = `${calc.etiquetaEdad} (${calc.totalMonths} meses)`;
      } catch {
        return { error: 'La fecha de nacimiento no puede ser futura o inválida.' } as const;
      }
    }

    const matchingRule =
      selectedService.tarifas_edad.find(
        (rule) =>
          rule.activo === 1 &&
          rule.rango_edad_min_meses <= effectiveMeses &&
          rule.rango_edad_max_meses >= effectiveMeses
      ) ?? null;

    const fallbackRecargo = effectiveMeses <= 24 ? 30 : effectiveMeses <= 60 ? 15 : 0;
    const porcentajeRecargo = matchingRule ? matchingRule.porcentaje_recargo : fallbackRecargo;
    const etiquetaTramo = matchingRule
      ? matchingRule.etiqueta_rango
      : effectiveMeses <= 24
        ? 'Lactante (0-2 años) · Por defecto'
        : effectiveMeses <= 60
          ? 'Infantil (3-5 años) · Por defecto'
          : 'Escolar (>5 años) · Tarifa estándar';

    const breakdown = computeDynamicHourlyRate(
      selectedService.precio_base_hora,
      porcentajeRecargo,
      horas > 0 ? horas : 1
    );

    return {
      error: null,
      edadLabel,
      etiquetaTramo,
      breakdown,
    } as const;
  }, [selectedService, mode, edadMeses, fechaNacimiento, horas]);

  return (
    <section className="card" style={{ display: 'grid', gap: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem', marginBottom: '0.2rem' }}>
            Simulador de Tarifas Dinámicas en Tiempo Real
          </h2>
          <p style={{ fontSize: '0.86rem', color: 'var(--muted)' }}>
            Desliza la edad del menor o introduce su fecha de nacimiento para comprobar al instante el
            recargo automático (+30% 0-2 años, +15% 3-5 años, 0% &gt;5 años).
          </p>
        </div>
        <Badge label="Cálculo reactivo exacto (céntimos)" />
      </div>

      <div className="form-grid">
        <label className="field-label">
          Modalidad de servicio
          <select
            className="field-input"
            value={selectedService?.id_servicio ?? ''}
            onChange={(e) => setSelectedServiceId(e.target.value)}
          >
            {servicios.map((srv) => (
              <option key={srv.id_servicio} value={srv.id_servicio}>
                {srv.nombre_servicio} ({srv.precio_base_hora.toFixed(2)} €/h)
              </option>
            ))}
          </select>
        </label>

        <label className="field-label">
          Modo de entrada de edad
          <select
            className="field-input"
            value={mode}
            onChange={(e) => setMode(e.target.value === 'fecha' ? 'fecha' : 'meses')}
          >
            <option value="meses">Deslizador por edad en meses</option>
            <option value="fecha">Fecha de nacimiento exacta</option>
          </select>
        </label>

        <label className="field-label">
          Duración simulada (horas)
          <input
            type="number"
            min="0.5"
            step="0.5"
            className="field-input"
            value={horas}
            onChange={(e) => setHoras(Math.max(0.5, Number(e.target.value) || 1))}
          />
        </label>
      </div>

      {mode === 'meses' ? (
        <label className="field-label">
          Edad del menor: {edadMeses} meses ({(edadMeses / 12).toFixed(1)} años)
          <input
            aria-label="Deslizador de edad en meses"
            type="range"
            min={0}
            max={144}
            step={1}
            value={edadMeses}
            onChange={(e) => setEdadMeses(Number(e.target.value))}
          />
        </label>
      ) : (
        <label className="field-label" style={{ maxWidth: '280px' }}>
          Fecha de nacimiento del menor
          <input
            type="date"
            className="field-input"
            value={fechaNacimiento}
            onChange={(e) => setFechaNacimiento(e.target.value)}
          />
        </label>
      )}

      {simulation?.error ? (
        <p className="field-error" role="alert">
          {simulation.error}
        </p>
      ) : simulation ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: '0.75rem',
            background: 'var(--bg)',
            border: '1px solid var(--border)',
            borderRadius: '10px',
            padding: '0.9rem',
          }}
        >
          <div>
            <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Tramo aplicado</span>
            <p style={{ fontWeight: 600, fontSize: '0.9rem' }}>{simulation.etiquetaTramo}</p>
            <p style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>{simulation.edadLabel}</p>
          </div>
          <div>
            <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Tarifa base</span>
            <p style={{ fontWeight: 700, fontSize: '1.05rem' }}>
              {simulation.breakdown.precioBaseHora.toFixed(2)} €/h
            </p>
          </div>
          <div>
            <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Recargo etario</span>
            <p style={{ fontWeight: 700, fontSize: '1.05rem' }}>
              +{simulation.breakdown.porcentajeRecargo}% (+
              {simulation.breakdown.importeRecargoHora.toFixed(2)} €)
            </p>
          </div>
          <div>
            <span style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Precio final dinámico</span>
            <p style={{ fontWeight: 800, fontSize: '1.25rem', color: 'var(--accent)' }}>
              {simulation.breakdown.precioFinalHora.toFixed(2)} €/h
            </p>
            {simulation.breakdown.duracionHoras !== 1 && (
              <p style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                Total {simulation.breakdown.duracionHoras} h:{' '}
                <strong>{simulation.breakdown.importeTotal.toFixed(2)} €</strong>
              </p>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
