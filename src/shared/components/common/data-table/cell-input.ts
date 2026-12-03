import { validateInteger, validateFloat, validateDate } from '@/shared/lib/validators/data-type.validators';
import type { SupportedDataType } from '@/shared/types/common.types';

export type ParsedCellInput = { ok: true; value: unknown } | { ok: false; title: string; description: string };

export function parseCellInput(raw: string, dataType: SupportedDataType, decimals = 2): ParsedCellInput {
  if (raw.trim() === '') return { ok: true, value: null };

  switch (dataType) {
    case 'integer': {
      const result = validateInteger(raw, { allowNull: false });
      return result.isValid
        ? { ok: true, value: result.sanitizedValue }
        : {
            ok: false,
            title: 'Número entero inválido',
            description: result.errorMessage || 'Por favor, ingrese un número entero válido sin decimales.'
          };
    }
    case 'float': {
      const result = validateFloat(raw, { allowNull: false, decimals });
      return result.isValid
        ? { ok: true, value: result.sanitizedValue }
        : {
            ok: false,
            title: 'Número decimal inválido',
            description: result.errorMessage || 'Por favor, ingrese un número decimal válido.'
          };
    }
    case 'date': {
      const result = validateDate(raw, { allowNull: false });
      if (!result.isValid) {
        return {
          ok: false,
          title: 'Fecha inválida',
          description: result.errorMessage || 'Por favor, use el formato DD/MM/YYYY con valores válidos.'
        };
      }
      const date = result.sanitizedValue as Date;
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return { ok: true, value: `${date.getFullYear()}-${month}-${day}` };
    }
    default:
      return { ok: true, value: raw };
  }
}
