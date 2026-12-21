import { describe, expect, it } from 'vitest';
import {
  FamiliaNotFoundError,
  FamiliaService,
} from '@/core/services/FamiliaService.ts';
import {
  IdentityValidationError,
  isValidEmailFormat,
  isValidSpanishCif,
  validarDocumentoIdentidad,
  validarEmailFormato,
  validarPasswordSegura,
} from '@/core/services/identityValidators.ts';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('Validadores de email, contraseña y CIF (ECK-39 / preparación Sprint 5 MNF01)', () => {
  it('valida correctamente formato de email con un único @ y extensión válida', () => {
    expect(isValidEmailFormat('pilar.munuera@educare.es')).toBe(true);
    expect(isValidEmailFormat('tutor+1@dominio.com')).toBe(true);

    expect(isValidEmailFormat('sin-arroba.com')).toBe(false);
    expect(isValidEmailFormat('doble@@educare.es')).toBe(false);
    expect(isValidEmailFormat('sin-extension@educare')).toBe(false);
    expect(isValidEmailFormat('extension-numerica@educare.123')).toBe(false);
    expect(isValidEmailFormat('.inicio@educare.es')).toBe(false);
    expect(isValidEmailFormat('doble..punto@educare.es')).toBe(false);
    expect(() => validarEmailFormato('mal@dominio')).toThrow(IdentityValidationError);
  });

  it('valida política de contraseña segura (mín. 8, mayúscula, minúscula y carácter especial)', () => {
    expect(() => validarPasswordSegura('EduCare#2026')).not.toThrow();
    expect(() => validarPasswordSegura('Ab1!xyzw')).not.toThrow();

    expect(() => validarPasswordSegura('Aa1!z')).toThrow(/8 caracteres/);
    expect(() => validarPasswordSegura('educare#2026')).toThrow(/mayúscula/);
    expect(() => validarPasswordSegura('EDUCARE#2026')).toThrow(/minúscula/);
    expect(() => validarPasswordSegura('EduCare2026')).toThrow(/carácter especial/);
  });

  it('valida CIF español oficial (dígito/letra de control) además de DNI/NIE', () => {
    expect(isValidSpanishCif('B12345674')).toBe(true);
    expect(isValidSpanishCif('A58818501')).toBe(true);
    expect(isValidSpanishCif('Q2818002D')).toBe(true);

    expect(isValidSpanishCif('B12345675')).toBe(false);
    expect(isValidSpanishCif('Z12345674')).toBe(false);
    expect(() => validarDocumentoIdentidad('B12345675')).toThrow(/DNI\/NIE\/CIF/);
  });

  it('permite alta con CIF válido y verifica email registrado y activo en FamiliaService', () => {
    const db = createTestDatabase({ seed: true });
    try {
      const service = new FamiliaService(new FamiliaRepository(db));

      const creada = service.crearFamilia({
        nombre_titular: 'Escuela Infantil',
        apellidos_titular: 'Sol Naciente SL',
        dni_nie: 'b12345674',
        email: 'contacto@solnaciente.es',
        telefono: '960112233',
        direccion_postal: 'Calle Mayor 25',
        codigo_postal: '46001',
        distancia_sede_km: 4.0,
      });

      expect(creada.dni_nie).toBe('B12345674');
      expect(service.obtenerPorEmailRegistrado('CONTACTO@solnaciente.es').id_familia).toBe(
        creada.id_familia
      );

      expect(() => service.obtenerPorEmailRegistrado('noexiste@solnaciente.es')).toThrow(
        FamiliaNotFoundError
      );
      expect(() => service.obtenerPorEmailRegistrado('mal-email')).toThrow(IdentityValidationError);

      // Si se da de baja lógica, ya no cuenta como email registrado activo
      service.darDeBaja(creada.id_familia!);
      expect(() => service.obtenerPorEmailRegistrado('contacto@solnaciente.es')).toThrow(
        FamiliaNotFoundError
      );
    } finally {
      closeTestDatabase(db);
    }
  });
});
