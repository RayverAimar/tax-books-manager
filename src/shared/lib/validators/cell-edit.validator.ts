import { validateRvieRow, validateRceRow, type PvsireRowIssue } from '@/shared/lib/export/pvsire-row-validator';
import { SALES_TABLE_COLUMNS_MAPPING, PURCHASE_TABLE_COLUMNS_MAPPING } from '@/shared/constants/field-registry';
import type { SalesInvoice } from '@/features/sales/types/sales.types';
import type { PurchaseInvoice } from '@/features/purchases/types/purchases.types';
import type { InvoiceType } from '@/shared/types/invoice.types';
import { prepareForSireReplacement } from '@/shared/lib/export/sire-replacement';

type Invoice = SalesInvoice | PurchaseInvoice;

export type CellEditCheck =
  | { status: 'ok' }
  | { status: 'rejected' | 'inconsistent'; title: string; description: string };

const VOUCHER_TYPE_HINT =
  'Usa un código de la Tabla 10 de SUNAT, por ejemplo 01 Factura, 03 Boleta, 07 Nota de crédito u 08 Nota de débito.';
const DOC_TYPE_HINT =
  'Usa un código de la Tabla 2: 0 Sin documento, 1 DNI, 4 Carnet de extranjería, 6 RUC, ' +
  '7 Pasaporte o A Cédula diplomática.';
const DOC_NUMBER_HINT = 'Debe corresponder al tipo de documento: DNI 8 dígitos, RUC 11 dígitos.';

const SERIES_BY_VOUCHER_TYPE: Record<string, string> = {
  '01': 'una factura usa 4 dígitos, E001 o F seguida de 3 caracteres (F001)',
  '03': 'una boleta usa 4 dígitos, EB01 o B seguida de 3 caracteres (B001)',
  '04': 'una liquidación de compra usa 4 dígitos, E001 o L seguida de 3 caracteres',
  '05': 'un boleto aéreo usa un solo dígito del 1 al 5',
  '07': 'una nota de crédito usa la serie del comprobante que corrige (F001, B001, 4 dígitos…)',
  '08': 'una nota de débito usa la serie del comprobante que corrige (F001, B001, 4 dígitos…)'
};

const FIELD_HINTS: Record<string, string> = {
  voucherType: VOUCHER_TYPE_HINT,
  modifiedVoucherType: VOUCHER_TYPE_HINT,
  customerDocType: DOC_TYPE_HINT,
  supplierDocType: DOC_TYPE_HINT,
  customerDocNumber: DOC_NUMBER_HINT,
  supplierDocNumber: DOC_NUMBER_HINT,
  currency: 'Usa el código ISO de 3 letras, por ejemplo PEN, USD o EUR.',
  exchangeRate: 'Solo va con moneda extranjera, con 3 decimales (por ejemplo 3.750); en soles va vacío.',
  issueDate: 'Usa el formato dd/mm/aaaa, dentro del período o en la fecha que SUNAT permite para ese comprobante.'
};

function labelOf(type: InvoiceType, field: string): string {
  const mappings = type === 'sales' ? SALES_TABLE_COLUMNS_MAPPING : PURCHASE_TABLE_COLUMNS_MAPPING;
  const mapping = mappings.find((m) => m.tsField === field);
  const label =
    mapping && 'sunatHeader' in mapping && mapping.sunatHeader ? mapping.sunatHeader : mapping?.displayLabel;
  return (label ?? field).replace(/\s+/g, ' ');
}

function hintFor(issue: PvsireRowIssue, invoice: Invoice): string {
  if (issue.field === 'voucherSeries') {
    const rule = SERIES_BY_VOUCHER_TYPE[invoice.voucherType ?? ''];
    return rule
      ? `Para SUNAT, ${rule}.`
      : 'La serie debe tener el formato que SUNAT exige para este tipo de comprobante.';
  }
  return FIELD_HINTS[issue.field] ?? '';
}

function shown(value: unknown): string {
  return value === null || value === undefined || value === '' ? '(vacío)' : `"${String(value)}"`;
}

// Judged as the row leaves in the SIRE ZIP: what the export fixes on its own (CAR, PEN exchange rate) is no error.
function rowErrors(type: InvoiceType, invoice: Invoice, period: string, ownerName?: string): PvsireRowIssue[] {
  const [row] = prepareForSireReplacement([invoice] as SalesInvoice[] | PurchaseInvoice[], type, ownerName);
  return type === 'sales'
    ? validateRvieRow(row as SalesInvoice, period).errors
    : validateRceRow(row as PurchaseInvoice, period).errors;
}

/**
 * Decides what to do with an edit under SUNAT rules:
 * - reject it if the edited value is invalid by itself;
 * - save it with a warning if it leaves a dependent column invalid. Rejecting that case
 *   would block coupled fields: switching DNI to RUC requires changing type and number, one at a time.
 * Only new errors count: an imported row with prior errors can still be corrected.
 */
export function checkCellEdit(
  type: InvoiceType,
  before: Invoice,
  after: Invoice,
  editedFields: string[],
  period: string,
  ownerName?: string
): CellEditCheck {
  const previous = new Set(rowErrors(type, before, period, ownerName).map((e) => `${e.field}:${e.code}`));
  const introduced = rowErrors(type, after, period, ownerName).filter((e) => !previous.has(`${e.field}:${e.code}`));
  if (introduced.length === 0) return { status: 'ok' };

  const edited = new Set(editedFields);
  const own = introduced.find((e) => edited.has(e.field));
  if (own) {
    const value = (after as unknown as Record<string, unknown>)[own.field];
    return {
      status: 'rejected',
      title: `No se guardó ${labelOf(type, own.field)}`,
      description: [`${shown(value)}: ${own.message}.`, hintFor(own, after)].filter(Boolean).join(' ')
    };
  }

  const [first, ...rest] = introduced;
  const cause = editedFields[0];
  const causeValue = (after as unknown as Record<string, unknown>)[cause];
  const more = rest.length > 0 ? ` (y ${rest.length} más)` : '';
  return {
    status: 'inconsistent',
    title: `Se guardó, pero ${labelOf(type, first.field)} quedó inválido${more}`,
    description: [
      `Con ${labelOf(type, cause)} = ${shown(causeValue)}: ${first.message}.`,
      hintFor(first, after),
      'Corrígelo antes de exportar a SIRE; la celda queda marcada en rojo.'
    ]
      .filter(Boolean)
      .join(' ')
  };
}

export function cellIssuesOf(
  type: InvoiceType,
  invoice: Invoice,
  period: string,
  ownerName?: string
): Map<string, string> {
  return new Map(
    rowErrors(type, invoice, period, ownerName).map((e) => [
      e.field,
      [e.message, hintFor(e, invoice)].filter(Boolean).join('. ')
    ])
  );
}
