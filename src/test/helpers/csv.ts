import { SALES_SUNAT_COLUMNS_MAPPING, PURCHASE_SUNAT_COLUMNS_MAPPING } from '@/shared/constants/field-registry';
import type { SupportedDataType } from '@/shared/types/common.types';

interface FieldMapping {
  sunatHeader: string;
  tsField: string;
  dataType: SupportedDataType;
}

function defaultFor(dataType: SupportedDataType): string {
  if (dataType === 'integer' || dataType === 'float') return '0';
  if (dataType === 'date') return '01/01/2024';
  return '';
}

function buildRow(mapping: readonly FieldMapping[], values: Record<string, string | number>): string {
  return mapping
    .map((m) => {
      const byTsField = values[m.tsField];
      const byHeader = values[m.sunatHeader];
      const v = byTsField !== undefined ? byTsField : byHeader !== undefined ? byHeader : defaultFor(m.dataType);
      return String(v);
    })
    .join(',');
}

function header(mapping: readonly FieldMapping[], delimiter = ','): string {
  return mapping.map((m) => m.sunatHeader).join(delimiter);
}

export function buildSalesCsv(rows: Array<Record<string, string | number>>): string {
  return [header(SALES_SUNAT_COLUMNS_MAPPING), ...rows.map((r) => buildRow(SALES_SUNAT_COLUMNS_MAPPING, r))].join('\n');
}

export function buildPurchasesCsv(rows: Array<Record<string, string | number>>): string {
  return [header(PURCHASE_SUNAT_COLUMNS_MAPPING), ...rows.map((r) => buildRow(PURCHASE_SUNAT_COLUMNS_MAPPING, r))].join(
    '\n'
  );
}

// SUNAT TXT normally has no header row, but the project's parsers accept one.
export function buildSalesTxt(rows: Array<Record<string, string | number>>, withHeader = false): string {
  const body = rows.map((r) => buildRow(SALES_SUNAT_COLUMNS_MAPPING, r).replace(/,/g, '|'));
  if (withHeader) {
    return [header(SALES_SUNAT_COLUMNS_MAPPING, '|'), ...body].join('\n');
  }
  return body.join('\n');
}

export function buildPurchasesTxt(rows: Array<Record<string, string | number>>, withHeader = false): string {
  const body = rows.map((r) => buildRow(PURCHASE_SUNAT_COLUMNS_MAPPING, r).replace(/,/g, '|'));
  if (withHeader) {
    return [header(PURCHASE_SUNAT_COLUMNS_MAPPING, '|'), ...body].join('\n');
  }
  return body.join('\n');
}

export function salesHeaderFor(tsField: string): string {
  return SALES_SUNAT_COLUMNS_MAPPING.find((m) => m.tsField === tsField)!.sunatHeader;
}

export function purchasesHeaderFor(tsField: string): string {
  return PURCHASE_SUNAT_COLUMNS_MAPPING.find((m) => m.tsField === tsField)!.sunatHeader;
}
