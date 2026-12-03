import { SALES_TABLE_COLUMNS_MAPPING, PURCHASE_TABLE_COLUMNS_MAPPING } from '@/shared/constants/field-registry';
import { SIRE_DOC_TYPES, SIRE_VOUCHER_TYPES } from '@/shared/constants/sire-tables';
import { formatDate } from '@/shared/lib/formatters/date';
import type { SupportedDataType } from '@/shared/types/common.types';
import type { InvoiceType } from '@/shared/types/invoice.types';

export type CellDataType = 'string' | 'integer' | 'float' | 'date';

export interface InvoiceField {
  field: string;
  label: string;
  dataType: CellDataType;
  /** Decimals SUNAT expects: 2 for amounts, 3 for the exchange rate. */
  decimals: number;
}

const fieldsOf = (
  mappings: readonly {
    tsField: unknown;
    sunatHeader?: string;
    displayLabel: string;
    dataType: SupportedDataType;
    exportDecimals?: number;
  }[]
) =>
  mappings.map<InvoiceField>((m) => ({
    field: String(m.tsField),
    label: (m.sunatHeader || m.displayLabel).replace(/\s+/g, ' '),
    dataType: m.dataType as CellDataType,
    decimals: m.exportDecimals ?? 2
  }));

export const INVOICE_FIELDS: Record<InvoiceType, InvoiceField[]> = {
  sales: fieldsOf(SALES_TABLE_COLUMNS_MAPPING),
  purchases: fieldsOf(PURCHASE_TABLE_COLUMNS_MAPPING)
};

const byField = {
  sales: new Map(INVOICE_FIELDS.sales.map((f) => [f.field, f])),
  purchases: new Map(INVOICE_FIELDS.purchases.map((f) => [f.field, f]))
};

export const fieldOf = (type: InvoiceType, field: string) => byField[type].get(field);

export const PINNED_FIELDS: Record<InvoiceType, readonly string[]> = {
  sales: ['voucherSeries', 'voucherNumber'],
  purchases: ['voucherSeries', 'voucherNumberStart']
};

export const ESSENTIAL_FIELDS: Record<InvoiceType, ReadonlySet<string>> = {
  sales: new Set([
    'voucherSeries',
    'voucherNumber',
    'issueDate',
    'voucherType',
    'customerDocType',
    'customerDocNumber',
    'customerName',
    'taxableBase',
    'vatPercentage',
    'vatAmount',
    'totalAmount',
    'currency'
  ]),
  purchases: new Set([
    'voucherSeries',
    'voucherNumberStart',
    'issueDate',
    'voucherType',
    'supplierDocType',
    'supplierDocNumber',
    'supplierName',
    'taxableBaseTaxed',
    'vatPercentage',
    'vatAmountTaxed',
    'nonTaxableValue',
    'totalAmount',
    'currency',
    'goodsServicesClass'
  ])
};

export const SUMMARY_FIELDS: Record<InvoiceType, readonly { field: string; label: string }[]> = {
  sales: [
    { field: 'taxableBase', label: 'BI Gravada' },
    { field: 'vatAmount', label: 'IGV / IPM' },
    { field: 'totalAmount', label: 'Total CP' }
  ],
  purchases: [
    { field: 'taxableBaseTaxed', label: 'BI Gravado DG' },
    { field: 'vatAmountTaxed', label: 'IGV / IPM DG' },
    { field: 'totalAmount', label: 'Total CP' }
  ]
};

export interface FieldGroup {
  title: string;
  fields: readonly string[];
}

const SALES_GROUPS: FieldGroup[] = [
  {
    title: 'Comprobante',
    fields: [
      'issueDate',
      'dueDate',
      'voucherType',
      'voucherSeries',
      'voucherNumber',
      'voucherEndNumber',
      'sunatCorrelative'
    ]
  },
  { title: 'Cliente', fields: ['customerDocType', 'customerDocNumber', 'customerName'] },
  {
    title: 'Importes',
    fields: [
      'exportValue',
      'taxableBase',
      'taxableBaseDiscount',
      'vatAmount',
      'vatDiscount',
      'vatPercentage',
      'exemptAmount',
      'unaffectedAmount',
      'selectiveConsumptionTax',
      'riceVatBase',
      'riceVat',
      'plasticBagTax',
      'otherTaxes',
      'totalAmount',
      'currency',
      'exchangeRate'
    ]
  },
  {
    title: 'Documento modificado',
    fields: ['modifiedVoucherDate', 'modifiedVoucherType', 'modifiedVoucherSeries', 'modifiedVoucherNumber']
  }
];

const PURCHASE_GROUPS: FieldGroup[] = [
  {
    title: 'Comprobante',
    fields: [
      'issueDate',
      'dueDate',
      'voucherType',
      'voucherSeries',
      'customsYear',
      'voucherNumberStart',
      'voucherNumberEnd',
      'sunatCorrelative'
    ]
  },
  { title: 'Proveedor', fields: ['supplierDocType', 'supplierDocNumber', 'supplierName'] },
  {
    title: 'Importes',
    fields: [
      'taxableBaseTaxed',
      'vatAmountTaxed',
      'vatPercentage',
      'taxableBaseMixed',
      'vatAmountMixed',
      'taxableBaseUntaxed',
      'vatAmountUntaxed',
      'nonTaxableValue',
      'selectiveConsumptionTax',
      'plasticBagTax',
      'otherTaxes',
      'totalAmount',
      'currency',
      'exchangeRate'
    ]
  },
  {
    title: 'Documento modificado',
    fields: ['modifiedVoucherDate', 'modifiedVoucherType', 'modifiedVoucherSeries', 'damCode', 'modifiedVoucherNumber']
  },
  { title: 'Clasificación', fields: ['goodsServicesClass'] }
];

export const FIELD_GROUPS: Record<InvoiceType, FieldGroup[]> = { sales: SALES_GROUPS, purchases: PURCHASE_GROUPS };

const grouped = (groups: FieldGroup[]) => new Set(groups.flatMap((g) => g.fields));

export const OTHER_FIELDS: Record<InvoiceType, string[]> = {
  sales: INVOICE_FIELDS.sales.map((f) => f.field).filter((f) => !grouped(SALES_GROUPS).has(f)),
  purchases: INVOICE_FIELDS.purchases.map((f) => f.field).filter((f) => !grouped(PURCHASE_GROUPS).has(f))
};

export const isEmptyValue = (value: unknown) => value === null || value === undefined || value === '';

const AMOUNT = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatFieldValue(field: InvoiceField, value: unknown): string {
  if (isEmptyValue(value)) return '';
  if (field.dataType === 'date') return formatDate(value as Date | string);
  if (field.dataType === 'float' || field.dataType === 'integer') {
    const n = typeof value === 'number' ? value : Number(value);
    if (Number.isNaN(n)) return '';
    if (field.dataType === 'integer') return String(n);
    return field.decimals === 2 ? AMOUNT.format(n) : n.toFixed(field.decimals);
  }
  return String(value);
}

const CODE_LABELS: Record<string, Record<string, string>> = {
  voucherType: SIRE_VOUCHER_TYPES,
  modifiedVoucherType: SIRE_VOUCHER_TYPES,
  customerDocType: SIRE_DOC_TYPES,
  supplierDocType: SIRE_DOC_TYPES
};

export function describeFieldValue(field: InvoiceField, value: unknown): string {
  const text = formatFieldValue(field, value);
  const name = CODE_LABELS[field.field]?.[text];
  return name ? `${text} · ${name}` : text;
}

export function toInputValue(field: InvoiceField, value: unknown): string {
  if (isEmptyValue(value)) return '';
  if (field.dataType === 'date') return formatDate(value as Date | string);
  return String(value);
}

export const voucherNameOf = (code: unknown) =>
  (SIRE_VOUCHER_TYPES as Record<string, string>)[String(code ?? '')] ?? 'Comprobante';
