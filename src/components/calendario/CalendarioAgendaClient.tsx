'use client';

import { useCallback, useMemo, useState, type FormEvent } from 'react';
import type { Cita } from '@/core/domain/entities/Cita';
import type { Familia } from '@/core/domain/entities/Familia';
import type { FranjaHoraria } from '@/core/domain/entities/FranjaHoraria';
import type { Materia } from '@/core/domain/entities/Materia';
import type { Menor } from '@/core/domain/entities/Menor';
import type { Servicio } from '@/core/domain/entities/Servicio';
import { computeDynamicHourlyRate } from '@/core/services/PricingEngine';
import { calculateChildAge } from '@/core/services/ageCalculator';
import type { VirtualMeetingProvider } from '@/core/services/VirtualMeetingLinkService';
import { Badge } from '@/components/ui/Badge';
import {
  InteractiveCalendarGrid,
  type BloqueoVialSlot,
} from './InteractiveCalendarGrid';

interface CalendarioAgendaClientProps {
  initialFechaAnchor: string;
  initialCitas: Cita[];
  initialFranjas: FranjaHoraria[];
  initialBloqueos: BloqueoVialSlot[];
  familias: Familia[];
  menores: Menor[];
  servicios: Servicio[];
  materias: Materia[];
}

const PEDAGOGICAL_CODES = new Set([
  'SRV_CLASE_PRES',
  'SRV_CLASE_ONLINE',
  'SRV_TUTORIA_ASINC',
]);

export function CalendarioAgendaClient({
  initialFechaAnchor,
  initialCitas,
  initialFranjas,
  initialBloqueos,
  familias,
  menores,
  servicios,
  materias,
}: CalendarioAgendaClientProps) {
  const [viewMode, setViewMode] = useState<'semana' | 'mes'>('semana');
  const [anchorDate, setAnchorDate] = useState(initialFechaAnchor);
  const [citas, setCitas] = useState<Cita[]>(initialCitas);
  const [franjas, setFranjas] = useState<FranjaHoraria[]>(initialFranjas);
  const [bloqueos, setBloqueos] = useState<BloqueoVialSlot[]>(initialBloqueos);
  const [error, setError] = useState<string | null>(null);

  // Estado del modal de reserva
  const [bookingSlot, setBookingSlot] = useState<{
    fecha_cita: string;
    hora_inicio: string;
    hora_fin: string;
  } | null>(null);
  const [idFamilia, setIdFamilia] = useState<string>(String(familias[0]?.id_familia ?? ''));
  const [idMenor, setIdMenor] = useState<string>('');
  const [idServicio, setIdServicio] = useState<string>(String(servicios[0]?.id_servicio ?? ''));
  const [idMateria, setIdMateria] = useState<string>('');
  const [proveedorVirtual, setProveedorVirtual] = useState<VirtualMeetingProvider>('MEET');
  const [observaciones, setObservaciones] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const menoresDeFamilia = useMemo(() => {
    const famNum = Number(idFamilia);
    return menores.filter((m) => m.id_familia === famNum && m.activo === 1);
  }, [menores, idFamilia]);

  const effectiveMenorId = useMemo(() => {
    if (menoresDeFamilia.some((m) => String(m.id_menor) === idMenor)) {
      return idMenor;
    }
    return String(menoresDeFamilia[0]?.id_menor ?? '');
  }, [menoresDeFamilia, idMenor]);

  const selectedServicio = useMemo(
    () => servicios.find((s) => String(s.id_servicio) === idServicio) ?? null,
    [servicios, idServicio]
  );

  const selectedMenor = useMemo(
    () => menoresDeFamilia.find((m) => String(m.id_menor) === effectiveMenorId) ?? null,
    [menoresDeFamilia, effectiveMenorId]
  );

  const serviceAllowsSubjects = selectedServicio
    ? PEDAGOGICAL_CODES.has(selectedServicio.codigo_servicio)
    : false;
  const isOnlineService = selectedServicio?.codigo_servicio === 'SRV_CLASE_ONLINE';

  const estimatedBreakdown = useMemo(() => {
    if (!selectedServicio || !selectedMenor || !bookingSlot) {
      return null;
    }
    try {
      const edad = calculateChildAge(selectedMenor.fecha_nacimiento);
      const [h1, m1] = bookingSlot.hora_inicio.split(':').map(Number);
      const [h2, m2] = bookingSlot.hora_fin.split(':').map(Number);
      const hours = Math.max(0.5, (h2 * 60 + m2 - (h1 * 60 + m1)) / 60);
      return {
        edad,
        ...computeDynamicHourlyRate(
          selectedServicio.precio_base_hora,
          edad.recargoPorcentaje,
          hours
        ),
      };
    } catch {
      return null;
    }
  }, [selectedServicio, selectedMenor, bookingSlot]);

  const reloadAgenda = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch('/api/citas');
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'No se pudo actualizar la agenda');
        return;
      }
      setCitas(json.data);
      if (json.franjas) setFranjas(json.franjas);
      if (json.bloqueos) setBloqueos(json.bloqueos);
    } catch {
      setError('Error de conexión con /api/citas');
    }
  }, []);

  const handleConfirmBooking = async (e: FormEvent) => {
    e.preventDefault();
    if (!bookingSlot) return;
    setSubmitting(true);
    setBookingError(null);

    try {
      const res = await fetch('/api/citas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_familia: Number(idFamilia),
          id_menor: Number(effectiveMenorId),
          id_servicio: Number(idServicio),
          id_materia: serviceAllowsSubjects && idMateria ? Number(idMateria) : null,
          fecha_cita: bookingSlot.fecha_cita,
          hora_inicio: bookingSlot.hora_inicio,
          hora_fin: bookingSlot.hora_fin,
          proveedor_virtual: isOnlineService ? proveedorVirtual : undefined,
          observaciones: observaciones.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setBookingError(json.error || 'No se pudo completar la reserva');
        return;
      }

      setBookingSlot(null);
      setObservaciones('');
      await reloadAgenda();
    } catch {
      setBookingError('Error de conexión al confirmar la reserva');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelCita = async (idCita: number) => {
    setError(null);
    try {
      const res = await fetch(`/api/citas/${idCita}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'No se pudo cancelar la cita');
        return;
      }
      await reloadAgenda();
    } catch {
      setError('Error de red al cancelar la cita');
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div
        className="card"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={viewMode === 'semana' ? 'btn btn-primary' : 'btn btn-secondary'}
            onClick={() => setViewMode('semana')}
          >
            Vista Semanal
          </button>
          <button
            type="button"
            className={viewMode === 'mes' ? 'btn btn-primary' : 'btn btn-secondary'}
            onClick={() => setViewMode('mes')}
          >
            Vista Mensual
          </button>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.86rem' }}>
            Semana / mes base:
            <input
              type="date"
              className="field-input"
              style={{ width: 'auto' }}
              value={anchorDate}
              onChange={(e) => setAnchorDate(e.target.value)}
            />
          </label>
        </div>

        <Badge label={`${citas.length} reserva(s) activa(s)`} />
      </div>

      {error && (
        <div className="card" role="alert" style={{ borderColor: 'var(--danger)' }}>
          <p className="field-error">{error}</p>
        </div>
      )}

      <InteractiveCalendarGrid
        viewMode={viewMode}
        anchorDate={anchorDate}
        citas={citas}
        franjas={franjas}
        bloqueos={bloqueos}
        onSelectFreeSlot={(fecha_cita, hora_inicio, hora_fin) => {
          setBookingError(null);
          setBookingSlot({ fecha_cita, hora_inicio, hora_fin });
        }}
        onFocusWeekFromMonth={(fechaIso) => {
          setAnchorDate(fechaIso);
          setViewMode('semana');
        }}
      />

      <section className="card" style={{ display: 'grid', gap: '0.85rem' }}>
        <h2 style={{ fontSize: '1.12rem' }}>Reservas Confirmadas en Agenda (CRUD 07)</h2>
        {citas.length === 0 ? (
          <p style={{ fontSize: '0.9rem', color: 'var(--muted)' }}>
            No hay citas activas registradas. Haz clic en cualquier casillero verde del calendario
            para crear una reserva.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: '0.65rem' }}>
            {citas.map((cita) => {
              const fam = familias.find((f) => f.id_familia === cita.id_familia);
              const menor = menores.find((m) => m.id_menor === cita.id_menor);
              const srv = servicios.find((s) => s.id_servicio === cita.id_servicio);

              return (
                <article
                  key={cita.id_cita}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: '10px',
                    padding: '0.85rem',
                    background: 'var(--bg)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                  }}
                >
                  <div style={{ display: 'grid', gap: '0.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                      <strong>
                        {cita.fecha_cita} · {cita.hora_inicio}–{cita.hora_fin}
                      </strong>
                      <Badge variant="info" label={cita.estado_cita} />
                      <Badge variant="success" label={`${cita.precio_calculado.toFixed(2)} €`} />
                    </div>
                    <p style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                      {srv?.nombre_servicio ?? `Servicio #${cita.id_servicio}`} · Menor:{' '}
                      {menor ? `${menor.nombre} ${menor.apellidos}` : `#${cita.id_menor}`} ·
                      Familia:{' '}
                      {fam ? `${fam.apellidos_titular}, ${fam.nombre_titular}` : `#${cita.id_familia}`}
                    </p>
                    {cita.enlace_reunion && (
                      <p style={{ fontSize: '0.82rem' }}>
                        Sala virtual:{' '}
                        <a
                          href={cita.enlace_reunion}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: 'var(--accent)', fontWeight: 600 }}
                        >
                          {cita.enlace_reunion}
                        </a>
                      </p>
                    )}
                  </div>

                  {cita.id_cita && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => handleCancelCita(cita.id_cita!)}
                    >
                      Cancelar y liberar turno
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {bookingSlot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar reserva de cita"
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
            onSubmit={handleConfirmBooking}
            className="card"
            style={{ width: '100%', maxWidth: '580px', display: 'grid', gap: '0.95rem' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1.15rem' }}>Confirmar Reserva de Cita</h2>
              <Badge
                variant="info"
                label={`${bookingSlot.fecha_cita} · ${bookingSlot.hora_inicio}–${bookingSlot.hora_fin}`}
              />
            </div>

            {familias.length === 0 || menores.length === 0 ? (
              <p className="field-error">
                Debes tener al menos una familia activa y un menor registrado antes de confirmar una
                cita.
              </p>
            ) : (
              <>
                <div className="form-grid">
                  <label className="field-label">
                    Familia titular
                    <select
                      className="field-input"
                      required
                      value={idFamilia}
                      onChange={(e) => setIdFamilia(e.target.value)}
                    >
                      {familias.map((f) => (
                        <option key={f.id_familia} value={f.id_familia}>
                          {f.apellidos_titular}, {f.nombre_titular}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="field-label">
                    Menor
                    <select
                      className="field-input"
                      required
                      value={effectiveMenorId}
                      onChange={(e) => setIdMenor(e.target.value)}
                    >
                      {menoresDeFamilia.length === 0 ? (
                        <option value="">Sin menores activos en esta familia</option>
                      ) : (
                        menoresDeFamilia.map((m) => (
                          <option key={m.id_menor} value={m.id_menor}>
                            {m.nombre} {m.apellidos}
                          </option>
                        ))
                      )}
                    </select>
                  </label>

                  <label className="field-label">
                    Modalidad de servicio
                    <select
                      className="field-input"
                      required
                      value={idServicio}
                      onChange={(e) => setIdServicio(e.target.value)}
                    >
                      {servicios.map((s) => (
                        <option key={s.id_servicio} value={s.id_servicio}>
                          {s.nombre_servicio} ({s.precio_base_hora.toFixed(2)} €/h)
                        </option>
                      ))}
                    </select>
                  </label>

                  {serviceAllowsSubjects && (
                    <label className="field-label">
                      Materia de apoyo (opcional)
                      <select
                        className="field-input"
                        value={idMateria}
                        onChange={(e) => setIdMateria(e.target.value)}
                      >
                        <option value="">Sin materia específica</option>
                        {materias.map((mat) => (
                          <option key={mat.id_materia} value={mat.id_materia}>
                            [{mat.etapa_educativa}] {mat.nombre_materia}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {isOnlineService && (
                    <label className="field-label">
                      Sala virtual automática
                      <select
                        className="field-input"
                        value={proveedorVirtual}
                        onChange={(e) =>
                          setProveedorVirtual(e.target.value === 'ZOOM' ? 'ZOOM' : 'MEET')
                        }
                      >
                        <option value="MEET">Google Meet (enlace HTTPS automático)</option>
                        <option value="ZOOM">Zoom (sala privada automática)</option>
                      </select>
                    </label>
                  )}
                </div>

                {estimatedBreakdown && (
                  <div
                    style={{
                      padding: '0.75rem',
                      borderRadius: '8px',
                      background: 'var(--bg)',
                      border: '1px solid var(--border)',
                      fontSize: '0.86rem',
                    }}
                  >
                    <strong>Tarifa estimada:</strong>{' '}
                    {estimatedBreakdown.precioFinalHora.toFixed(2)} €/h ({estimatedBreakdown.edad.etiquetaEdad}, recargo +{estimatedBreakdown.porcentajeRecargo}%) · Total{' '}
                    <strong>{estimatedBreakdown.importeTotal.toFixed(2)} €</strong>
                  </div>
                )}

                <label className="field-label">
                  Observaciones de la reserva
                  <textarea
                    className="field-input"
                    rows={2}
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    placeholder="Notas de acceso o preparación..."
                  />
                </label>
              </>
            )}

            {bookingError && (
              <p className="field-error" role="alert">
                {bookingError}
              </p>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setBookingSlot(null)}
              >
                Cerrar
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || !effectiveMenorId || !idServicio}
              >
                {submitting ? 'Reservando...' : 'Confirmar reserva'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
