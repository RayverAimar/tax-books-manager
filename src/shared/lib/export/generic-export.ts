export function formatExportValue(value: unknown, format: 'csv' | 'txt', decimals: number = 2): string {
  if (value === null || value === undefined || value === '') {
    return '';
  }

  if (typeof value === 'string' && value.match(/^\d{4}-\d{2}-\d{2}$/)) {
    const [year, month, day] = value.split('-');
    return `${day}/${month}/${year}`;
  }

  if (value instanceof Date) {
    const day = value.getDate().toString().padStart(2, '0');
    const month = (value.getMonth() + 1).toString().padStart(2, '0');
    const year = value.getFullYear();
    return `${day}/${month}/${year}`;
  }

  // Amounts use 2 decimals; Tipo de Cambio uses 3 (SIRE regex `\d\.\d{3}`).
  // SIRE expects negatives as "- #.##" (space after the sign); PVSIRE rejects "-123.45".
  if (typeof value === 'number') {
    if (value < 0) {
      return `- ${(-value).toFixed(decimals)}`;
    }
    return value.toFixed(decimals);
  }

  const stringValue = String(value);
  if (format === 'csv' && (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n'))) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }

  return stringValue;
}

export interface FieldMapping {
  sunatHeader: string;
  tsField?: string;
  defaultValue?: string;
  excludeFromExport?: boolean;
  /** Always emit an empty value: SUNAT fills these SIRE positions automatically. */
  sireAutoFilled?: boolean;
  /** Decimals on export (default 2; 3 for Tipo de Cambio). */
  exportDecimals?: number;
}

export function exportToCSV<T>(data: T[], mappings: readonly FieldMapping[]): string {
  if (!data || data.length === 0) {
    return '';
  }

  const exportMappings = mappings.filter((m) => !m.excludeFromExport);

  const headers = exportMappings.map((mapping) => formatExportValue(mapping.sunatHeader, 'csv'));

  const rows: string[] = [];

  rows.push(headers.join(','));

  data.forEach((item) => {
    const row: string[] = [];

    exportMappings.forEach((mapping) => {
      const value = exportValueOf(item, mapping);
      row.push(formatExportValue(value, 'csv', mapping.exportDecimals));
    });

    rows.push(row.join(','));
  });

  return rows.join('\n');
}

export function exportToTXT<T>(data: T[], mappings: readonly FieldMapping[]): string {
  if (!data || data.length === 0) {
    return '';
  }

  const exportMappings = mappings.filter((m) => !m.excludeFromExport);

  // SIRE expects no header in the TXT, only pipe-separated data rows (the CSV keeps its header).
  const rows: string[] = [];

  data.forEach((item) => {
    const row: string[] = [];

    exportMappings.forEach((mapping) => {
      const value = exportValueOf(item, mapping);
      row.push(formatExportValue(value, 'txt', mapping.exportDecimals));
    });

    rows.push(row.join('|'));
  });

  return rows.join('\n');
}

function exportValueOf(item: unknown, mapping: FieldMapping): unknown {
  if (mapping.sireAutoFilled) return '';
  if (mapping.tsField && mapping.tsField in (item as object)) {
    return (item as Record<string, unknown>)[mapping.tsField];
  }
  return mapping.defaultValue ?? '';
}

function toXlsxCell(value: unknown, decimals: number = 2): XlsxCell {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number(value.toFixed(decimals));
  return formatExportValue(value, 'txt', decimals);
}

export async function exportToXLSX<T>(
  data: T[],
  mappings: readonly FieldMapping[],
  sheetName: string
): Promise<Uint8Array> {
  const exportMappings = mappings.filter((m) => !m.excludeFromExport);
  const headers = exportMappings.map((m) => m.sunatHeader);
  const rows = data.map((item) => exportMappings.map((m) => toXlsxCell(exportValueOf(item, m), m.exportDecimals)));
  return buildXlsx(headers, rows, sheetName);
}

export function createExporter<T>(mappings: readonly FieldMapping[]) {
  return {
    toCSV: (data: T[]) => exportToCSV(data, mappings),
    toTXT: (data: T[]) => exportToTXT(data, mappings)
  };
}

import type { SalesInvoice } from '@/features/sales/types/sales.types';
import type { PurchaseInvoice } from '@/features/purchases/types/purchases.types';
import { SALES_SUNAT_COLUMNS_MAPPING, PURCHASE_SUNAT_COLUMNS_MAPPING } from '@/shared/constants/field-registry';
import { buildXlsx, type XlsxCell } from './xlsx-export';

export function exportSalesCSV(invoices: SalesInvoice[]): string {
  const exporter = createExporter<SalesInvoice>(SALES_SUNAT_COLUMNS_MAPPING);
  return exporter.toCSV(invoices);
}

export function exportPurchasesCSV(invoices: PurchaseInvoice[]): string {
  const exporter = createExporter<PurchaseInvoice>(PURCHASE_SUNAT_COLUMNS_MAPPING);
  return exporter.toCSV(invoices);
}

export function exportSalesTXT(invoices: SalesInvoice[]): string {
  const exporter = createExporter<SalesInvoice>(SALES_SUNAT_COLUMNS_MAPPING);
  return exporter.toTXT(invoices);
}

export function exportPurchasesTXT(invoices: PurchaseInvoice[]): string {
  const exporter = createExporter<PurchaseInvoice>(PURCHASE_SUNAT_COLUMNS_MAPPING);
  return exporter.toTXT(invoices);
}

export function exportSalesXLSX(invoices: SalesInvoice[]): Promise<Uint8Array> {
  return exportToXLSX(invoices, SALES_SUNAT_COLUMNS_MAPPING, 'Ventas');
}

export function exportPurchasesXLSX(invoices: PurchaseInvoice[]): Promise<Uint8Array> {
  return exportToXLSX(invoices, PURCHASE_SUNAT_COLUMNS_MAPPING, 'Compras');
}
