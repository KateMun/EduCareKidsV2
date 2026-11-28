'use client';

import { useState } from 'react';
import type { Servicio } from '@/core/domain/entities/Servicio';
import type { TarifaEdad } from '@/core/domain/entities/TarifaEdad';
import { Badge } from '@/components/ui/Badge';

export interface ServicioConTarifas extends Servicio {
  tarifas_edad: TarifaEdad[];
}

interface TarifasTableProps {
  servicios: ServicioConTarifas[];
  onUpdated: () => void;
}

export function TarifasTable({ servicios, onUpdated }: TarifasTableProps) {
  const [editingServiceId, setEditingServiceId] = useState<number | null>(null);
  const [servicePriceInput, setServicePriceInput] = useState<string>('');
  const [editingTarifaId, setEditingTarifaId] = useState<number | null>(null);
  const [recargoInput, setRecargoInput] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSaveServicePrice = async (idServicio: number) => {
    setSaving(true);
    setErrorMessage(null);
    try {
      const parsed = Number(servicePriceInput);
      const res = await fetch(`/api/servicios/${idServicio}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ precio_base_hora: parsed }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMessage(json.error || 'No se pudo actualizar la tarifa base');
        return;
      }
      setEditingServiceId(null);
      onUpdated();
    } catch {
      setErrorMessage('Error de conexión al guardar la tarifa base');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTarifaRecargo = async (idTarifa: number) => {
    setSaving(true);
    setErrorMessage(null);
    try {
      const parsed = Number(recargoInput);
      const res = await fetch(`/api/tarifas-edad/${idTarifa}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ porcentaje_recargo: parsed }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMessage(json.error || 'No se pudo actualizar el recargo etario');
        return;
      }
      setEditingTarifaId(null);
      onUpdated();
    } catch {
      setErrorMessage('Error de conexión al guardar el porcentaje de recargo');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card" style={{ display: 'grid', gap: '1rem' }}>
      <div>
        <h2 style={{ fontSize: '1.15rem', marginBottom: '0.25rem' }}>
          Panel Administrativo de Modalidades y Tramos de Edad (CRUD 04 y 05)
        </h2>
        <p style={{ fontSize: '0.88rem', color: 'var(--muted)' }}>
          Edita en caliente la tarifa base por hora de cada servicio o los porcentajes paramétricos en{' '}
          <code>tarifas_edad</code> sin modificar código fuente.
        </p>
      </div>

      {errorMessage && (
        <p className="field-error" role="alert">
          {errorMessage}
        </p>
      )}

      <div style={{ display: 'grid', gap: '0.85rem' }}>
        {servicios.map((servicio) => {
          const isEditingPrice = editingServiceId === servicio.id_servicio;
          return (
            <div
              key={servicio.id_servicio}
              style={{
                border: '1px solid var(--border)',
                borderRadius: '10px',
                padding: '0.9rem',
                display: 'grid',
                gap: '0.65rem',
                background: 'var(--bg)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.6rem',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong>{servicio.nombre_servicio}</strong>
                    <Badge variant="info" label={servicio.codigo_servicio} />
                    <Badge
                      variant={servicio.requiere_desplazamiento === 1 ? 'warning' : 'success'}
                      label={
                        servicio.requiere_desplazamiento === 1
                          ? 'Presencial (Desplazamiento <= 25 km)'
                          : 'Remoto / Asíncrono'
                      }
                    />
                  </div>
                  {servicio.descripcion && (
                    <p style={{ fontSize: '0.82rem', color: 'var(--muted)', marginTop: '0.2rem' }}>
                      {servicio.descripcion}
                    </p>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {isEditingPrice ? (
                    <>
                      <input
                        aria-label={`Nuevo precio base para ${servicio.nombre_servicio}`}
                        type="number"
                        step="0.5"
                        min="0"
                        className="field-input"
                        style={{ width: '105px' }}
                        value={servicePriceInput}
                        onChange={(e) => setServicePriceInput(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={saving}
                        onClick={() => handleSaveServicePrice(servicio.id_servicio!)}
                      >
                        Guardar
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setEditingServiceId(null)}
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <>
                      <strong style={{ fontSize: '1.05rem', color: 'var(--accent)' }}>
                        {servicio.precio_base_hora.toFixed(2)} €/h
                      </strong>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '0.32rem 0.65rem', fontSize: '0.8rem' }}
                        onClick={() => {
                          setEditingServiceId(servicio.id_servicio!);
                          setServicePriceInput(String(servicio.precio_base_hora));
                        }}
                      >
                        Editar tarifa base
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div style={{ display: 'grid', gap: '0.4rem' }}>
                {servicio.tarifas_edad.map((tramo) => {
                  const isEditingTarifa = editingTarifaId === tramo.id_tarifa;
                  return (
                    <div
                      key={tramo.id_tarifa}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.5rem',
                        background: '#ffffff',
                        border: '1px solid var(--border)',
                        borderRadius: '8px',
                        padding: '0.45rem 0.7rem',
                        fontSize: '0.84rem',
                      }}
                    >
                      <span>
                        <strong>
                          {tramo.rango_edad_min_meses}–{tramo.rango_edad_max_meses} meses:
                        </strong>{' '}
                        {tramo.etiqueta_rango}
                      </span>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        {isEditingTarifa ? (
                          <>
                            <input
                              aria-label={`Nuevo recargo % para ${tramo.etiqueta_rango}`}
                              type="number"
                              step="0.5"
                              min="0"
                              max="100"
                              className="field-input"
                              style={{ width: '90px', padding: '0.28rem 0.45rem' }}
                              value={recargoInput}
                              onChange={(e) => setRecargoInput(e.target.value)}
                            />
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ padding: '0.25rem 0.55rem', fontSize: '0.78rem' }}
                              disabled={saving}
                              onClick={() => handleSaveTarifaRecargo(tramo.id_tarifa!)}
                            >
                              Guardar %
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ padding: '0.25rem 0.55rem', fontSize: '0.78rem' }}
                              onClick={() => setEditingTarifaId(null)}
                            >
                              Cancelar
                            </button>
                          </>
                        ) : (
                          <>
                            <Badge
                              variant={tramo.porcentaje_recargo > 0 ? 'warning' : 'success'}
                              label={`+${tramo.porcentaje_recargo}%`}
                            />
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ padding: '0.25rem 0.55rem', fontSize: '0.78rem' }}
                              onClick={() => {
                                setEditingTarifaId(tramo.id_tarifa!);
                                setRecargoInput(String(tramo.porcentaje_recargo));
                              }}
                            >
                              Ajustar %
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
