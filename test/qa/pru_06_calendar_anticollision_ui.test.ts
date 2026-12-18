import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Cita } from '@/core/domain/entities/Cita.ts';
import { DEFAULT_FRANJAS_SEMANA, type FranjaHoraria } from '@/core/domain/entities/FranjaHoraria.ts';
import {
  InteractiveCalendarGrid,
  type BloqueoVialSlot,
} from '@/components/calendario/InteractiveCalendarGrid.tsx';

describe('PRU-06 · Interfaz UI Calendario Anti-Colisión (ECK-71 / SUB-403-03)', () => {
  const franjas: FranjaHoraria[] = DEFAULT_FRANJAS_SEMANA.map((f, idx) => ({
    id_franja: idx + 1,
    dia_semana: f.dia_semana,
    hora_inicio: f.hora_inicio,
    hora_fin: f.hora_fin,
    turno: f.turno,
    es_laborable: f.es_laborable ?? 1,
    activo: f.activo ?? 1,
  }));

  const citaPresencial: Cita = {
    id_cita: 100,
    id_familia: 1,
    id_menor: 1,
    id_servicio: 1,
    id_franja: 4,
    id_materia: null,
    id_zona: 2,
    fecha_cita: '2026-12-17',
    hora_inicio: '16:00',
    hora_fin: '18:00',
    estado_cita: 'CONFIRMADA',
    es_domicilio: 1,
    direccion_servicio: 'Av. Horchata 12',
    enlace_reunion: null,
    precio_calculado: 45,
    observaciones: null,
  };

  const bloqueosP01: BloqueoVialSlot[] = [
    {
      id_bloqueo: 1,
      id_cita: 100,
      tipo_bloqueo: 'PREVIO_20MIN',
      fecha_bloqueo: '2026-12-17',
      hora_inicio: '15:40',
      hora_fin: '16:00',
      motivo: 'Margen vial previo 20 min (P01)',
    },
    {
      id_bloqueo: 2,
      id_cita: 100,
      tipo_bloqueo: 'POSTERIOR_20MIN',
      fecha_bloqueo: '2026-12-17',
      hora_inicio: '18:00',
      hora_fin: '18:20',
      motivo: 'Margen vial posterior 20 min (P01)',
    },
  ];

  it('marca como disabled los casilleros de 15:40 a 18:20 (Vial 20m y Ocupado) y habilita franjas libres', () => {
    const onSelectFreeSlot = vi.fn();

    const html = renderToStaticMarkup(
      React.createElement(InteractiveCalendarGrid, {
        viewMode: 'semana',
        anchorDate: '2026-12-17',
        citas: [citaPresencial],
        franjas,
        bloqueos: bloqueosP01,
        onSelectFreeSlot,
        onFocusWeekFromMonth: vi.fn(),
      })
    );

    // Franja 15:00-16:00 solapada con bloqueo vial previo 15:40-16:00 -> disabled + "Vial 20m"
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*Bloqueo técnico vial \(P01\)[^>]*>Vial 20m<\/button>/);

    // Franjas 16:00-17:00 y 17:00-18:00 ocupadas por la cita -> disabled + "Ocupado"
    const occupiedMatches = html.match(/<button[^>]*disabled=""[^>]*Turno no disponible: ocupado \(16:00 - 18:00\)[^>]*>Ocupado<\/button>/g);
    expect(occupiedMatches).toHaveLength(2);

    // Franja 18:00-19:00 solapada con bloqueo vial posterior 18:00-18:20 -> disabled + "Vial 20m"
    const vialMatches = html.match(/<button[^>]*disabled=""[^>]*Bloqueo técnico vial \(P01\)[^>]*>Vial 20m<\/button>/g);
    expect(vialMatches).toHaveLength(2);

    // Franja libre de mañana 10:00-11:00 en 2026-12-17 -> sin atributo disabled
    expect(html).toContain('aria-label="Disponible: clic para reservar 2026-12-17 (10:00 - 11:00)"');
    expect(html).not.toMatch(/disabled=""[^>]*Disponible: clic para reservar 2026-12-17 \(10:00 - 11:00\)/);
  });

  it('muestra domingo cerrado sin disparar reservas y renderiza la vista mensual con contadores de bloqueos viales', () => {
    const onSelectFreeSlot = vi.fn();

    const htmlSemana = renderToStaticMarkup(
      React.createElement(InteractiveCalendarGrid, {
        viewMode: 'semana',
        anchorDate: '2026-12-17',
        citas: [citaPresencial],
        franjas,
        bloqueos: bloqueosP01,
        onSelectFreeSlot,
        onFocusWeekFromMonth: vi.fn(),
      })
    );
    expect(htmlSemana).toContain('Turno no disponible: centro cerrado o fuera de franja operativa');
    expect(onSelectFreeSlot).not.toHaveBeenCalled();

    const htmlMes = renderToStaticMarkup(
      React.createElement(InteractiveCalendarGrid, {
        viewMode: 'mes',
        anchorDate: '2026-12-17',
        citas: [citaPresencial],
        franjas,
        bloqueos: bloqueosP01,
        onSelectFreeSlot,
        onFocusWeekFromMonth: vi.fn(),
      })
    );
    expect(htmlMes).toContain('1 cita(s)');
    expect(htmlMes).toContain('2 vial(es)');
  });
});
