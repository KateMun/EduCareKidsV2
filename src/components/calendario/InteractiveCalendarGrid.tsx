'use client';

import { useMemo } from 'react';
import type { Cita } from '@/core/domain/entities/Cita';
import type { FranjaHoraria } from '@/core/domain/entities/FranjaHoraria';

export interface BloqueoVialSlot {
  id_bloqueo: number;
  id_cita: number;
  tipo_bloqueo: string;
  fecha_bloqueo: string;
  hora_inicio: string;
  hora_fin: string;
  motivo: string;
}

interface InteractiveCalendarGridProps {
  viewMode: 'semana' | 'mes';
  anchorDate: string; // YYYY-MM-DD
  citas: Cita[];
  franjas: FranjaHoraria[];
  bloqueos: BloqueoVialSlot[];
  onSelectFreeSlot: (fechaCita: string, horaInicio: string, horaFin: string) => void;
  onFocusWeekFromMonth: (fechaIso: string) => void;
}

const HOURS_SLOTS = Array.from({ length: 12 }, (_, idx) => {
  const startHour = 8 + idx;
  const endHour = startHour + 1;
  return {
    inicio: `${String(startHour).padStart(2, '0')}:00`,
    fin: `${String(endHour).padStart(2, '0')}:00`,
  };
});

const DAY_NAMES_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function getIsoWeekday(dateIso: string): number {
  const [y, m, d] = dateIso.split('-').map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return utcDay === 0 ? 7 : utcDay;
}

function addDaysIso(dateIso: string, days: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function getMondayOfWeek(dateIso: string): string {
  const weekday = getIsoWeekday(dateIso);
  return addDaysIso(dateIso, -(weekday - 1));
}

export function InteractiveCalendarGrid({
  viewMode,
  anchorDate,
  citas,
  franjas,
  bloqueos,
  onSelectFreeSlot,
  onFocusWeekFromMonth,
}: InteractiveCalendarGridProps) {
  const weekDays = useMemo(() => {
    const monday = getMondayOfWeek(anchorDate);
    return Array.from({ length: 7 }, (_, i) => addDaysIso(monday, i));
  }, [anchorDate]);

  const monthDays = useMemo(() => {
    const [y, m] = anchorDate.split('-').map(Number);
    const totalDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return Array.from({ length: totalDays }, (_, i) => {
      const day = String(i + 1).padStart(2, '0');
      const month = String(m).padStart(2, '0');
      return `${y}-${month}-${day}`;
    });
  }, [anchorDate]);

  const evaluateSlot = (fecha: string, inicio: string, fin: string) => {
    const reqStart = toMinutes(inicio);
    const reqEnd = toMinutes(fin);
    const isoDay = getIsoWeekday(fecha);

    const activeDayFranjas = franjas.filter(
      (f) => f.activo === 1 && f.es_laborable === 1 && f.dia_semana === isoDay
    );
    const isWorking = activeDayFranjas.some(
      (f) => reqStart >= toMinutes(f.hora_inicio) && reqEnd <= toMinutes(f.hora_fin)
    );

    const blockingCita = citas.find(
      (c) =>
        c.fecha_cita === fecha &&
        c.estado_cita !== 'CANCELADA' &&
        toMinutes(c.hora_inicio) < reqEnd &&
        toMinutes(c.hora_fin) > reqStart
    );
    if (blockingCita) {
      return {
        status: 'OCCUPIED' as const,
        tooltip: `Turno no disponible: ocupado (${blockingCita.hora_inicio} - ${blockingCita.hora_fin})`,
      };
    }

    const blockingVial = bloqueos.find(
      (b) =>
        b.fecha_bloqueo === fecha &&
        toMinutes(b.hora_inicio) < reqEnd &&
        toMinutes(b.hora_fin) > reqStart
    );
    if (blockingVial) {
      return {
        status: 'VIAL_BLOCK' as const,
        tooltip: `Bloqueo técnico vial (P01): ${blockingVial.motivo}`,
      };
    }

    if (!isWorking) {
      return {
        status: 'CLOSED' as const,
        tooltip: 'Turno no disponible: centro cerrado o fuera de franja operativa',
      };
    }

    return {
      status: 'FREE' as const,
      tooltip: `Disponible: clic para reservar ${fecha} (${inicio} - ${fin})`,
    };
  };

  if (viewMode === 'mes') {
    const firstWeekday = getIsoWeekday(monthDays[0]);
    const leadingPlaceholders = Array.from({ length: firstWeekday - 1 });

    return (
      <div className="card" style={{ display: 'grid', gap: '0.85rem' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            gap: '0.4rem',
            textAlign: 'center',
            fontSize: '0.8rem',
            fontWeight: 700,
            color: 'var(--muted)',
          }}
        >
          {DAY_NAMES_SHORT.map((name) => (
            <div key={name}>{name}</div>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            gap: '0.45rem',
          }}
        >
          {leadingPlaceholders.map((_, idx) => (
            <div key={`empty-${idx}`} />
          ))}

          {monthDays.map((fecha) => {
            const isoDay = getIsoWeekday(fecha);
            const laborable = franjas.some(
              (f) => f.activo === 1 && f.es_laborable === 1 && f.dia_semana === isoDay
            );
            const dayCitasCount = citas.filter(
              (c) => c.fecha_cita === fecha && c.estado_cita !== 'CANCELADA'
            ).length;
            const dayBloqueosCount = bloqueos.filter((b) => b.fecha_bloqueo === fecha).length;

            return (
              <button
                key={fecha}
                type="button"
                onClick={() => onFocusWeekFromMonth(fecha)}
                title={
                  laborable
                    ? `Ver cuadrante semanal del ${fecha}`
                    : `${fecha}: día no laborable`
                }
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  padding: '0.5rem',
                  minHeight: '72px',
                  textAlign: 'left',
                  cursor: 'pointer',
                  background: !laborable
                    ? '#f1f5f9'
                    : dayCitasCount > 0
                      ? '#fef2f2'
                      : '#dcfce7',
                  display: 'grid',
                  gap: '0.2rem',
                  alignContent: 'start',
                }}
              >
                <strong style={{ fontSize: '0.85rem', color: 'var(--text)' }}>
                  {Number(fecha.slice(-2))}
                </strong>
                <span style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>
                  {!laborable
                    ? 'Cerrado'
                    : dayCitasCount > 0
                      ? `${dayCitasCount} cita(s)`
                      : 'Libre'}
                </span>
                {dayBloqueosCount > 0 && (
                  <span style={{ fontSize: '0.68rem', color: '#92400e', fontWeight: 600 }}>
                    {dayBloqueosCount} vial(es)
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="card" style={{ overflowX: 'auto', display: 'grid', gap: '0.75rem' }}>
      <div style={{ display: 'flex', gap: '0.9rem', flexWrap: 'wrap', fontSize: '0.8rem' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span style={{ width: 12, height: 12, borderRadius: 3, background: '#dcfce7', border: '1px solid #22c55e', display: 'inline-block' }} />
          Disponible
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span style={{ width: 12, height: 12, borderRadius: 3, background: '#fee2e2', border: '1px solid #ef4444', display: 'inline-block' }} />
          Ocupado (bloqueado)
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span style={{ width: 12, height: 12, borderRadius: 3, background: '#fef3c7', border: '1px solid #f59e0b', display: 'inline-block' }} />
          Bloqueo técnico vial (P01)
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span style={{ width: 12, height: 12, borderRadius: 3, background: '#f1f5f9', border: '1px solid #cbd5e1', display: 'inline-block' }} />
          No laborable / cerrado
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '84px repeat(7, minmax(105px, 1fr))',
          gap: '0.35rem',
          minWidth: '820px',
        }}
      >
        <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--muted)', padding: '0.35rem' }}>
          Hora
        </div>
        {weekDays.map((fecha, idx) => (
          <div
            key={fecha}
            style={{
              textAlign: 'center',
              fontSize: '0.78rem',
              fontWeight: 700,
              padding: '0.35rem',
              background: fecha === anchorDate ? 'var(--accent-soft)' : 'var(--bg)',
              borderRadius: '6px',
            }}
          >
            {DAY_NAMES_SHORT[idx]} · {fecha.slice(5)}
          </div>
        ))}

        {HOURS_SLOTS.map((slot) => (
          <div key={slot.inicio} style={{ display: 'contents' }}>
            <div
              style={{
                fontSize: '0.76rem',
                fontWeight: 600,
                color: 'var(--muted)',
                display: 'flex',
                alignItems: 'center',
                padding: '0.25rem',
              }}
            >
              {slot.inicio}–{slot.fin}
            </div>

            {weekDays.map((fecha) => {
              const evaluation = evaluateSlot(fecha, slot.inicio, slot.fin);
              const isFree = evaluation.status === 'FREE';

              const slotStyle: React.CSSProperties =
                evaluation.status === 'FREE'
                  ? {
                      background: '#dcfce7',
                      border: '1px solid #22c55e',
                      color: '#166534',
                      cursor: 'pointer',
                    }
                  : evaluation.status === 'OCCUPIED'
                    ? {
                        background:
                          'repeating-linear-gradient(45deg, #fee2e2, #fee2e2 6px, #fecaca 6px, #fecaca 12px)',
                        border: '1px solid #ef4444',
                        color: '#991b1b',
                        cursor: 'not-allowed',
                      }
                    : evaluation.status === 'VIAL_BLOCK'
                      ? {
                          background: '#fef3c7',
                          border: '1px solid #f59e0b',
                          color: '#92400e',
                          cursor: 'not-allowed',
                        }
                      : {
                          background: '#f1f5f9',
                          border: '1px solid #cbd5e1',
                          color: '#64748b',
                          cursor: 'not-allowed',
                        };

              return (
                <button
                  key={`${fecha}-${slot.inicio}`}
                  type="button"
                  disabled={!isFree}
                  onClick={isFree ? () => onSelectFreeSlot(fecha, slot.inicio, slot.fin) : undefined}
                  title={evaluation.tooltip}
                  aria-label={evaluation.tooltip}
                  style={{
                    ...slotStyle,
                    borderRadius: '6px',
                    padding: '0.35rem 0.25rem',
                    fontSize: '0.73rem',
                    fontWeight: 600,
                    minHeight: '34px',
                  }}
                >
                  {evaluation.status === 'FREE'
                    ? 'Libre'
                    : evaluation.status === 'OCCUPIED'
                      ? 'Ocupado'
                      : evaluation.status === 'VIAL_BLOCK'
                        ? 'Vial 20m'
                        : 'Cerrado'}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
