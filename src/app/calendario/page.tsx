import { ensureAgendaBaseInicializada } from '@/app/api/citas/_helpers';
import { CalendarioAgendaClient } from '@/components/calendario/CalendarioAgendaClient';
import type { BloqueoVialSlot } from '@/components/calendario/InteractiveCalendarGrid';

export const dynamic = 'force-dynamic';

export default function CalendarioPage() {
  const {
    db,
    citaService,
    franjaService,
    familiaService,
    menorService,
    servicioService,
    materiaService,
  } = ensureAgendaBaseInicializada();

  const { items: citas } = citaService.listarCitas({ limit: 200 });
  const franjas = franjaService.listarFranjas({ activo: 1 });
  const bloqueos = db
    .prepare(
      'SELECT id_bloqueo, id_cita, tipo_bloqueo, fecha_bloqueo, hora_inicio, hora_fin, motivo FROM bloqueos_viales ORDER BY fecha_bloqueo ASC, hora_inicio ASC'
    )
    .all() as unknown as BloqueoVialSlot[];

  const { items: familias } = familiaService.listarFamilias({ activo: 1, limit: 100 });
  const { items: menores } = menorService.listarMenores({ activo: 1, limit: 200 });
  const { items: servicios } = servicioService.listarServicios({ activo: 1, limit: 100 });
  const { items: materias } = materiaService.listarMaterias({ activo: 1, limit: 200 });

  const todayIso = new Date().toISOString().slice(0, 10);

  const plain = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

  return (
    <section style={{ display: 'grid', gap: '1.25rem' }}>
      <div className="card">
        <h1 style={{ fontSize: '1.4rem', marginBottom: '0.35rem' }}>
          Calendario Interactivo de Reservas y Franjas Horarias (M03 - CRUD 07 y 08)
        </h1>
        <p style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>
          Agenda semanal y mensual con bloqueo visual y transaccional de casilleros ocupados, turnos
          operativos laborables, cotización dinámica y enlace automático de aula virtual en clases
          online.
        </p>
      </div>

      <CalendarioAgendaClient
        initialFechaAnchor={todayIso}
        initialCitas={plain(citas)}
        initialFranjas={plain(franjas)}
        initialBloqueos={plain(bloqueos)}
        familias={plain(familias)}
        menores={plain(menores)}
        servicios={plain(servicios)}
        materias={plain(materias)}
      />
    </section>
  );
}
