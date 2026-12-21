const DNI_NIE_REGEX = /^([0-9]{8}|[XYZ][0-9]{7})[A-HJ-NP-TV-Z]$/i;
const CIF_REGEX = /^([ABCDEFGHJKLMNPQRSUVW])([0-9]{7})([0-9A-J])$/i;
const CIF_CONTROL_LETTERS = 'JABCDEFGHI';
const CIF_LETTER_ONLY_TYPES = new Set(['K', 'P', 'Q', 'S', 'N', 'W']);
const CIF_DIGIT_ONLY_TYPES = new Set(['A', 'B', 'E', 'H']);

const EMAIL_LOCAL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
const DOMAIN_LABEL_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;
const TLD_REGEX = /^[a-zA-Z]{2,24}$/;

const PASSWORD_UPPER_REGEX = /[A-ZÁÉÍÓÚÜÑ]/;
const PASSWORD_LOWER_REGEX = /[a-záéíóúüñ]/;
const PASSWORD_SPECIAL_REGEX = /[^A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ\s]/;

export class IdentityValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'IdentityValidationError';
  }
}

/**
 * Valida que un correo electrónico tenga exactamente un "@", estructura válida
 * y extensión de dominio (TLD) alfabética correcta (ej. ".es", ".com", ".org").
 */
export function isValidEmailFormat(email: string): boolean {
  const trimmed = email.trim();
  if (trimmed.length === 0 || trimmed.length > 254 || /\s/.test(trimmed)) {
    return false;
  }

  const parts = trimmed.split('@');
  if (parts.length !== 2) {
    return false;
  }

  const [localPart, domainPart] = parts;
  if (!localPart || !domainPart) {
    return false;
  }

  if (
    localPart.length > 64 ||
    localPart.startsWith('.') ||
    localPart.endsWith('.') ||
    localPart.includes('..') ||
    !EMAIL_LOCAL_REGEX.test(localPart)
  ) {
    return false;
  }

  if (domainPart.startsWith('.') || domainPart.endsWith('.') || domainPart.includes('..')) {
    return false;
  }

  const labels = domainPart.split('.');
  if (labels.length < 2) {
    return false;
  }

  const tld = labels[labels.length - 1]!;
  if (!TLD_REGEX.test(tld)) {
    return false;
  }

  for (let i = 0; i < labels.length - 1; i++) {
    if (!DOMAIN_LABEL_REGEX.test(labels[i]!)) {
      return false;
    }
  }

  return true;
}

export function validarEmailFormato(email: string): string {
  const trimmed = email.trim().toLowerCase();
  if (!isValidEmailFormat(trimmed)) {
    throw new IdentityValidationError(
      `Formato de email inválido (debe contener un único "@" y una extensión de dominio válida): ${email}`
    );
  }
  return trimmed;
}

/**
 * Valida una contraseña segura: mínimo 8 caracteres, al menos una mayúscula,
 * una minúscula y un carácter especial.
 */
export function validarPasswordSegura(password: string): void {
  if (typeof password !== 'string' || password.length < 8) {
    throw new IdentityValidationError('La contraseña debe tener al menos 8 caracteres');
  }
  if (!PASSWORD_UPPER_REGEX.test(password)) {
    throw new IdentityValidationError('La contraseña debe contener al menos una letra mayúscula');
  }
  if (!PASSWORD_LOWER_REGEX.test(password)) {
    throw new IdentityValidationError('La contraseña debe contener al menos una letra minúscula');
  }
  if (!PASSWORD_SPECIAL_REGEX.test(password)) {
    throw new IdentityValidationError('La contraseña debe contener al menos un carácter especial');
  }
}

/**
 * Valida un CIF español mediante el algoritmo oficial de dígito/letra de control.
 */
export function isValidSpanishCif(cif: string): boolean {
  const normalized = cif.trim().toUpperCase();
  const match = CIF_REGEX.exec(normalized);
  if (!match) {
    return false;
  }

  const [, entityType, digits, control] = match;
  if (!entityType || !digits || !control) {
    return false;
  }

  let evenSum = 0;
  let oddSum = 0;

  for (let i = 0; i < digits.length; i++) {
    const n = Number(digits[i]);
    if (i % 2 === 1) {
      // Posiciones pares (1-indexadas: 2, 4, 6)
      evenSum += n;
    } else {
      // Posiciones impares (1-indexadas: 1, 3, 5, 7) -> multiplicar por 2 y sumar dígitos
      const doubled = n * 2;
      oddSum += Math.floor(doubled / 10) + (doubled % 10);
    }
  }

  const total = evenSum + oddSum;
  const expectedDigit = String((10 - (total % 10)) % 10);
  const expectedLetter = CIF_CONTROL_LETTERS[Number(expectedDigit)];

  if (CIF_DIGIT_ONLY_TYPES.has(entityType)) {
    return control === expectedDigit;
  }
  if (CIF_LETTER_ONLY_TYPES.has(entityType)) {
    return control === expectedLetter;
  }
  return control === expectedDigit || control === expectedLetter;
}

/**
 * Valida que el documento sea un DNI/NIE español válido o un CIF español válido.
 */
export function isValidDocumentoIdentidad(documento: string): boolean {
  const normalized = documento.trim().toUpperCase();
  return DNI_NIE_REGEX.test(normalized) || isValidSpanishCif(normalized);
}

export function validarDocumentoIdentidad(documento: string): string {
  const normalized = documento.trim().toUpperCase();
  if (!isValidDocumentoIdentidad(normalized)) {
    throw new IdentityValidationError(
      `Formato de DNI/NIE/CIF español inválido: ${documento}`
    );
  }
  return normalized;
}
