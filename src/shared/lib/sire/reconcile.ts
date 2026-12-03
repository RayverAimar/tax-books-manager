import type { SalesInvoice } from '@/features/sales/types/sales.types';
import type { PurchaseInvoice } from '@/features/purchases/types/purchases.types';
import type { InvoiceType } from '@/shared/types/invoice.types';

export type LedgerInvoice = SalesInvoice | PurchaseInvoice;

export interface AmountField {
  field: string;
  label: string;
}

export interface AmountDiff extends AmountField {
  local: number;
  sire: number;
}

export interface ReconciledPair<T extends LedgerInvoice = LedgerInvoice> {
  local: T;
  sire: T;
  diffs: AmountDiff[];
}

export interface Reconciliation<T extends LedgerInvoice = LedgerInvoice> {
  matched: ReconciledPair<T>[];
  differing: ReconciledPair<T>[];
  onlySire: T[];
  onlyLocal: T[];
}

/** The amounts SUNAT checks on each voucher; purchases only count the DG columns (taxed operations). */
export const AMOUNT_FIELDS: Record<InvoiceType, AmountField[]> = {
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

const TOLERANCE = 0.005;

function text(value: unknown): string {
  return value === null || value === undefined ? '' : String(value).trim().toUpperCase();
}

function amount(invoice: LedgerInvoice, field: string): number {
  const value = (invoice as unknown as Record<string, unknown>)[field];
  const n = typeof value === 'number' ? value : parseFloat(String(value ?? ''));
  return Number.isFinite(n) ? n : 0;
}

/**
 * Identifies a voucher the way SUNAT does: type, series, number and the other party's document.
 * Leading zeros are dropped so 0000357 and 357 match.
 */
export function voucherKey(type: InvoiceType, invoice: LedgerInvoice): string {
  const record = invoice as unknown as Record<string, unknown>;
  const voucherType = text(record.voucherType).padStart(2, '0');
  const series = text(record.voucherSeries);
  const number = text(type === 'sales' ? record.voucherNumber : record.voucherNumberStart).replace(/^0+(?=.)/, '');
  const party = text(type === 'sales' ? record.customerDocNumber : record.supplierDocNumber);
  return [voucherType, series, number, party].join('|');
}

/** Short label for a voucher, e.g. "01 E001-357". */
export function voucherLabel(type: InvoiceType, invoice: LedgerInvoice): string {
  const record = invoice as unknown as Record<string, unknown>;
  const number = type === 'sales' ? record.voucherNumber : record.voucherNumberStart;
  return `${text(record.voucherType)} ${text(record.voucherSeries)}-${text(number)}`;
}

export function counterpartyName(type: InvoiceType, invoice: LedgerInvoice): string {
  const record = invoice as unknown as Record<string, unknown>;
  return String((type === 'sales' ? record.customerName : record.supplierName) ?? '').trim();
}

function diffsOf<T extends LedgerInvoice>(type: InvoiceType, local: T, sire: T): AmountDiff[] {
  return AMOUNT_FIELDS[type]
    .map((f) => ({ ...f, local: amount(local, f.field), sire: amount(sire, f.field) }))
    .filter((d) => Math.abs(d.local - d.sire) > TOLERANCE);
}

/** Pairs the book with what SUNAT registered; repeated keys pair in order, extras fall to the "only" lists. */
export function reconcile<T extends LedgerInvoice>(type: InvoiceType, local: T[], sire: T[]): Reconciliation<T> {
  const pending = new Map<string, T[]>();
  for (const invoice of local) {
    const key = voucherKey(type, invoice);
    pending.set(key, [...(pending.get(key) ?? []), invoice]);
  }

  const result: Reconciliation<T> = { matched: [], differing: [], onlySire: [], onlyLocal: [] };
  for (const sireInvoice of sire) {
    const candidates = pending.get(voucherKey(type, sireInvoice));
    const localInvoice = candidates?.shift();
    if (!localInvoice) {
      result.onlySire.push(sireInvoice);
      continue;
    }
    const diffs = diffsOf(type, localInvoice, sireInvoice);
    (diffs.length > 0 ? result.differing : result.matched).push({ local: localInvoice, sire: sireInvoice, diffs });
  }
  result.onlyLocal = [...pending.values()].flat();
  return result;
}

/** Splits an import into vouchers the period already has and new ones, so appending never duplicates. */
export function splitByExisting<T extends LedgerInvoice>(
  type: InvoiceType,
  existing: LedgerInvoice[],
  incoming: T[]
): { fresh: T[]; repeated: T[] } {
  const known = new Map<string, number>();
  for (const invoice of existing) {
    const key = voucherKey(type, invoice);
    known.set(key, (known.get(key) ?? 0) + 1);
  }
  const fresh: T[] = [];
  const repeated: T[] = [];
  for (const invoice of incoming) {
    const key = voucherKey(type, invoice);
    const left = known.get(key) ?? 0;
    if (left > 0) {
      known.set(key, left - 1);
      repeated.push(invoice);
    } else {
      fresh.push(invoice);
    }
  }
  return { fresh, repeated };
}

export function sumTotal(invoices: LedgerInvoice[]): number {
  return Math.round(invoices.reduce((sum, invoice) => sum + amount(invoice, 'totalAmount'), 0) * 100) / 100;
}

export interface ReconcileChoices<T extends LedgerInvoice> {
  /** Differing pairs where SIRE's version replaces the book's. */
  useSire: Set<ReconciledPair<T>>;
  /** Vouchers only SIRE has that go into the book. */
  addFromSire: Set<T>;
}

/**
 * The book after the user's choices, in its original order: every paired voucher keeps SUNAT's CAR,
 * nothing changes unless chosen. `pending` counts the differences left open.
 */
export function applyReconciliation<T extends LedgerInvoice>(
  reconciliation: Reconciliation<T>,
  local: T[],
  choices: ReconcileChoices<T>
): { records: T[]; pending: number } {
  const pairOf = new Map<T, ReconciledPair<T>>();
  for (const pair of [...reconciliation.matched, ...reconciliation.differing]) pairOf.set(pair.local, pair);

  const records = local.map((invoice) => {
    const pair = pairOf.get(invoice);
    if (!pair) return invoice;
    if (choices.useSire.has(pair)) return { ...pair.sire, id: invoice.id };
    return { ...invoice, sunatCorrelative: pair.sire.sunatCorrelative ?? invoice.sunatCorrelative };
  });
  records.push(...reconciliation.onlySire.filter((invoice) => choices.addFromSire.has(invoice)));

  const pending =
    reconciliation.differing.filter((pair) => !choices.useSire.has(pair)).length +
    reconciliation.onlySire.filter((invoice) => !choices.addFromSire.has(invoice)).length +
    reconciliation.onlyLocal.length;
  return { records, pending };
}
