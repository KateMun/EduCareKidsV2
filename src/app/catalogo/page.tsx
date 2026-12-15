import { MateriaService } from '@/core/services/MateriaService';
import { ServicioService } from '@/core/services/ServicioService';
import { MateriaRepository } from '@/infrastructure/repositories/MateriaRepository';
import { ServicioRepository } from '@/infrastructure/repositories/ServicioRepository';
import { CatalogoPublicoClient } from '@/components/catalogo/CatalogoPublicoClient';

export const dynamic = 'force-dynamic';

export default function CatalogoPage() {
  const servicioService = new ServicioService(new ServicioRepository());
  const materiaService = new MateriaService(new MateriaRepository());

  servicioService.inicializarCatalogoBase();
  materiaService.inicializarCatalogoBase();

  const { items: servicios } = servicioService.listarServicios({ activo: 1, limit: 100 });
  const { items: materias } = materiaService.listarMaterias({ activo: 1, limit: 200 });

  return (
    <section style={{ display: 'grid', gap: '1.25rem' }}>
      <div className="card">
        <h1 style={{ fontSize: '1.4rem', marginBottom: '0.35rem' }}>
          Catálogo Público de Servicios y Materias Escolares (M02 - CRUD 04 y 06)
        </h1>
        <p style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>
          Consulta las 4 modalidades operativas de EduCare Kids y filtra las asignaturas de refuerzo
          educativo por etapa escolar (Infantil, Primaria y ESO).
        </p>
      </div>

      <CatalogoPublicoClient
        initialServicios={JSON.parse(JSON.stringify(servicios))}
        initialMaterias={JSON.parse(JSON.stringify(materias))}
      />
    </section>
  );
}
