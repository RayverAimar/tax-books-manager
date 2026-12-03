import type { InvoiceType, InvoiceMap } from '@/shared/types/invoice.types';

export interface InvoicePageQuery {
  offset: number;
  limit: number;
  search: string;
  sort: { field: string; desc: boolean } | null;
}

export interface InvoiceSummary {
  count: number;
  /** Sum of each amount column, by field name. */
  totals: Record<string, number>;
}

export interface InvoiceRepository<T extends InvoiceType> {
  create(
    companyId: number,
    periodCode: string,
    invoice: Omit<InvoiceMap<T>, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<InvoiceMap<T>>;

  /** INSERT only: does not delete existing records, update period metadata or invalidate cache. */
  bulkCreate(companyId: number, periodCode: string, records: InvoiceMap<T>[]): Promise<void>;

  /**
   * Destructive and irreversible: deletes the period's records, inserts the new ones, updates period metadata and
   * invalidates cache. Used by SUNAT CSV imports.
   */
  replacePeriodRecords(companyId: number, periodCode: string, records: InvoiceMap<T>[]): Promise<void>;

  getAll(companyId: number, periodCode: string): Promise<InvoiceMap<T>[]>;

  /** Scoped to the company (multi-tenant safety). */
  getById(id: number, companyId: number): Promise<InvoiceMap<T> | null>;

  updateField(
    companyId: number,
    periodCode: string,
    recordId: number,
    fieldName: string,
    value: string | number | null
  ): Promise<void>;

  /**
   * Updates several fields in a single UPDATE; use it when one edit recalculates related fields (e.g. taxableBase
   * changes vatAmount and totalAmount).
   */
  updateFields(
    companyId: number,
    periodCode: string,
    recordId: number,
    fields: Record<string, string | number | null>
  ): Promise<void>;

  update(
    companyId: number,
    periodCode: string,
    recordId: number,
    invoice: Partial<InvoiceMap<T>>
  ): Promise<InvoiceMap<T>>;

  delete(companyId: number, periodCode: string, recordId: number): Promise<void>;

  deleteMany(companyId: number, periodCode: string, recordIds: number[]): Promise<void>;

  appendRecords(companyId: number, periodCode: string, records: InvoiceMap<T>[]): Promise<void>;

  findPage(companyId: number, periodCode: string, query: InvoicePageQuery): Promise<InvoiceMap<T>[]>;

  summarize(companyId: number, periodCode: string, search: string): Promise<InvoiceSummary>;

  findIds(companyId: number, periodCode: string, search: string): Promise<number[]>;

  deleteByPeriod(companyId: number, periodCode: string): Promise<void>;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface SalesRepository extends InvoiceRepository<'sales'> {}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface PurchasesRepository extends InvoiceRepository<'purchases'> {}
