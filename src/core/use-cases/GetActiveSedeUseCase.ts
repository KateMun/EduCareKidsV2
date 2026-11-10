import type { SedeConfig } from '../domain/entities/SedeConfig.ts';
import type { SedeConfigService } from '../services/SedeConfigService.ts';

/**
 * Caso de uso para obtener la configuración activa de la sede central (M07).
 */
export class GetActiveSedeUseCase {
  private readonly sedeService: SedeConfigService;

  constructor(sedeService: SedeConfigService) {
    this.sedeService = sedeService;
  }

  public execute(): SedeConfig | null {
    try {
      return this.sedeService.obtenerConfiguracionActiva();
    } catch {
      return null;
    }
  }
}
