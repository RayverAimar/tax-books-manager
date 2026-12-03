import type { InvoiceType } from '@/shared/types/invoice.types';

/** Highlight for a key column: 'strong' marks % IGV, the rate used to verify IGV. */
export type KeyColumnTone = 'key' | 'strong';

// Columns the accountant uses to check the period's IGV.
const KEY_COLUMNS: Record<InvoiceType, ReadonlySet<string>> = {
  sales: new Set(['taxableBase', 'vatPercentage', 'vatAmount', 'totalAmount']),
  purchases: new Set(['taxableBaseTaxed', 'vatPercentage', 'vatAmountTaxed', 'nonTaxableValue', 'totalAmount'])
};

export function keyColumnTone(type: InvoiceType, fieldName: string): KeyColumnTone | null {
  if (!KEY_COLUMNS[type].has(fieldName)) return null;
  return fieldName === 'vatPercentage' ? 'strong' : 'key';
}
