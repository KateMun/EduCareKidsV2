import { ensureCatalogoInicializado } from '@/app/api/servicios/_helpers';
import { CatalogoTarifasClient } from '@/components/tarifas/CatalogoTarifasClient';

export const dynamic = 'force-dynamic';

export default function TarifasPage() {
  const { servicioService, tarifaService } = ensureCatalogoInicializado();
  const { items } = servicioService.listarServicios({ activo: 1, limit: 100 });

  const initialServicios = JSON.parse(
    JSON.stringify(
      items.map((servicio) => ({
        ...servicio,
        tarifas_edad: servicio.id_servicio
          ? tarifaService.listarPorServicio(servicio.id_servicio, 1)
          : [],
      }))
    )
  );

  return (
    <section style={{ display: 'grid', gap: '1.25rem' }}>
      <div className="card">
        <h1 style={{ fontSize: '1.4rem', marginBottom: '0.35rem' }}>
          Servicios y Motor de Tarifas Dinámicas (M02 - CRUD 04 y 05)
        </h1>
        <p style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>
          Catálogo oficial de las 4 modalidades operativas de EduCare Kids junto a los tramos
          paramétricos de recargo por edad (+30% 0-2 años, +15% 3-5 años, 0% &gt;5 años) y simulador
          interactivo en vivo.
        </p>
      </div>

      <CatalogoTarifasClient initialServicios={initialServicios} />
    </section>
  );
}
