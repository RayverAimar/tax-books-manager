import type { SalesInvoice } from '@/features/sales/types/sales.types';
import type { PurchaseInvoice } from '@/features/purchases/types/purchases.types';
import type { InvoiceType } from '@/shared/types/invoice.types';

// Books are kept in soles, and SIRE accepts no exchange rate in that currency.
const ACCOUNTING_CURRENCY = 'PEN';

interface SireCommonFields {
  currency?: string | null;
  exchangeRate?: number | null;
  businessName?: string | null;
}

function prepareCommon<T extends SireCommonFields>(invoice: T, ownerName?: string): T {
  const prepared = { ...invoice };
  if (prepared.currency?.toUpperCase() === ACCOUNTING_CURRENCY) prepared.exchangeRate = null;
  if (!prepared.businessName?.trim() && ownerName) prepared.businessName = ownerName;
  return prepared;
}

// What SUNAT fills in its proposal must be empty in the replacement, or PVSIRE rejects it.
export function prepareForSireReplacement(
  invoices: SalesInvoice[] | PurchaseInvoice[],
  type: InvoiceType,
  ownerName?: string
): SalesInvoice[] | PurchaseInvoice[] {
  if (type === 'sales') {
    return (invoices as SalesInvoice[]).map((invoice) => prepareCommon(invoice, ownerName));
  }
  return (invoices as PurchaseInvoice[]).map((invoice) => ({
    ...prepareCommon(invoice, ownerName),
    sunatCorrelative: null,
    carExportImportIndicator: null,
    detraction: null,
    noteType: null,
    voucherStatus: null,
    inconsistencyIndicator: null
  }));
}
