import type { CreateInvoiceData } from '@/shared/types/invoice.types';
import type { SunatSalesFields, CalculatedFields } from '@/shared/types/sunat.types';
import { SALES_SUNAT_COLUMNS_MAPPING } from '@/shared/constants/field-registry';

export type SalesInvoiceFormData = {
  [K in keyof (SunatSalesFields & CalculatedFields)]: string | undefined;
};

function convertToNumber(value: string | undefined | null): number | null {
  if (!value || value.trim() === '') return null;
  const num = Number(value);
  return isNaN(num) ? null : num;
}

export function transformSalesFormData(data: Partial<SalesInvoiceFormData>): CreateInvoiceData<'sales'> {
  const numericFields = new Set(
    SALES_SUNAT_COLUMNS_MAPPING.filter((m) => m.dataType === 'float').map((m) => m.tsField)
  );

  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(data)) {
    const fieldName = key as keyof (SunatSalesFields & CalculatedFields);
    if (numericFields.has(fieldName)) {
      result[fieldName] = convertToNumber(value);
    } else {
      result[fieldName] = !value || value.trim() === '' ? null : value;
    }
  }

  for (const mapping of SALES_SUNAT_COLUMNS_MAPPING) {
    if (!(mapping.tsField in result)) {
      result[mapping.tsField] = null;
    }
  }

  return result as CreateInvoiceData<'sales'>;
}
