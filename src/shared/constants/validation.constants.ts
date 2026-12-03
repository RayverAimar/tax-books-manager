export const RUC_LENGTH = 11;
export const RUC_PATTERN = /^\d{11}$/;

export const DNI_LENGTH = 8;
export const DNI_PATTERN = /^\d{8}$/;

export const BUSINESS = {
  START_YEAR: 2024,
  START_MONTH: 8
} as const;

export const FIELD_LENGTH_LIMITS = {
  BUSINESS_NAME: 500,
  CUSTOMER_NAME: 500,
  SUPPLIER_NAME: 500,
  SERIES: 20,
  NUMBER: 20,
  ADDRESS: 500,
  CLU_CODE: 100,
  SHORT_TEXT: 100,
  MEDIUM_TEXT: 500,
  LONG_TEXT: 1000
} as const;

export function isValidRUC(ruc: string | null | undefined): boolean {
  if (!ruc) return false;
  return RUC_PATTERN.test(ruc);
}

export function isValidDNI(dni: string | null | undefined): boolean {
  if (!dni) return false;
  return DNI_PATTERN.test(dni);
}

export function isValidLength(value: string | null | undefined, maxLength: number): boolean {
  if (!value) return true;
  return value.length <= maxLength;
}

export function truncateToLength(value: string | null | undefined, maxLength: number): string | null {
  if (!value) return null;
  if (value.length <= maxLength) return value;
  return value.substring(0, maxLength);
}

export function sanitizeString(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}
