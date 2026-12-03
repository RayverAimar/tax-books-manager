import type { SalesInvoice } from '@/features/sales/types/sales.types';
import { generateInvoiceId } from '@/shared/lib/utils/invoice';
import { SALES_SUNAT_COLUMNS_MAPPING } from '@/shared/constants/field-registry';
import { roundWithEpsilon } from '@/shared/lib/utils/invoice-calculations';
import { isValidRUC, isValidDNI, truncateToLength, FIELD_LENGTH_LIMITS } from '@/shared/constants/validation.constants';
import type { ImportResult } from '@/shared/lib/import/import-types';
import { createImporter } from '@/shared/lib/import/generic-import';
import { SALES_HEADER_PROFILE } from '@/shared/lib/import/sunat-headers';

function postProcessSalesInvoice(record: Partial<SalesInvoice>): void {
  const recordMap = record as Record<string, string | number | null>;
  const taxableBase = typeof recordMap.taxableBase === 'number' ? recordMap.taxableBase : 0;
  const vatAmount = typeof recordMap.vatAmount === 'number' ? recordMap.vatAmount : 0;

  if (taxableBase > 0) {
    const rawPercentage = (vatAmount / taxableBase) * 100;
    const vatPercentage = roundWithEpsilon(rawPercentage, 0.1);
    recordMap.vatPercentage = vatPercentage;
  } else {
    recordMap.vatPercentage = null;
  }
}

function validateSalesInvoice(record: Partial<SalesInvoice>, rowNumber: number): string[] {
  const recordMap = record as Record<string, string | number | null>;
  const warnings: string[] = [];

  if (recordMap.ruc && typeof recordMap.ruc === 'string' && !isValidRUC(recordMap.ruc)) {
    warnings.push(`Fila ${rowNumber}: RUC inválido "${recordMap.ruc}" (deben ser 11 dígitos)`);
  }

  if (recordMap.customerDocNumber && typeof recordMap.customerDocNumber === 'string') {
    const docNumber = recordMap.customerDocNumber;
    if (docNumber.length === 11 && !isValidRUC(docNumber)) {
      warnings.push(`Fila ${rowNumber}: RUC de cliente inválido "${docNumber}"`);
    } else if (docNumber.length === 8 && !isValidDNI(docNumber)) {
      warnings.push(`Fila ${rowNumber}: DNI de cliente inválido "${docNumber}"`);
    }
  }

  // Truncate text fields to their length limits
  if (typeof recordMap.businessName === 'string') {
    recordMap.businessName = truncateToLength(recordMap.businessName, FIELD_LENGTH_LIMITS.BUSINESS_NAME);
  }
  if (typeof recordMap.customerName === 'string') {
    recordMap.customerName = truncateToLength(recordMap.customerName, FIELD_LENGTH_LIMITS.CUSTOMER_NAME);
  }
  if (typeof recordMap.voucherSeries === 'string') {
    recordMap.voucherSeries = truncateToLength(recordMap.voucherSeries, FIELD_LENGTH_LIMITS.SERIES);
  }
  if (typeof recordMap.voucherNumber === 'string') {
    recordMap.voucherNumber = truncateToLength(recordMap.voucherNumber, FIELD_LENGTH_LIMITS.NUMBER);
  }

  return warnings;
}

const salesImporter = createImporter<SalesInvoice>(SALES_SUNAT_COLUMNS_MAPPING, {
  strictColumnCheck: true,
  headerProfile: SALES_HEADER_PROFILE,
  generateId: generateInvoiceId,
  postProcess: postProcessSalesInvoice,
  validateRecord: validateSalesInvoice
});

export async function importSalesCSV(csvContent: string): Promise<ImportResult<SalesInvoice>> {
  return salesImporter.fromCSV(csvContent);
}

export async function importSalesTXT(txtContent: string): Promise<ImportResult<SalesInvoice>> {
  return salesImporter.fromTXT(txtContent);
}
