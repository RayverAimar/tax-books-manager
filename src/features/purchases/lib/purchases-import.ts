import type { PurchaseInvoice } from '@/features/purchases/types/purchases.types';
import { generateInvoiceId } from '@/shared/lib/utils/invoice';
import { PURCHASE_SUNAT_COLUMNS_MAPPING } from '@/shared/constants/field-registry';
import { roundWithEpsilon } from '@/shared/lib/utils/invoice-calculations';
import { isValidRUC, isValidDNI, truncateToLength, FIELD_LENGTH_LIMITS } from '@/shared/constants/validation.constants';
import type { ImportResult } from '@/shared/lib/import/import-types';
import { createImporter } from '@/shared/lib/import/generic-import';
import { PURCHASE_HEADER_PROFILE } from '@/shared/lib/import/sunat-headers';

// Only "DG" fields (destined for taxed operations) are used: DGNG is subject to prorrata and DNG gives no tax credit.
function postProcessPurchaseInvoice(record: Partial<PurchaseInvoice>): void {
  const recordMap = record as Record<string, string | number | null>;
  const taxableBaseTaxed = typeof recordMap.taxableBaseTaxed === 'number' ? recordMap.taxableBaseTaxed : 0;
  const vatAmountTaxed = typeof recordMap.vatAmountTaxed === 'number' ? recordMap.vatAmountTaxed : 0;

  if (taxableBaseTaxed > 0) {
    const rawPercentage = (vatAmountTaxed / taxableBaseTaxed) * 100;
    const vatPercentage = roundWithEpsilon(rawPercentage, 0.1);
    recordMap.vatPercentage = vatPercentage;
  } else {
    recordMap.vatPercentage = null;
  }
}

function validatePurchaseInvoice(record: Partial<PurchaseInvoice>, rowNumber: number): string[] {
  const recordMap = record as Record<string, string | number | null>;
  const warnings: string[] = [];

  if (recordMap.ruc && typeof recordMap.ruc === 'string' && !isValidRUC(recordMap.ruc)) {
    warnings.push(`Fila ${rowNumber}: RUC inválido "${recordMap.ruc}" (deben ser 11 dígitos)`);
  }

  if (recordMap.supplierDocNumber && typeof recordMap.supplierDocNumber === 'string') {
    const docNumber = recordMap.supplierDocNumber;
    if (docNumber.length === 11 && !isValidRUC(docNumber)) {
      warnings.push(`Fila ${rowNumber}: RUC de proveedor inválido "${docNumber}"`);
    } else if (docNumber.length === 8 && !isValidDNI(docNumber)) {
      warnings.push(`Fila ${rowNumber}: DNI de proveedor inválido "${docNumber}"`);
    }
  }

  if (typeof recordMap.businessName === 'string') {
    recordMap.businessName = truncateToLength(recordMap.businessName, FIELD_LENGTH_LIMITS.BUSINESS_NAME);
  }
  if (typeof recordMap.supplierName === 'string') {
    recordMap.supplierName = truncateToLength(recordMap.supplierName, FIELD_LENGTH_LIMITS.SUPPLIER_NAME);
  }
  if (typeof recordMap.voucherSeries === 'string') {
    recordMap.voucherSeries = truncateToLength(recordMap.voucherSeries, FIELD_LENGTH_LIMITS.SERIES);
  }
  if (typeof recordMap.voucherNumberStart === 'string') {
    recordMap.voucherNumberStart = truncateToLength(recordMap.voucherNumberStart, FIELD_LENGTH_LIMITS.NUMBER);
  }
  if (typeof recordMap.voucherNumberEnd === 'string') {
    recordMap.voucherNumberEnd = truncateToLength(recordMap.voucherNumberEnd, FIELD_LENGTH_LIMITS.NUMBER);
  }

  return warnings;
}

const purchasesImporter = createImporter<PurchaseInvoice>(PURCHASE_SUNAT_COLUMNS_MAPPING, {
  strictColumnCheck: true,
  headerProfile: PURCHASE_HEADER_PROFILE,
  generateId: generateInvoiceId,
  postProcess: postProcessPurchaseInvoice,
  validateRecord: validatePurchaseInvoice
});

export async function importPurchasesCSV(csvContent: string): Promise<ImportResult<PurchaseInvoice>> {
  return purchasesImporter.fromCSV(csvContent);
}

export async function importPurchasesTXT(txtContent: string): Promise<ImportResult<PurchaseInvoice>> {
  return purchasesImporter.fromTXT(txtContent);
}
