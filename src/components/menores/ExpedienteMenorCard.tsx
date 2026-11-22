'use client';

import { useState } from 'react';
import type { AlergenoMenor } from '@/core/domain/entities/Alergeno';
import type { MenorConEdad } from '@/core/domain/entities/Menor';
import { Badge } from '@/components/ui/Badge';
import { AlergenosSelector } from './AlergenosSelector';

export interface MenorExpedienteItem extends MenorConEdad {
  alergenos: AlergenoMenor[];
}

interface ExpedienteMenorCardProps {
  menor: MenorExpedienteItem;
  familiaLabel?: string;
  onEditMenor: (menor: MenorExpedienteItem) => void;
  onDeactivateMenor: (idMenor: number) => void;
  onRefresh: () => void;
}

const FRANJA_LABELS: Record<MenorConEdad['edad']['franja'], string> = {
  LACTANTE_0_2: 'Lactante (0-2 años)',
  INFANTIL_3_5: 'Infantil (3-5 años)',
  ESCOLAR_MAYOR_5: 'Escolar (>5 años)',
};

export function ExpedienteMenorCard({
  menor,
  familiaLabel,
  onEditMenor,
  onDeactivateMenor,
  onRefresh,
}: ExpedienteMenorCardProps) {
  const [showAllergenForm, setShowAllergenForm] = useState(false);
  const [editingAllergen, setEditingAllergen] = useState<AlergenoMenor | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const isActive = menor.activo === 1;
  const hasSevereAllergy = menor.alergenos.some(
    (al) => al.activo === 1 && (al.gravedad === 'GRAVE' || al.gravedad === 'ANAFILACTICA')
  );

  const handleDeactivateAllergen = async (idAlergeno: number) => {
    setActionError(null);
    try {
      const res = await fetch(`/api/alergenos/${idAlergeno}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionError(json.error || 'No se pudo archivar el alérgeno');
        return;
      }
      onRefresh();
    } catch {
      setActionError('Error de red al archivar el alérgeno');
    }
  };

  return (
    <article
      className="card"
      style={{
        display: 'grid',
        gap: '0.85rem',
        opacity: isActive ? 1 : 0.72,
        borderColor: hasSevereAllergy ? 'var(--danger)' : undefined,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div>
          <h3 style={{ fontSize: '1.08rem' }}>
            {menor.nombre} {menor.apellidos}
          </h3>
          <p style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
            Nacimiento: {menor.fecha_nacimiento}
            {familiaLabel ? ` · Familia: ${familiaLabel}` : ''}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          <Badge variant="info" label={`${menor.edad.etiquetaEdad} · ${FRANJA_LABELS[menor.edad.franja]}`} />
          <Badge
            variant={menor.edad.recargoPorcentaje > 0 ? 'warning' : 'success'}
            label={`Recargo etario: +${menor.edad.recargoPorcentaje}%`}
          />
          {hasSevereAllergy && <Badge variant="warning" label="Alerta clínica prioritaria" />}
          {!isActive && <Badge variant="warning" label="Baja lógica" />}
        </div>
      </div>

      {menor.observaciones && (
        <p style={{ fontSize: '0.88rem', color: 'var(--text)' }}>
          <strong>Observaciones:</strong> {menor.observaciones}
        </p>
      )}

      <div style={{ display: 'grid', gap: '0.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <strong style={{ fontSize: '0.9rem' }}>
            Alérgenos y pautas médicas ({menor.alergenos.length})
          </strong>
          {isActive && menor.id_menor && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0.32rem 0.65rem', fontSize: '0.8rem' }}
              onClick={() => {
                setEditingAllergen(null);
                setShowAllergenForm((prev) => !prev);
              }}
            >
              {showAllergenForm && !editingAllergen ? 'Cerrar panel clínico' : '+ Añadir alérgeno'}
            </button>
          )}
        </div>

        {menor.alergenos.length === 0 ? (
          <p style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
            Sin alergias ni intolerancias declaradas.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            {menor.alergenos.map((alergeno) => {
              const isCritical =
                alergeno.gravedad === 'GRAVE' || alergeno.gravedad === 'ANAFILACTICA';
              return (
                <div
                  key={alergeno.id_alergeno}
                  style={{
                    padding: '0.65rem 0.8rem',
                    borderRadius: '8px',
                    border: `1px solid ${isCritical ? 'var(--danger)' : 'var(--border)'}`,
                    background: isCritical ? '#fef2f2' : 'var(--bg)',
                    display: 'grid',
                    gap: '0.3rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '0.9rem' }}>{alergeno.tipo_alergeno}</strong>
                      <Badge
                        variant={isCritical ? 'warning' : 'info'}
                        label={alergeno.gravedad}
                      />
                    </div>
                    {isActive && alergeno.activo === 1 && alergeno.id_alergeno && (
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '0.25rem 0.5rem', fontSize: '0.76rem' }}
                          onClick={() => {
                            setShowAllergenForm(true);
                            setEditingAllergen(alergeno);
                          }}
                        >
                          Editar pauta
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger"
                          style={{ padding: '0.25rem 0.5rem', fontSize: '0.76rem' }}
                          onClick={() => handleDeactivateAllergen(alergeno.id_alergeno!)}
                        >
                          Archivar
                        </button>
                      </div>
                    )}
                  </div>
                  <p style={{ fontSize: '0.84rem' }}>Pauta: {alergeno.pauta_medica}</p>
                  {alergeno.medicacion_urgencia && (
                    <p style={{ fontSize: '0.82rem', color: 'var(--danger)', fontWeight: 600 }}>
                      Medicación urgencia: {alergeno.medicacion_urgencia}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {(showAllergenForm || editingAllergen) && menor.id_menor && (
        <AlergenosSelector
          key={editingAllergen?.id_alergeno ?? `new-allergy-${menor.id_menor}`}
          idMenor={menor.id_menor}
          initialData={editingAllergen}
          onSaved={() => {
            setShowAllergenForm(false);
            setEditingAllergen(null);
            onRefresh();
          }}
          onCancel={() => {
            setShowAllergenForm(false);
            setEditingAllergen(null);
          }}
        />
      )}

      {actionError && (
        <p className="field-error" role="alert">
          {actionError}
        </p>
      )}

      {isActive && menor.id_menor && (
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', borderTop: '1px solid var(--border)', paddingTop: '0.65rem' }}>
          <button type="button" className="btn btn-secondary" onClick={() => onEditMenor(menor)}>
            Editar menor
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => onDeactivateMenor(menor.id_menor!)}
          >
            Dar de baja menor
          </button>
        </div>
      )}
    </article>
  );
}
