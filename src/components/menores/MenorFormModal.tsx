'use client';

import { useMemo, useState, type FormEvent } from 'react';
import type { Familia } from '@/core/domain/entities/Familia';
import type { MenorConEdad } from '@/core/domain/entities/Menor';
import { calculateChildAge } from '@/core/services/ageCalculator';
import { Badge } from '@/components/ui/Badge';

interface MenorFormModalProps {
  isOpen: boolean;
  familias: Familia[];
  defaultFamiliaId?: number;
  initialData?: MenorConEdad | null;
  onSaved: () => void;
  onClose: () => void;
}

export function MenorFormModal({
  isOpen,
  familias,
  defaultFamiliaId,
  initialData,
  onSaved,
  onClose,
}: MenorFormModalProps) {
  const isEditing = Boolean(initialData?.id_menor);

  const [idFamilia, setIdFamilia] = useState<string>(
    String(initialData?.id_familia ?? defaultFamiliaId ?? familias[0]?.id_familia ?? '')
  );
  const [nombre, setNombre] = useState(initialData?.nombre ?? '');
  const [apellidos, setApellidos] = useState(initialData?.apellidos ?? '');
  const [fechaNacimiento, setFechaNacimiento] = useState(initialData?.fecha_nacimiento ?? '');
  const [observaciones, setObservaciones] = useState(initialData?.observaciones ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const edadPreview = useMemo(() => {
    if (!fechaNacimiento || !/^\d{4}-\d{2}-\d{2}$/.test(fechaNacimiento)) {
      return null;
    }
    try {
      return calculateChildAge(fechaNacimiento);
    } catch {
      return null;
    }
  }, [fechaNacimiento]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const url = isEditing ? `/api/menores/${initialData?.id_menor}` : '/api/menores';
      const method = isEditing ? 'PUT' : 'POST';

      const payload = {
        id_familia: Number(idFamilia),
        nombre: nombre.trim(),
        apellidos: apellidos.trim(),
        fecha_nacimiento: fechaNacimiento.trim(),
        observaciones: observaciones.trim() || null,
      };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMessage(json.error || 'No se pudo guardar la ficha del menor');
        return;
      }

      onSaved();
      onClose();
    } catch {
      setErrorMessage('Error de conexión al guardar la ficha del menor');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Editar ficha del menor' : 'Registrar nuevo menor'}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(15, 23, 42, 0.45)',
        display: 'grid',
        placeItems: 'center',
        padding: '1rem',
        overflowY: 'auto',
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="card"
        style={{ width: '100%', maxWidth: '580px', display: 'grid', gap: '1rem' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
          <h2 style={{ fontSize: '1.15rem' }}>
            {isEditing ? 'Editar ficha de menor' : 'Alta de menor (CRUD 02)'}
          </h2>
          {edadPreview && (
            <Badge
              variant={edadPreview.recargoPorcentaje > 0 ? 'warning' : 'success'}
              label={`${edadPreview.etiquetaEdad} · +${edadPreview.recargoPorcentaje}%`}
            />
          )}
        </div>

        <div className="form-grid">
          <label className="field-label" style={{ gridColumn: '1 / -1' }}>
            Familia titular vinculada (FK)
            <select
              className="field-input"
              required
              value={idFamilia}
              onChange={(e) => setIdFamilia(e.target.value)}
            >
              <option value="">Selecciona una familia titular...</option>
              {familias.map((fam) => (
                <option key={fam.id_familia} value={fam.id_familia}>
                  {fam.apellidos_titular}, {fam.nombre_titular} ({fam.dni_nie})
                </option>
              ))}
            </select>
          </label>

          <label className="field-label">
            Nombre del menor
            <input
              className="field-input"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Mateo"
            />
          </label>

          <label className="field-label">
            Apellidos del menor
            <input
              className="field-input"
              required
              value={apellidos}
              onChange={(e) => setApellidos(e.target.value)}
              placeholder="Ej. Gómez Serrano"
            />
          </label>

          <label className="field-label">
            Fecha de nacimiento
            <input
              type="date"
              className="field-input"
              required
              value={fechaNacimiento}
              onChange={(e) => setFechaNacimiento(e.target.value)}
            />
          </label>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              fontSize: '0.82rem',
              color: 'var(--muted)',
              padding: '0.4rem 0.65rem',
              border: '1px dashed var(--border)',
              borderRadius: '8px',
            }}
          >
            {edadPreview ? (
              <>
                <strong>Franja: {edadPreview.franja}</strong>
                <span>
                  Edad exacta: {edadPreview.etiquetaEdad} (recargo +{edadPreview.recargoPorcentaje}%)
                </span>
              </>
            ) : (
              <span>Introduce fecha YYYY-MM-DD para previsualizar franja etaria dinámica</span>
            )}
          </div>
        </div>

        <label className="field-label">
          Observaciones pedagógicas y rutinas
          <textarea
            className="field-input"
            rows={2}
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            placeholder="Rutinas de sueño, alimentación o preferencias..."
          />
        </label>

        {errorMessage && (
          <p className="field-error" role="alert">
            {errorMessage}
          </p>
        )}

        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Registrar menor'}
          </button>
        </div>
      </form>
    </div>
  );
}
