export enum InvoiceTypeEnum {
  SALES = 'sales',
  PURCHASES = 'purchases'
}

export type InvoiceType = 'sales' | 'purchases';

export type InvoiceMap<T extends InvoiceType> = T extends 'sales'
  ? import('@/features/sales/types/sales.types').SalesInvoice
  : T extends 'purchases'
    ? import('@/features/purchases/types/purchases.types').PurchaseInvoice
    : never;

export type CreateInvoiceData<T extends InvoiceType> = Omit<InvoiceMap<T>, 'id' | 'createdAt' | 'updatedAt'>;

export type Invoice =
  | import('@/features/sales/types/sales.types').SalesInvoice
  | import('@/features/purchases/types/purchases.types').PurchaseInvoice;

/** zip = compressed SIRE TXT, the only file SUNAT accepts. */
export type ExportFormat = 'zip' | 'txt' | 'csv' | 'xlsx';

export enum ImportFormat {
  CSV = 'csv',
  TXT = 'txt'
}
