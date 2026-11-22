'use client';

import { useState, type FormEvent } from 'react';
import {
  ALERGENOS_CATALOGO_COMUN,
  GRAVEDAD_ALERGENO_VALUES,
  type AlergenoMenor,
  type GravedadAlergeno,
} from '@/core/domain/entities/Alergeno';

interface AlergenosSelectorProps {
  idMenor: number;
  initialData?: AlergenoMenor | null;
  onSaved: () => void;
  onCancel: () => void;
}

export function AlergenosSelector({
  idMenor,
  initialData,
  onSaved,
  onCancel,
}: AlergenosSelectorProps) {
  const isEditing = Boolean(initialData?.id_alergeno);

  const [tipoAlergeno, setTipoAlergeno] = useState(initialData?.tipo_alergeno ?? '');
  const [gravedad, setGravedad] = useState<GravedadAlergeno>(initialData?.gravedad ?? 'LEVE');
  const [pautaMedica, setPautaMedica] = useState(initialData?.pauta_medica ?? '');
  const [medicacionUrgencia, setMedicacionUrgencia] = useState(
    initialData?.medicacion_urgencia ?? ''
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const url = isEditing ? `/api/alergenos/${initialData?.id_alergeno}` : '/api/alergenos';
      const method = isEditing ? 'PUT' : 'POST';

      const payload = {
        ...(isEditing ? {} : { id_menor: idMenor }),
        tipo_alergeno: tipoAlergeno.trim(),
        gravedad,
        pauta_medica: pautaMedica.trim(),
        medicacion_urgencia: medicacionUrgencia.trim() || null,
      };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMessage(json.error || 'No se pudo guardar el registro clínico');
        return;
      }

      onSaved();
    } catch {
      setErrorMessage('Error de conexión al guardar el alérgeno');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        display: 'grid',
        gap: '0.75rem',
        padding: '0.9rem',
        background: 'var(--bg)',
        border: '1px solid var(--border)',
        borderRadius: '10px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <strong style={{ fontSize: '0.92rem' }}>
          {isEditing ? `Editar alérgeno: ${initialData?.tipo_alergeno}` : 'Añadir alergia o pauta médica'}
        </strong>
        {gravedad === 'ANAFILACTICA' && (
          <span style={{ fontSize: '0.75rem', color: 'var(--danger)', fontWeight: 700 }}>
            Protocolo crítico: medicación de urgencia obligatoria
          </span>
        )}
      </div>

      {!isEditing && (
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          {ALERGENOS_CATALOGO_COMUN.map((item) => {
            const active = tipoAlergeno.toLowerCase() === item.toLowerCase();
            return (
              <button
                key={item}
                type="button"
                className={active ? 'btn btn-primary' : 'btn btn-secondary'}
                style={{ padding: '0.28rem 0.55rem', fontSize: '0.76rem' }}
                onClick={() => setTipoAlergeno(item)}
              >
                {item}
              </button>
            );
          })}
        </div>
      )}

      <div className="form-grid">
        <label className="field-label">
          Tipo de alérgeno / intolerancia
          <input
            className="field-input"
            required
            value={tipoAlergeno}
            onChange={(e) => setTipoAlergeno(e.target.value)}
            placeholder="Ej. Frutos secos, APLV, Gluten..."
          />
        </label>

        <label className="field-label">
          Gravedad clínica
          <select
            className="field-input"
            value={gravedad}
            onChange={(e) => setGravedad(e.target.value as GravedadAlergeno)}
          >
            {GRAVEDAD_ALERGENO_VALUES.map((val) => (
              <option key={val} value={val}>
                {val}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="field-label">
        Pauta médica y protocolo de actuación
        <textarea
          className="field-input"
          rows={2}
          required
          value={pautaMedica}
          onChange={(e) => setPautaMedica(e.target.value)}
          placeholder="Describe la pauta preventiva y de actuación para la educadora..."
        />
      </label>

      <label className="field-label">
        Medicación de urgencia {gravedad === 'ANAFILACTICA' ? '(obligatoria)' : '(opcional)'}
        <input
          className="field-input"
          required={gravedad === 'ANAFILACTICA'}
          value={medicacionUrgencia}
          onChange={(e) => setMedicacionUrgencia(e.target.value)}
          placeholder="Ej. Autoinyector adrenalina 0.15mg, antihistamínico..."
        />
      </label>

      {errorMessage && (
        <p className="field-error" role="alert">
          {errorMessage}
        </p>
      )}

      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Guardando...' : isEditing ? 'Actualizar pauta' : 'Guardar alérgeno'}
        </button>
      </div>
    </form>
  );
}
