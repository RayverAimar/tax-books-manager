export interface ValidationResult {
  isValid: boolean;
  errorMessage?: string;
  sanitizedValue?: unknown;
}

export function validateInteger(
  value: unknown,
  options?: { min?: number; max?: number; allowNull?: boolean }
): ValidationResult {
  const { min, max, allowNull = true } = options || {};

  if (value === null || value === undefined || value === '') {
    return allowNull
      ? { isValid: true, sanitizedValue: null }
      : { isValid: false, errorMessage: 'El valor no puede estar vacío' };
  }

  const strValue = String(value).trim();

  if (strValue.includes('.') || strValue.includes(',')) {
    return {
      isValid: false,
      errorMessage: 'Este campo solo acepta números enteros, sin decimales'
    };
  }

  const numValue = Number(strValue);

  if (isNaN(numValue)) {
    return {
      isValid: false,
      errorMessage: 'Debe ser un número válido'
    };
  }

  if (!Number.isInteger(numValue)) {
    return {
      isValid: false,
      errorMessage: 'Este campo solo acepta números enteros'
    };
  }

  if (min !== undefined && numValue < min) {
    return {
      isValid: false,
      errorMessage: `El valor debe ser mayor o igual a ${min}`
    };
  }

  if (max !== undefined && numValue > max) {
    return {
      isValid: false,
      errorMessage: `El valor debe ser menor o igual a ${max}`
    };
  }

  return {
    isValid: true,
    sanitizedValue: numValue
  };
}

export function validateFloat(
  value: unknown,
  options?: {
    min?: number;
    max?: number;
    decimals?: number;
    allowNull?: boolean;
  }
): ValidationResult {
  const { min, max, decimals = 2, allowNull = true } = options || {};

  if (value === null || value === undefined || value === '') {
    return allowNull
      ? { isValid: true, sanitizedValue: null }
      : { isValid: false, errorMessage: 'El valor no puede estar vacío' };
  }

  const strValue = String(value).trim().replace(',', '.');

  const numValue = Number(strValue);

  if (isNaN(numValue)) {
    return {
      isValid: false,
      errorMessage: 'Debe ser un número válido'
    };
  }

  if (min !== undefined && numValue < min) {
    return {
      isValid: false,
      errorMessage: `El valor debe ser mayor o igual a ${min}`
    };
  }

  if (max !== undefined && numValue > max) {
    return {
      isValid: false,
      errorMessage: `El valor debe ser menor o igual a ${max}`
    };
  }

  const multiplier = Math.pow(10, decimals);
  const roundedValue = Math.round(numValue * multiplier) / multiplier;

  return {
    isValid: true,
    sanitizedValue: roundedValue
  };
}

export function validateDate(
  value: unknown,
  options?: {
    minDate?: Date;
    maxDate?: Date;
    allowNull?: boolean;
  }
): ValidationResult {
  const { minDate, maxDate, allowNull = true } = options || {};

  if (value === null || value === undefined || value === '') {
    return allowNull
      ? { isValid: true, sanitizedValue: null }
      : { isValid: false, errorMessage: 'La fecha no puede estar vacía' };
  }

  let dateValue: Date;

  if (value instanceof Date) {
    dateValue = value;
  } else {
    const strValue = String(value).trim();

    const dateRegex = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
    const match = strValue.match(dateRegex);

    if (!match) {
      return {
        isValid: false,
        errorMessage: 'Formato de fecha inválido. Use DD/MM/YYYY o D/M/YYYY'
      };
    }

    const day = parseInt(match[1], 10);
    const month = parseInt(match[2], 10);
    const year = parseInt(match[3], 10);

    if (day < 1 || day > 31) {
      return {
        isValid: false,
        errorMessage: 'Día inválido. Debe estar entre 1 y 31'
      };
    }

    if (month < 1 || month > 12) {
      return {
        isValid: false,
        errorMessage: 'Mes inválido. Debe estar entre 1 y 12'
      };
    }

    dateValue = new Date(year, month - 1, day);

    // Date rolls over invalid days (Feb 30 → Mar 2), so compare the parts back
    if (dateValue.getFullYear() !== year || dateValue.getMonth() !== month - 1 || dateValue.getDate() !== day) {
      return {
        isValid: false,
        errorMessage: 'Fecha inválida. Verifique día, mes y año'
      };
    }
  }

  if (minDate && dateValue < minDate) {
    return {
      isValid: false,
      errorMessage: `La fecha debe ser posterior a ${formatDateDDMMYYYY(minDate)}`
    };
  }

  if (maxDate && dateValue > maxDate) {
    return {
      isValid: false,
      errorMessage: `La fecha debe ser anterior a ${formatDateDDMMYYYY(maxDate)}`
    };
  }

  return {
    isValid: true,
    sanitizedValue: dateValue
  };
}

export function validateString(
  value: unknown,
  options?: {
    minLength?: number;
    maxLength?: number;
    pattern?: RegExp;
    patternDescription?: string;
    allowNull?: boolean;
  }
): ValidationResult {
  const { minLength, maxLength, pattern, patternDescription, allowNull = true } = options || {};

  if (value === null || value === undefined || value === '') {
    return allowNull
      ? { isValid: true, sanitizedValue: null }
      : { isValid: false, errorMessage: 'El valor no puede estar vacío' };
  }

  const strValue = String(value).trim();

  if (minLength !== undefined && strValue.length < minLength) {
    return {
      isValid: false,
      errorMessage: `Debe tener al menos ${minLength} caracteres`
    };
  }

  if (maxLength !== undefined && strValue.length > maxLength) {
    return {
      isValid: false,
      errorMessage: `No puede exceder ${maxLength} caracteres`
    };
  }

  if (pattern && !pattern.test(strValue)) {
    return {
      isValid: false,
      errorMessage: patternDescription || 'Formato inválido'
    };
  }

  return {
    isValid: true,
    sanitizedValue: strValue
  };
}

export function validateByDataType(
  value: unknown,
  dataType: 'string' | 'integer' | 'float' | 'date',
  options?: Record<string, unknown>
): ValidationResult {
  switch (dataType) {
    case 'integer':
      return validateInteger(value, options);
    case 'float':
      return validateFloat(value, options);
    case 'date':
      return validateDate(value, options);
    case 'string':
      return validateString(value, options);
    default:
      return {
        isValid: false,
        errorMessage: `Tipo de dato desconocido: ${dataType}`
      };
  }
}

function formatDateDDMMYYYY(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

export function parseAndSanitizeValue(value: unknown, dataType: 'string' | 'integer' | 'float' | 'date'): unknown {
  const result = validateByDataType(value, dataType);

  if (!result.isValid) {
    throw new Error(result.errorMessage);
  }

  return result.sanitizedValue;
}
