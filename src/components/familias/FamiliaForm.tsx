'use client';

import { useState } from 'react';
import type { CreateFamiliaDTO, Familia } from '@/core/domain/entities/Familia';
import { Badge } from '@/components/ui/Badge';

interface FamiliaFormProps {
  initialData?: Familia | null;
  radioMaxKm?: number;
  onSuccess: () => void;
  onCancel?: () => void;
}

type FormErrors = Partial<Record<keyof CreateFamiliaDTO, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DNI_NIE_RE = /^([0-9]{8}|[XYZ][0-9]{7})[A-HJ-NP-TV-Z]$/i;
const PHONE_RE = /^[+]?[0-9\s-]{9,15}$/;
const CP_RE = /^[0-9]{5}$/;

function validateField(name: keyof CreateFamiliaDTO, value: string | number): string {
  const str = String(value).trim();
  if (name === 'nombre_titular' && str.length === 0) return 'Nombre obligatorio';
  if (name === 'apellidos_titular' && str.length === 0) return 'Apellidos obligatorios';
  if (name === 'dni_nie' && !DNI_NIE_RE.test(str)) return 'DNI/NIE inválido (ej. 12345678Z)';
  if (name === 'email' && !EMAIL_RE.test(str)) return 'Email inválido';
  if (name === 'telefono' && !PHONE_RE.test(str)) return 'Teléfono inválido (9-15 dígitos)';
  if (name === 'direccion_postal' && str.length === 0) return 'Dirección obligatoria';
  if (name === 'codigo_postal' && !CP_RE.test(str)) return 'Código postal de 5 dígitos';
  if (name === 'distancia_sede_km') {
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) return 'La distancia debe ser >= 0 km';
  }
  return '';
}

export function FamiliaForm({
  initialData = null,
  radioMaxKm = 25,
  onSuccess,
  onCancel,
}: FamiliaFormProps) {
  const isEditing = Boolean(initialData?.id_familia);

  const [form, setForm] = useState<CreateFamiliaDTO>({
    nombre_titular: initialData?.nombre_titular ?? '',
    apellidos_titular: initialData?.apellidos_titular ?? '',
    dni_nie: initialData?.dni_nie ?? '',
    email: initialData?.email ?? '',
    telefono: initialData?.telefono ?? '',
    direccion_postal: initialData?.direccion_postal ?? '',
    codigo_postal: initialData?.codigo_postal ?? '',
    ciudad: initialData?.ciudad ?? 'Valencia',
    distancia_sede_km: initialData?.distancia_sede_km ?? 0,
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field: keyof CreateFamiliaDTO, rawValue: string) => {
    const nextValue = field === 'distancia_sede_km' ? Number(rawValue) : rawValue;
    setForm((prev) => ({ ...prev, [field]: nextValue }));
    const err = validateField(field, nextValue);
    setErrors((prev) => ({ ...prev, [field]: err || undefined }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setServerError(null);

    const nextErrors: FormErrors = {};
    (Object.keys(form) as Array<keyof CreateFamiliaDTO>).forEach((key) => {
      const msg = validateField(key, form[key] ?? '');
      if (msg) nextErrors[key] = msg;
    });

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const url = isEditing ? `/api/familias/${initialData!.id_familia}` : '/api/familias';
      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setServerError(json.error || 'No se pudo guardar la ficha familiar');
        return;
      }

      onSuccess();
    } catch {
      setServerError('Error de conexión al guardar la ficha familiar');
    } finally {
      setSubmitting(false);
    }
  };

  const aptoPresencial = Number(form.distancia_sede_km) <= radioMaxKm;

  return (
    <form onSubmit={handleSubmit} className="card" style={{ display: 'grid', gap: '1rem' }} noValidate>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <h2 style={{ fontSize: '1.15rem' }}>
          {isEditing ? `Editar Familia #${initialData?.id_familia}` : 'Nueva Ficha Familiar (CRUD 01)'}
        </h2>
        <Badge
          variant={aptoPresencial ? 'success' : 'warning'}
          label={
            aptoPresencial
              ? `Apto Presencial (<=${radioMaxKm} km)`
              : `Solo Online/Asíncrono (>${radioMaxKm} km)`
          }
        />
      </div>

      {serverError && (
        <div role="alert" style={{ color: 'var(--danger)', background: '#fef2f2', padding: '0.65rem', borderRadius: '8px', fontSize: '0.875rem' }}>
          {serverError}
        </div>
      )}

      <div className="form-grid">
        <label className="field-label">
          Nombre del titular
          <input
            className="field-input"
            value={form.nombre_titular}
            onChange={(e) => handleChange('nombre_titular', e.target.value)}
            required
          />
          {errors.nombre_titular && <span className="field-error">{errors.nombre_titular}</span>}
        </label>

        <label className="field-label">
          Apellidos
          <input
            className="field-input"
            value={form.apellidos_titular}
            onChange={(e) => handleChange('apellidos_titular', e.target.value)}
            required
          />
          {errors.apellidos_titular && <span className="field-error">{errors.apellidos_titular}</span>}
        </label>

        <label className="field-label">
          DNI / NIE
          <input
            className="field-input"
            placeholder="12345678Z"
            value={form.dni_nie}
            onChange={(e) => handleChange('dni_nie', e.target.value)}
            required
          />
          {errors.dni_nie && <span className="field-error">{errors.dni_nie}</span>}
        </label>

        <label className="field-label">
          Email
          <input
            type="email"
            className="field-input"
            value={form.email}
            onChange={(e) => handleChange('email', e.target.value)}
            required
          />
          {errors.email && <span className="field-error">{errors.email}</span>}
        </label>

        <label className="field-label">
          Teléfono
          <input
            className="field-input"
            value={form.telefono}
            onChange={(e) => handleChange('telefono', e.target.value)}
            required
          />
          {errors.telefono && <span className="field-error">{errors.telefono}</span>}
        </label>

        <label className="field-label">
          Dirección postal
          <input
            className="field-input"
            value={form.direccion_postal}
            onChange={(e) => handleChange('direccion_postal', e.target.value)}
            required
          />
          {errors.direccion_postal && <span className="field-error">{errors.direccion_postal}</span>}
        </label>

        <label className="field-label">
          Código postal
          <input
            className="field-input"
            value={form.codigo_postal}
            onChange={(e) => handleChange('codigo_postal', e.target.value)}
            required
          />
          {errors.codigo_postal && <span className="field-error">{errors.codigo_postal}</span>}
        </label>

        <label className="field-label">
          Ciudad
          <input
            className="field-input"
            value={form.ciudad ?? ''}
            onChange={(e) => handleChange('ciudad', e.target.value)}
          />
        </label>

        <label className="field-label">
          Distancia a sede (km)
          <input
            type="number"
            min="0"
            step="0.1"
            className="field-input"
            value={form.distancia_sede_km}
            onChange={(e) => handleChange('distancia_sede_km', e.target.value)}
            required
          />
          {errors.distancia_sede_km && <span className="field-error">{errors.distancia_sede_km}</span>}
        </label>
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Registrar familia'}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
