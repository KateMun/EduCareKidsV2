'use client';

import { useMemo, useState, type FormEvent } from 'react';
import {
  ETAPAS_EDUCATIVAS_CATALOGO,
  type EtapaEducativa,
  type Materia,
} from '@/core/domain/entities/Materia';
import { Badge } from '@/components/ui/Badge';

interface MateriasFilterTabsProps {
  materias: Materia[];
  selectedServiceName: string | null;
  selectedServiceAllowsSubjects: boolean;
  onRefresh: () => void;
}

type CycleTab = 'TODAS' | 'INFANTIL' | 'PRIMARIA' | 'ESO';

const TAB_LABELS: Record<CycleTab, string> = {
  TODAS: 'Todas las etapas',
  INFANTIL: 'Infantil',
  PRIMARIA: 'Primaria',
  ESO: 'ESO',
};

export function MateriasFilterTabs({
  materias,
  selectedServiceName,
  selectedServiceAllowsSubjects,
  onRefresh,
}: MateriasFilterTabsProps) {
  const [activeTab, setActiveTab] = useState<CycleTab>('TODAS');
  const [query, setQuery] = useState('');
  const [detailMateria, setDetailMateria] = useState<Materia | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [codigoMateria, setCodigoMateria] = useState('');
  const [nombreMateria, setNombreMateria] = useState('');
  const [etapaEducativa, setEtapaEducativa] = useState<EtapaEducativa>('PRIMARIA');
  const [descripcion, setDescripcion] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return materias.filter((mat) => {
      if (activeTab !== 'TODAS' && mat.etapa_educativa !== activeTab) {
        return false;
      }
      if (!term) {
        return true;
      }
      return (
        mat.nombre_materia.toLowerCase().includes(term) ||
        mat.codigo_materia.toLowerCase().includes(term) ||
        (mat.descripcion ?? '').toLowerCase().includes(term)
      );
    });
  }, [materias, activeTab, query]);

  const handleCreateMateria = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const res = await fetch('/api/materias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          codigo_materia: codigoMateria.trim(),
          nombre_materia: nombreMateria.trim(),
          etapa_educativa: etapaEducativa,
          descripcion: descripcion.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFormError(json.error || 'No se pudo registrar la asignatura');
        return;
      }
      setCodigoMateria('');
      setNombreMateria('');
      setDescripcion('');
      setShowCreateForm(false);
      onRefresh();
    } catch {
      setFormError('Error de conexión con /api/materias');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card" style={{ display: 'grid', gap: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h2 style={{ fontSize: '1.15rem' }}>Asignaturas y Refuerzo Escolar por Ciclo (CRUD 06)</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
            Filtra por etapa educativa y consulta los objetivos curriculares de cada materia.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setShowCreateForm((prev) => !prev)}
        >
          {showCreateForm ? 'Cerrar alta' : '+ Nueva asignatura'}
        </button>
      </div>

      {selectedServiceName && !selectedServiceAllowsSubjects && (
        <div
          role="status"
          style={{
            padding: '0.7rem 0.9rem',
            borderRadius: '8px',
            border: '1px solid var(--danger)',
            background: '#fef2f2',
            fontSize: '0.86rem',
          }}
        >
          <strong>Aviso de compatibilidad 3FN:</strong> La modalidad asistencial{' '}
          <strong>{selectedServiceName}</strong> no requiere ni admite asociar asignaturas
          escolares; elige Clase Presencial, Clase Online o Tutoría Asíncrona para refuerzo
          pedagógico.
        </div>
      )}

      {showCreateForm && (
        <form
          onSubmit={handleCreateMateria}
          style={{
            padding: '0.9rem',
            borderRadius: '10px',
            border: '1px solid var(--border)',
            background: 'var(--bg)',
            display: 'grid',
            gap: '0.75rem',
          }}
        >
          <div className="form-grid">
            <label className="field-label">
              Código único
              <input
                className="field-input"
                required
                value={codigoMateria}
                onChange={(e) => setCodigoMateria(e.target.value)}
                placeholder="Ej. PRI_CIENCIAS"
              />
            </label>
            <label className="field-label">
              Nombre de la asignatura
              <input
                className="field-input"
                required
                value={nombreMateria}
                onChange={(e) => setNombreMateria(e.target.value)}
                placeholder="Ej. Ciencias Naturales"
              />
            </label>
            <label className="field-label">
              Etapa escolar
              <select
                className="field-input"
                value={etapaEducativa}
                onChange={(e) => setEtapaEducativa(e.target.value as EtapaEducativa)}
              >
                {ETAPAS_EDUCATIVAS_CATALOGO.map((etapa) => (
                  <option key={etapa} value={etapa}>
                    {etapa}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="field-label">
            Objetivos pedagógicos y temario
            <textarea
              className="field-input"
              rows={2}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Competencias, contenidos clave y metodología de refuerzo..."
            />
          </label>
          {formError && (
            <p className="field-error" role="alert">
              {formError}
            </p>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar asignatura'}
            </button>
          </div>
        </form>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div role="tablist" aria-label="Filtrar asignaturas por ciclo escolar" style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          {(['TODAS', 'INFANTIL', 'PRIMARIA', 'ESO'] as CycleTab[]).map((tab) => (
            <button
              key={tab}
              role="tab"
              aria-selected={activeTab === tab}
              type="button"
              className={activeTab === tab ? 'btn btn-primary' : 'btn btn-secondary'}
              onClick={() => setActiveTab(tab)}
            >
              {TAB_LABELS[tab]}
            </button>
          ))}
        </div>

        <input
          aria-label="Buscar asignatura por nombre o temario"
          className="field-input"
          style={{ maxWidth: '250px' }}
          placeholder="Buscar materia..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <p style={{ fontSize: '0.9rem', color: 'var(--muted)' }}>
          No hay asignaturas activas para el ciclo o criterio seleccionado.
        </p>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: '0.75rem',
          }}
        >
          {filtered.map((mat) => (
            <article
              key={mat.id_materia ?? mat.codigo_materia}
              style={{
                border: '1px solid var(--border)',
                borderRadius: '10px',
                padding: '0.85rem',
                background: 'var(--bg)',
                display: 'grid',
                gap: '0.45rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                <Badge variant="info" label={mat.etapa_educativa} />
                <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{mat.codigo_materia}</span>
              </div>
              <h3 style={{ fontSize: '0.98rem' }}>{mat.nombre_materia}</h3>
              {mat.descripcion && (
                <p style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{mat.descripcion}</p>
              )}
              <button
                type="button"
                className="btn btn-secondary"
                style={{ justifySelf: 'start', padding: '0.3rem 0.6rem', fontSize: '0.78rem' }}
                onClick={() => setDetailMateria(mat)}
              >
                Ver objetivos pedagógicos
              </button>
            </article>
          ))}
        </div>
      )}

      {detailMateria && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Objetivos pedagógicos de ${detailMateria.nombre_materia}`}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            background: 'rgba(15, 23, 42, 0.45)',
            display: 'grid',
            placeItems: 'center',
            padding: '1rem',
          }}
        >
          <div className="card" style={{ maxWidth: '480px', width: '100%', display: 'grid', gap: '0.85rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontSize: '1.1rem' }}>{detailMateria.nombre_materia}</h3>
              <Badge variant="info" label={detailMateria.etapa_educativa} />
            </div>
            <p style={{ fontSize: '0.88rem', color: 'var(--text)' }}>
              {detailMateria.descripcion ||
                'Refuerzo personalizado adaptado al ritmo madurativo y calendario académico del alumno.'}
            </p>
            <p style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
              <strong>Modalidades compatibles:</strong> Clase Particular Presencial (22 €/h), Clase
              Particular Online (18 €/h) y Tutoría Asíncrona (15 €/h). No aplicable a Niñera a
              Domicilio (atención asistencial).
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setDetailMateria(null)}
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
